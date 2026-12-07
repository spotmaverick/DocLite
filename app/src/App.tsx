import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorView } from 'prosemirror-view';
import { DOMSerializer, type Node as PMNode } from 'prosemirror-model';
import { undo, redo } from 'prosemirror-history';
import type { EditorState, Transaction } from 'prosemirror-state';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Code2,
  Columns2,
  Diff,
  Eye,
  FileCode2,
  FilePlus,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Info,
  Italic,
  Leaf,
  Link2,
  List,
  ListOrdered,
  Menu as MenuIcon,
  Minus,
  Monitor,
  Moon,
  PanelRight,
  Printer,
  Quote,
  Redo2,
  RefreshCw,
  Rows2,
  Save,
  Settings2,
  Sigma,
  Square,
  SquareCode,
  Strikethrough,
  Subscript,
  Sun,
  Superscript,
  Undo2,
  Unlink,
  Workflow,
  Download,
  Search,
  Replace,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon
} from 'lucide-react';
import { schema } from './editor/schema';
import { parseMarkdown, serializeDoc } from './editor/markdown';
import { mountEditor, mountEditorAtState, createEditorState, resetEditor, type PasteMode } from './editor/editor';
import * as cmd from './editor/commands';
import { hydrateMermaid, resetMermaidCache } from './editor/mermaid';
import { buildHtmlExport, cleanExportHtml, plainTextFromHtml } from './editor/exporters';
import type { SyntaxEditRequest } from './editor/syntaxTypes';
import {
  LANGUAGE_KEY,
  browserLocale,
  readLanguagePreference,
  resolveLanguage,
  translate,
  type Language,
  type LanguagePreference
} from './i18n';
import {
  DEFAULT_PAGE_SETUP,
  PAGINATION_KEY,
  PAGE_SETUP_KEY,
  normalizePageSetup,
  pageMetrics,
  pagePaperStyle,
  pageSetupLabel,
  pageSetupPayload,
  readPageSetup,
  type PageSetup
} from './pageSetup';
import { PagedDocument } from './PagedDocument';
import { RenderPages } from './RenderPages';
import { FindBar } from './FindBar';
import { SourceEditor, SourceFontPicker } from './SourceEditor';
import { DocumentTabs, type DocTabMeta } from './DocumentTabs';
import { ReadOnlyPreview } from './ReadOnlyPreview';
import { TableInsertMenu } from './components/TableMenu';
import { TableRibbon } from './components/TableRibbon';
import { TablePropertiesDialog } from './components/TablePropertiesDialog';
import type { TableAttrs } from './editor/tableStyle';
import { readSourceFont, SOURCE_FONT_KEY, type SourceFontKey } from './sourceHighlight';
import type { FileInfo } from './types';
import appIcon from './assets/icon-ui.png';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './styles.css';

const SAMPLE = `# 欢迎使用小文 Doc Lite

这是一款 **轻量、专注、Word 风格** 的 Markdown 编辑器。双击文字即可就地修改，选中文字后用功能区排版。

## 快速体验

- 标题：样式库切换 正文 / 标题 1–6
- 列表：项目符号、编号，Tab 多级缩进
- 对齐：左 / 居中 / 右 / 两端
- 表格：插入菜单中选择行列与样式，光标在表格内会出现“表格工具”
- 上下标：选中文字后点“上标 / 下标”，或直接输入 x^2^、H~2~O
- 公式：支持行内 $E = mc^2$，也支持独立成行的公式块
- 绘图：插入 Mermaid 代码块，渲染模式会直接显示图形

> 文字修改只改变内容；Markdown 语法字符会自动转义，未修改的块保持原文不变。

<!-- align:center -->
这一段演示段落居中。

| 功能 | 状态 | 说明 |
| --- | :---: | --- |
| 渲染与改字 | 已完成 | 双击块内编辑 |
| 标题 / 列表 | 已完成 | Word 式入口 |
| 表格 | 已完成 | GFM 表格 |

## 公式与上下标

质能方程：$E = mc^2$。水分子的化学式是 H~2~O，平方可以写成 x^2^。

$$
\\int_{a}^{b} f(x)\\,dx = F(b) - F(a)
$$

## Mermaid 绘图

~~~mermaid
graph TD
  A[打开文档] --> B{内容是否完成?}
  B -->|是| C[插入 Mermaid]
  B -->|否| D[继续编辑]
  C --> E[阅读 / 导出]
~~~

~~~ts
// 示例代码块
const editor = 'Doc Lite';
~~~
`;

function wordStats(text: string) {
  const cjk = (text.match(/[\u3400-\u4dbf\u4e00-\u9fff]/g) || []).length;
  const rest = text.replace(/[\u3400-\u4dbf\u4e00-\u9fff]/g, ' ');
  const words = rest.trim() ? rest.trim().split(/\s+/).filter(Boolean).length : 0;
  return { words: cjk + words, chars: text.replace(/\s/g, '').length };
}

function sourcePageStats(text: string, fontSize: number, pageHeight: number) {
  const lines = text.split('\n').length;
  const lineHeight = fontSize * 1.65;
  const linesPerPage = Math.max(1, Math.floor(pageHeight / lineHeight));
  return {
    lines,
    linesPerPage,
    pages: Math.max(1, Math.ceil(lines / linesPerPage))
  };
}

function headingLevel(view: EditorView | null): number {
  if (!view) return 0;
  const { $from } = view.state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name === 'heading') return Number(node.attrs.level) || 0;
    if (node.type.name === 'paragraph') return 0;
  }
  return 0;
}

function encodingLabel(encoding: string) {
  if (encoding === 'gb18030') return 'GB18030';
  if (encoding === 'utf-16le') return 'UTF-16 LE';
  if (encoding === 'utf-16be') return 'UTF-16 BE';
  return 'UTF-8';
}

type DialogState =
  | { type: 'link' | 'image' | 'mermaid' | 'math' | 'export' }
  | null;
type ThemeMode = 'light' | 'dark' | 'system' | 'eye';
type ViewMode = 'render' | 'source' | 'compare' | 'reading';
type RibbonTab = 'home' | 'insert' | 'view' | 'table' | 'help';
type SplitAxis = 'horizontal' | 'vertical';
type ZoomKey = 'render' | 'source' | 'compareSource' | 'compareRender' | 'reading';
let tabIdSeq = 0;

interface DocTab {
  id: string;
  file: FileInfo | null;
  untitled: boolean;
  untitledIndex: number;
  state: EditorState;
  originalText: string;
  savedText: string;
  sourceText: string;
  previewHtml: string;
  dirty: boolean;
}

function sameFilePath(left?: string | null, right?: string | null) {
  if (!left || !right) return false;
  return left.replace(/\//g, '\\').toLocaleLowerCase() === right.replace(/\//g, '\\').toLocaleLowerCase();
}

const VIEW_LABELS: Record<ViewMode, { zh: string; en: string }> = {
  render: { zh: '渲染模式', en: 'Render' },
  source: { zh: '源码模式', en: 'Source' },
  compare: { zh: '对照模式', en: 'Compare' },
  reading: { zh: '阅读模式', en: 'Reading' }
};

const DEFAULT_ZOOMS: Record<ZoomKey, number> = {
  render: 100,
  source: 100,
  compareSource: 100,
  compareRender: 100,
  reading: 100
};

function clampZoom(value: number): number {
  return Math.max(50, Math.min(250, Math.round(value / 5) * 5));
}

function zoomKeyFor(mode: ViewMode, compareSide: 'source' | 'render' = 'render'): ZoomKey {
  if (mode === 'source') return 'source';
  if (mode === 'compare') return compareSide === 'source' ? 'compareSource' : 'compareRender';
  if (mode === 'reading') return 'reading';
  return 'render';
}

function fileBaseHref(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/').replace(/[^/]*$/, '');
  if (!normalized) return '';
  const absolute = normalized.startsWith('/') ? normalized : `/${normalized}`;
  return `file://${encodeURI(absolute).replace(/#/g, '%23').replace(/\?/g, '%3F')}`;
}

const DEFAULT_MERMAID = `graph TD
  A[开始] --> B{是否发布?}
  B -->|是| C[导出文档]
  B -->|否| D[继续编辑]`;

function docToHtml(doc: PMNode): string {
  const container = document.createElement('div');
  const serializer = DOMSerializer.fromSchema(schema);
  container.appendChild(serializer.serializeFragment(doc.content));

  container.querySelectorAll<HTMLElement>('pre[data-language="mermaid"]').forEach((pre) => {
    const source = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
    const wrapper = document.createElement('div');
    wrapper.className = 'mermaid-block';
    const label = document.createElement('div');
    label.className = 'mermaid-label';
    label.innerHTML =
      '<span class="i18n-zh">Mermaid 图</span><span class="i18n-en">Mermaid diagram</span>';
    const canvas = document.createElement('div');
    canvas.className = 'mermaid-canvas';
    canvas.dataset.code = source;
    const raw = pre.cloneNode(true) as HTMLElement;
    raw.classList.add('mermaid-raw');
    wrapper.append(label, canvas, raw);
    pre.replaceWith(wrapper);
  });

  return container.innerHTML;
}

interface DiffBlock {
  key: string;
  html: string;
}

interface DiffHtmlResult {
  leftHtml: string;
  rightHtml: string;
  changes: number;
}

function htmlBlocks(html: string): DiffBlock[] {
  const template = document.createElement('template');
  template.innerHTML = html || '';
  const blocks: DiffBlock[] = [];
  for (const node of Array.from(template.content.childNodes)) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element;
      const text = (element.textContent || '').replace(/\s+/g, ' ').trim();
      blocks.push({
        key: text ? `${element.tagName.toLowerCase()}:${text}` : `${element.tagName.toLowerCase()}:${element.outerHTML}`,
        html: element.outerHTML
      });
    } else if (node.nodeType === Node.TEXT_NODE && (node.textContent || '').trim()) {
      const paragraph = document.createElement('p');
      paragraph.textContent = node.textContent;
      blocks.push({ key: `p:${(node.textContent || '').trim()}`, html: paragraph.outerHTML });
    }
  }
  return blocks;
}

function addDiffClass(html: string, className: 'diff-del' | 'diff-add'): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  const element = template.content.firstElementChild;
  if (!element) return html;
  element.classList.add(className);
  return element.outerHTML;
}

/**
 * Compare two rendered documents at block level. Unmatched blocks are marked
 * red on the left and green on the right, so the diff stays readable without
 * touching the editable document state.
 */
function buildDiffHtml(leftHtml: string, rightHtml: string): DiffHtmlResult {
  const left = htmlBlocks(leftHtml);
  const right = htmlBlocks(rightHtml);
  const n = left.length;
  const m = right.length;
  const limit = 1_500_000;
  if (n * m > limit) {
    return {
      leftHtml: left.map((block) => addDiffClass(block.html, 'diff-del')).join(''),
      rightHtml: right.map((block) => addDiffClass(block.html, 'diff-add')).join(''),
      changes: n + m
    };
  }

  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] =
        left[i].key === right[j].key
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const leftClasses: Array<'diff-del' | null> = new Array(n).fill(null);
  const rightClasses: Array<'diff-add' | null> = new Array(m).fill(null);
  let i = 0;
  let j = 0;
  let changes = 0;
  while (i < n && j < m) {
    if (left[i].key === right[j].key) {
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      leftClasses[i] = 'diff-del';
      changes += 1;
      i += 1;
    } else {
      rightClasses[j] = 'diff-add';
      changes += 1;
      j += 1;
    }
  }
  while (i < n) {
    leftClasses[i] = 'diff-del';
    changes += 1;
    i += 1;
  }
  while (j < m) {
    rightClasses[j] = 'diff-add';
    changes += 1;
    j += 1;
  }

  return {
    leftHtml: left
      .map((block, index) => (leftClasses[index] ? addDiffClass(block.html, leftClasses[index]!) : block.html))
      .join(''),
    rightHtml: right
      .map((block, index) => (rightClasses[index] ? addDiffClass(block.html, rightClasses[index]!) : block.html))
      .join(''),
    changes
  };
}

const THEME_KEY = 'doclite.theme';
const RIBBON_KEY = 'doclite.ribbonCollapsed';
const GROUP_WIDTH_KEY = 'doclite.groupWidths';
const PASTE_MODE_KEY = 'doclite.pasteMode';
const RIBBON_VIEW_KEY = 'doclite.ribbonView';
const COMPARE_SPLIT_KEY = 'doclite.compareSplit';
const COMPARE_DIFF_KEY = 'doclite.compareDiff';
type RibbonLayout = 'standard' | 'compact' | 'two-row';
type RibbonOrder = 'default' | 'edit-first' | 'style-first';
interface RibbonView {
  showLabels: boolean;
  showGroupLabels: boolean;
  center: boolean;
  autoHide: boolean;
  pinned: boolean;
  layout: RibbonLayout;
  order: RibbonOrder;
}
const DEFAULT_RIBBON_VIEW: RibbonView = {
  showLabels: true,
  showGroupLabels: true,
  center: false,
  autoHide: false,
  pinned: true,
  layout: 'standard',
  order: 'default'
};
const GROUP_ORDER_PRESETS: Record<Exclude<RibbonOrder, 'default'>, string[]> = {
  'edit-first': ['剪贴板', '编辑', '查找', '字体', '段落', '样式', '模式', '页面', '分屏', '显示', '输出', '缩放', '帮助', '版本'],
  'style-first': ['样式', '字体', '段落', '剪贴板', '编辑', '查找', '模式', '页面', '分屏', '显示', '输出', '缩放', '帮助', '版本']
};
const PASTE_MODES: { value: PasteMode; label: string; labelEn: string; hint: string; hintEn: string }[] = [
  { value: 'rich', label: '保留格式', labelEn: 'Keep formatting', hint: '保留网页 / Word 样式', hintEn: 'Keep web / Word styling' },
  { value: 'plain', label: '纯文本', labelEn: 'Plain text', hint: '只保留文字与换行', hintEn: 'Text and line breaks only' },
  { value: 'markdown', label: 'Markdown', labelEn: 'Markdown', hint: '把源码解析为标题、列表等', hintEn: 'Parse Markdown into headings, lists, etc.' },
  { value: 'image', label: '图片', labelEn: 'Image', hint: '把剪贴板图片插入正文', hintEn: 'Insert a clipboard image' }
];
const STYLE_OPTIONS: { level: number; label: string; labelEn: string }[] = [
  { level: 0, label: '正文', labelEn: 'Normal' },
  { level: 1, label: '标题 1', labelEn: 'Heading 1' },
  { level: 2, label: '标题 2', labelEn: 'Heading 2' },
  { level: 3, label: '标题 3', labelEn: 'Heading 3' },
  { level: 4, label: '标题 4', labelEn: 'Heading 4' },
  { level: 5, label: '标题 5', labelEn: 'Heading 5' },
  { level: 6, label: '标题 6', labelEn: 'Heading 6' }
];

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system' || value === 'eye';
}

function readPasteMode(): PasteMode {
  const stored = localStorage.getItem(PASTE_MODE_KEY);
  return PASTE_MODES.some((mode) => mode.value === stored) ? (stored as PasteMode) : 'rich';
}

function readRibbonView(): RibbonView {
  try {
    const parsed = JSON.parse(localStorage.getItem(RIBBON_VIEW_KEY) || '{}');
    return {
      showLabels: parsed?.showLabels !== false,
      showGroupLabels: parsed?.showGroupLabels !== false,
      center: Boolean(parsed?.center),
      autoHide: Boolean(parsed?.autoHide),
      pinned: parsed?.pinned !== false,
      layout: parsed?.layout === 'compact' || parsed?.layout === 'two-row' ? parsed.layout : 'standard',
      order: parsed?.order === 'edit-first' || parsed?.order === 'style-first' ? parsed.order : 'default'
    };
  } catch {
    return { ...DEFAULT_RIBBON_VIEW };
  }
}

function readCompareSplit(): number {
  try {
    const value = Number(localStorage.getItem(COMPARE_SPLIT_KEY));
    if (Number.isFinite(value)) return Math.min(72, Math.max(28, value));
  } catch {
    // Ignore unavailable local storage.
  }
  return 46;
}

function readGroupWidths(): Record<string, number> {
  try {
    const raw = localStorage.getItem(GROUP_WIDTH_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function ToolButton(props: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  wide?: boolean;
  title?: string;
}) {
  const Icon = props.icon;
  return (
    <button
      type="button"
      className={`rbtn ${props.active ? 'active' : ''} ${props.wide ? 'wide' : ''}`}
      title={props.title || props.label}
      aria-label={props.title || props.label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={props.onClick}
      disabled={props.disabled}
    >
      <Icon size={18} strokeWidth={1.8} />
      <span>{props.label}</span>
    </button>
  );
}

function Group({
  label,
  children,
  className = '',
  width,
  order,
  onResize,
  language = 'zh'
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  width?: number;
  order?: number;
  onResize?: (width: number) => void;
  language?: Language;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  return (
    <div
      ref={ref}
      className={`rgroup ${className}`}
      style={{ ...(width ? { width } : {}), ...(order !== undefined ? { order } : {}) }}
    >
      <div className="rgroup-items">{children}</div>
      <div className="rgroup-label">{label}</div>
      <span
        className="group-resizer"
        title={language === 'en' ? 'Drag to resize this group' : '拖动调整这一组的宽度'}
        role="separator"
        aria-orientation="vertical"
        aria-label={language === 'en' ? `Resize the ${label} group` : `调整${label}组的宽度`}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          const element = ref.current;
          if (!element) return;
          const step = event.key === 'ArrowLeft' ? -16 : 16;
          onResize?.(Math.max(64, element.getBoundingClientRect().width + step));
        }}
        onPointerDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const element = ref.current;
          if (!element) return;
          dragRef.current = { startX: event.clientX, startWidth: element.getBoundingClientRect().width };
          (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!dragRef.current) return;
          const next = Math.max(64, dragRef.current.startWidth + event.clientX - dragRef.current.startX);
          onResize?.(next);
        }}
        onPointerUp={(event) => {
          dragRef.current = null;
          (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      />
    </div>
  );
}

export default function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const initialRef = useRef<ReturnType<typeof parseMarkdown> | null>(null);
  const originalRef = useRef<string>('');
  const lastDocRef = useRef<any>(null);
  const savedTextRef = useRef('');

  const [file, setFile] = useState<FileInfo | null>(null);
  const [dirty, setDirty] = useState(false);
  const [untitled, setUntitled] = useState(false);
  const tabsRef = useRef<DocTab[]>([]);
  const activeTabIdRef = useRef('');
  const untitledSeqRef = useRef(0);
  const [tabMetas, setTabMetas] = useState<DocTabMeta[]>([]);
  const [activeTabId, setActiveTabId] = useState('');
  const [splitOpen, setSplitOpen] = useState(false);
  const [compareTargetId, setCompareTargetId] = useState('active');
  const [appVersion, setAppVersion] = useState('0.4.6');
  const [languagePreference, setLanguagePreference] = useState<LanguagePreference>(readLanguagePreference);
  const [language, setLanguage] = useState<Language>(() => resolveLanguage(readLanguagePreference()));
  const [languageMenu, setLanguageMenu] = useState(false);
  const [syntaxEditor, setSyntaxEditor] = useState<SyntaxEditRequest | null>(null);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const stored = localStorage.getItem(THEME_KEY);
    return isThemeMode(stored) ? stored : 'light';
  });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
  const [zooms, setZooms] = useState<Record<ZoomKey, number>>(() => {
    try {
      const stored = localStorage.getItem('doclite.zooms');
      if (stored) return { ...DEFAULT_ZOOMS, ...JSON.parse(stored) };
    } catch {
      // Ignore malformed local preferences.
    }
    return DEFAULT_ZOOMS;
  });
  const [compareZoomSide, setCompareZoomSide] = useState<'source' | 'render'>('render');
  const [stats, setStats] = useState({ words: 0, chars: 0 });
  const [alignment, setAlignment] = useState('left');
  const [tableState, setTableState] = useState<cmd.TableState | null>(null);
  const [tablePropsOpen, setTablePropsOpen] = useState(false);
  const [heading, setHeading] = useState(0);
  const [tab, setTab] = useState<RibbonTab>('home');
  const [fileMenu, setFileMenu] = useState(false);
  const [ribbonCollapsed, setRibbonCollapsed] = useState(() => localStorage.getItem(RIBBON_KEY) === '1');
  const [ribbonView, setRibbonView] = useState<RibbonView>(readRibbonView);
  const [ribbonMenu, setRibbonMenu] = useState<{ x: number; y: number } | null>(null);
  const [groupWidths, setGroupWidths] = useState<Record<string, number>>(readGroupWidths);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [mermaidCode, setMermaidCode] = useState(DEFAULT_MERMAID);
  const [mathLatex, setMathLatex] = useState('E = mc^2');
  const [mathDisplay, setMathDisplay] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('render');
  const [splitAxis, setSplitAxis] = useState<SplitAxis>('vertical');
  const [compareSplit, setCompareSplit] = useState(readCompareSplit);
  const [splitRatio, setSplitRatio] = useState(50);
  const [compareDragging, setCompareDragging] = useState(false);
  const [syncScroll, setSyncScroll] = useState(true);
  const [diffMode, setDiffMode] = useState(() => localStorage.getItem(COMPARE_DIFF_KEY) === '1');
  const [sourceText, setSourceText] = useState(SAMPLE);
  const [sourceFont, setSourceFont] = useState<SourceFontKey>(readSourceFont);
  const [previewHtml, setPreviewHtml] = useState('');
  const [pagination, setPagination] = useState(() => localStorage.getItem(PAGINATION_KEY) === '1');
  const [pageGapHidden, setPageGapHidden] = useState(() => localStorage.getItem('doclite.pageGapHidden') === '1');
  const [pasteMode, setPasteMode] = useState<PasteMode>(readPasteMode);
  const [pageSetup, setPageSetup] = useState<PageSetup>(readPageSetup);
  const [pageSetupOpen, setPageSetupOpen] = useState(false);
  const [pageDraft, setPageDraft] = useState<PageSetup>(pageSetup);
  const [printOpen, setPrintOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  const [findReplaceOpen, setFindReplaceOpen] = useState(false);
  const [findCompareSide, setFindCompareSide] = useState<'source' | 'render'>('source');
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const wasInTableRef = useRef(false);
  const tabBeforeTableRef = useRef<RibbonTab>('home');
  const workspaceRef = useRef<HTMLElement | null>(null);
  const syntaxPanelRef = useRef<HTMLDivElement | null>(null);
  const syntaxPreviewRef = useRef<HTMLDivElement | null>(null);
  const syntaxEditorRef = useRef<SyntaxEditRequest | null>(null);
  const languageMenuRef = useRef<HTMLDivElement | null>(null);
  const printRef = useRef<HTMLDivElement | null>(null);
  const renderPaperRef = useRef<HTMLDivElement | null>(null);
  const secondaryPaperRef = useRef<HTMLDivElement | null>(null);
  const secondaryHostRef = useRef<HTMLDivElement | null>(null);
  const secondaryViewRef = useRef<EditorView | null>(null);
  const activePaneRef = useRef<'primary' | 'secondary'>('primary');
  const printReadyRef = useRef<Promise<void>>(Promise.resolve());
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const mirrorSourceRef = useRef<HTMLTextAreaElement>(null);
  const secondaryScrollRef = useRef<HTMLDivElement | null>(null);
  const compareLeftScrollRef = useRef<HTMLDivElement | null>(null);
  const syncingRef = useRef(false);
  const sourceEditingRef = useRef(false);
  const pasteModeRef = useRef<PasteMode>(pasteMode);
  const autoHideTimerRef = useRef<number | null>(null);

  const activeZoomKey = zoomKeyFor(viewMode, compareZoomSide);
  const zoom = zooms[activeZoomKey];
  const pageInfo = pageMetrics(pageSetup);
  const splitVisible = viewMode === 'compare' || splitOpen;
  const activeSplitRatio = viewMode === 'compare' ? compareSplit : splitRatio;

  const changeZoom = useCallback(
    (delta: number, key: ZoomKey = activeZoomKey) => {
      setZooms((current) => ({ ...current, [key]: clampZoom(current[key] + delta) }));
    },
    [activeZoomKey]
  );

  useEffect(() => {
    const panel = ribbonRef.current;
    if (panel) panel.scrollLeft = 0;
  }, [tab, ribbonCollapsed]);

  if (!initialRef.current) {
    initialRef.current = parseMarkdown(SAMPLE);
    originalRef.current = initialRef.current.text;
    savedTextRef.current = initialRef.current.text;
  }

  const api = window.doclite;
  const t = useCallback(
    (zh: string, en?: string) => translate(language, zh, en),
    [language]
  );

  const tabTitle = useCallback(
    (tab: DocTab) =>
      tab.file?.name ||
      (tab.untitled
        ? `${t('未命名')}${tab.untitledIndex > 0 ? tab.untitledIndex : ''}.md`
        : `${t('示例')}.md`),
    [t]
  );

  const metaTitle = useCallback(
    (meta: DocTabMeta) =>
      meta.fileName ||
      (meta.untitled
        ? `${t('未命名')}${meta.untitledIndex > 0 ? meta.untitledIndex : ''}.md`
        : `${t('示例')}.md`),
    [t]
  );

  const tabMetaFor = useCallback(
    (tab: DocTab): DocTabMeta => ({
      id: tab.id,
      fileName: tab.file?.name,
      path: tab.file?.path,
      dirty: tab.dirty,
      untitled: tab.untitled,
      untitledIndex: tab.untitledIndex
    }),
    []
  );

  const refreshTabMetas = useCallback(() => {
    setTabMetas(tabsRef.current.map(tabMetaFor));
  }, [tabMetaFor]);

  const syncTabMeta = useCallback(
    (tab: DocTab) => {
      setTabMetas((current) => {
        const existing = current.find((item) => item.id === tab.id);
        if (
          existing &&
          existing.dirty === tab.dirty &&
          existing.fileName === tab.file?.name &&
          existing.path === tab.file?.path &&
          existing.untitled === tab.untitled &&
          existing.untitledIndex === tab.untitledIndex
        ) {
          return current;
        }
        return current.map((item) => (item.id === tab.id ? tabMetaFor(tab) : item));
      });
    },
    [tabMetaFor]
  );

  const getActiveTab = useCallback(
    () => tabsRef.current.find((tab) => tab.id === activeTabIdRef.current) || null,
    []
  );

  useEffect(() => {
    if (compareTargetId === 'active') return;
    if (!tabMetas.some((meta) => meta.id === compareTargetId)) setCompareTargetId('active');
  }, [compareTargetId, tabMetas]);

  useEffect(() => {
    if (!tabMetas.length) return;
    setTabMetas(tabsRef.current.map(tabMetaFor));
  }, [language, tabMetaFor, tabMetas.length]);

  useEffect(() => {
    if (languagePreference !== 'system') {
      setLanguage(languagePreference);
      return;
    }
    let cancelled = false;
    const applyLocale = (locale?: string | null) => {
      if (cancelled) return;
      setLanguage(resolveLanguage('system', locale || browserLocale()));
    };
    // navigator.language is available immediately; Electron's OS locale is
    // authoritative (it also works when Chromium is started with a forced
    // --lang), so prefer the async value once it arrives.
    applyLocale(browserLocale());
    const pending = api?.getLocale?.();
    if (pending && typeof pending.then === 'function') {
      pending.then(applyLocale).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [languagePreference, api]);

  useEffect(() => {
    document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN';
    api?.setLanguage?.(language);
    try {
      if (languagePreference === 'system') localStorage.removeItem(LANGUAGE_KEY);
      else localStorage.setItem(LANGUAGE_KEY, languagePreference);
    } catch {
      // Ignore unavailable local storage.
    }
  }, [language, languagePreference, api]);

  useEffect(() => {
    if (!languageMenu) return;
    const close = (event: PointerEvent) => {
      if (languageMenuRef.current?.contains(event.target as Node)) return;
      setLanguageMenu(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [languageMenu]);

  useEffect(() => {
    if (viewMode !== 'render') setSyntaxEditor(null);
  }, [viewMode]);

  useEffect(() => {
    if (!syntaxEditor) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSyntaxEditor(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (syntaxPanelRef.current?.contains(event.target as Node)) return;
      const target = event.target as Element | null;
      if (target?.closest?.('.math-node-view, .mermaid-node-preview')) return;
      setSyntaxEditor(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [syntaxEditor]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      localStorage.setItem(COMPARE_SPLIT_KEY, String(compareSplit));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [compareSplit]);

  useEffect(() => {
    syntaxEditorRef.current = syntaxEditor;
  }, [syntaxEditor]);

  useEffect(() => {
    if (!syntaxEditor || syntaxEditor.kind !== 'mermaid') return;
    const root = syntaxPreviewRef.current;
    if (!root) return;
    const canvas = root.querySelector<HTMLElement>('.mermaid-canvas');
    if (!canvas) return;
    canvas.dataset.code = syntaxEditor.value;
    delete canvas.dataset.rendered;
    delete canvas.dataset.renderToken;
    void hydrateMermaid(root);
  }, [syntaxEditor]);

  const openSyntaxEditor = useCallback((request: SyntaxEditRequest) => {
    setSyntaxEditor(request);
  }, []);

  const updateSyntaxEditor = useCallback((value: string) => {
    const current = syntaxEditorRef.current;
    if (!current) return;
    setSyntaxEditor({ ...current, value });
    const view = viewRef.current;
    if (!view) return;
    const node = view.state.doc.nodeAt(current.pos);
    if (!node) {
      setSyntaxEditor(null);
      return;
    }
    let tr: Transaction | null = null;
    if (node.type.name === 'math_inline' || node.type.name === 'math_block') {
      tr = view.state.tr.setNodeMarkup(current.pos, undefined, { ...node.attrs, latex: value });
    } else if (node.type.name === 'code_block' && String(node.attrs.language || '').toLowerCase() === 'mermaid') {
      tr = view.state.tr;
      if (node.content.size) tr.delete(current.pos + 1, current.pos + 1 + node.content.size);
      if (value) tr.insert(current.pos + 1, schema.text(value));
    }
    if (tr) view.dispatch(tr);
  }, []);

  const closeSyntaxEditor = useCallback(() => setSyntaxEditor(null), []);


  const refresh = useCallback(() => {
    const view = viewRef.current;
    if (!view) return;
    const state = view.state;
    const text = state.doc.textBetween(0, state.doc.content.size, ' ', ' ');
    const computed = wordStats(text);
    setStats(computed);
    setAlignment(cmd.currentAlign(view));
    setTableState(cmd.getTableState(view));
    setHeading(headingLevel(view));
    setTick((value) => value + 1);
  }, []);

  const applyEditorState = useCallback(
    (state: EditorState) => {
      const changed = !lastDocRef.current || !state.doc.eq(lastDocRef.current);
      lastDocRef.current = state.doc;
      if (changed) {
        const tab = getActiveTab();
        const currentText = serializeDoc(state.doc, tab?.originalText || originalRef.current);
        if (tab) {
          tab.state = state;
          tab.sourceText = currentText;
          tab.previewHtml = docToHtml(state.doc);
          tab.dirty = currentText !== tab.savedText;
          syncTabMeta(tab);
        }
        setDirty(tab ? tab.dirty : currentText !== savedTextRef.current);
        setPreviewHtml(docToHtml(state.doc));
        if (!sourceEditingRef.current && document.activeElement !== sourceRef.current) {
          setSourceText(currentText);
        }
      }
      refresh();
    },
    [getActiveTab, refresh, syncTabMeta]
  );

  useEffect(() => {
    if (!hostRef.current || viewRef.current) return;
    const initial = initialRef.current!;
    const handle = mountEditor(
      hostRef.current,
      initial.doc,
      (state) => {
        if (secondaryViewRef.current && secondaryViewRef.current.state !== state) {
          secondaryViewRef.current.updateState(state);
        }
        applyEditorState(state);
      },
      { getPasteMode: () => pasteModeRef.current, onOpenSyntaxEditor: openSyntaxEditor }
    );
    viewRef.current = handle.view;
    lastDocRef.current = handle.view.state.doc;

    const initialText = serializeDoc(handle.view.state.doc, initial.text);
    const tab: DocTab = {
      id: 'doc-initial',
      file: null,
      untitled: false,
      untitledIndex: 0,
      state: handle.view.state,
      originalText: initialText,
      savedText: initialText,
      sourceText: initialText,
      previewHtml: docToHtml(handle.view.state.doc),
      dirty: false
    };
    tabsRef.current = [tab];
    activeTabIdRef.current = tab.id;
    setActiveTabId(tab.id);
    setTabMetas([{
      id: tab.id,
      fileName: undefined,
      path: undefined,
      dirty: false,
      untitled: false,
      untitledIndex: 0
    }]);
    originalRef.current = initialText;
    savedTextRef.current = initialText;
    setSourceText(initialText);
    setPreviewHtml(tab.previewHtml);
    setFile(null);
    setUntitled(false);
    setDirty(false);
    refresh();
    return () => {
      handle.view.destroy();
      viewRef.current = null;
    };
  }, [applyEditorState, getActiveTab, openSyntaxEditor, refresh, syncTabMeta]);

  useEffect(() => {
    if (!splitVisible || viewMode !== 'render') return;
    const host = secondaryHostRef.current;
    const primary = viewRef.current;
    if (!host || !primary) return;

    const view = mountEditorAtState(
      host,
      primary.state,
      (state) => {
        const main = viewRef.current;
        if (main && main.state !== state) main.updateState(state);
        applyEditorState(state);
      },
      { getPasteMode: () => pasteModeRef.current, onOpenSyntaxEditor: openSyntaxEditor }
    );
    secondaryViewRef.current = view;
    setTick((value) => value + 1);

    return () => {
      view.destroy();
      if (secondaryViewRef.current === view) secondaryViewRef.current = null;
      if (activePaneRef.current === 'secondary') activePaneRef.current = 'primary';
    };
  }, [applyEditorState, openSyntaxEditor, splitVisible, viewMode]);

  const resetActiveEditor = useCallback((doc: PMNode) => {
    const view = viewRef.current;
    if (!view) return;
    resetEditor(view, doc);
    secondaryViewRef.current?.updateState(view.state);
    lastDocRef.current = view.state.doc;
  }, []);

  const effectiveTheme: 'light' | 'dark' | 'eye' =
    themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    // Eye care tints only the workspace/page tokens; all foreground tokens
    // stay on their light-theme values so code, tables and diagrams do not shift.
    document.body.dataset.theme = effectiveTheme;
    localStorage.setItem(THEME_KEY, themeMode);
  }, [effectiveTheme, themeMode]);

  useEffect(() => {
    void api
      ?.getVersion()
      .then((version) => {
        if (version) setAppVersion(version);
      })
      .catch(() => {
        // Keep the build-time fallback if the IPC call is unavailable.
      });
  }, [api]);

  useEffect(() => {
    api?.setDirty(tabsRef.current.some((tab) => tab.dirty) || dirty);
  }, [api, dirty, tabMetas]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(media.matches);
    onChange();
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    localStorage.setItem(RIBBON_KEY, ribbonCollapsed ? '1' : '0');
  }, [ribbonCollapsed]);

  useEffect(() => {
    pasteModeRef.current = pasteMode;
    localStorage.setItem(PASTE_MODE_KEY, pasteMode);
  }, [pasteMode]);

  useEffect(() => {
    localStorage.setItem(RIBBON_VIEW_KEY, JSON.stringify(ribbonView));
  }, [ribbonView]);

  useEffect(() => {
    if (!ribbonMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      if ((event.target as HTMLElement).closest('.ribbon-menu')) return;
      setRibbonMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRibbonMenu(null);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [ribbonMenu]);

  useEffect(() => () => {
    if (autoHideTimerRef.current) window.clearTimeout(autoHideTimerRef.current);
  }, []);

  useEffect(() => {
    localStorage.setItem(GROUP_WIDTH_KEY, JSON.stringify(groupWidths));
  }, [groupWidths]);

  useEffect(() => {
    localStorage.setItem('doclite.zooms', JSON.stringify(zooms));
  }, [zooms]);

  useEffect(() => {
    localStorage.setItem(PAGINATION_KEY, pagination ? '1' : '0');
  }, [pagination]);

  useEffect(() => {
    localStorage.setItem('doclite.pageGapHidden', pageGapHidden ? '1' : '0');
  }, [pageGapHidden]);

  useEffect(() => {
    localStorage.setItem(COMPARE_DIFF_KEY, diffMode ? '1' : '0');
  }, [diffMode]);

  useEffect(() => {
    localStorage.setItem(PAGE_SETUP_KEY, JSON.stringify(pageSetup));
  }, [pageSetup]);

  useEffect(() => {
    localStorage.setItem(SOURCE_FONT_KEY, sourceFont);
  }, [sourceFont]);

  useEffect(() => {
    if (!fileMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest('.file-menu') || target?.closest('.ftab')) return;
      setFileMenu(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [fileMenu]);

  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      let key: ZoomKey = zoomKeyFor(viewMode, compareZoomSide);
      if (viewMode === 'compare') {
        const overSource = (event.target as Element | null)?.closest?.('.compare-source');
        key = overSource ? 'compareSource' : 'compareRender';
        setCompareZoomSide(overSource ? 'source' : 'render');
      }
      const delta = event.deltaY < 0 ? 10 : -10;
      setZooms((current) => ({ ...current, [key]: clampZoom(current[key] + delta) }));
    };
    workspace.addEventListener('wheel', onWheel, { passive: false });
    return () => workspace.removeEventListener('wheel', onWheel);
  }, [viewMode, compareZoomSide]);

  useEffect(() => {
    if (!previewHtml) return;
    const timer = window.setTimeout(() => {
      resetMermaidCache(document);
      void hydrateMermaid(workspaceRef.current);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [previewHtml, viewMode, effectiveTheme, pageSetup, pagination]);

  useEffect(() => {
    if (!printOpen) {
      printReadyRef.current = Promise.resolve();
      return;
    }
    const timer = window.setTimeout(() => {
      printReadyRef.current = hydrateMermaid(printRef.current);
    }, 30);
    return () => window.clearTimeout(timer);
  }, [printOpen, previewHtml, effectiveTheme, pageSetup, pagination]);

  useEffect(() => {
    if (!splitVisible) return;
    if (sourceRef.current) {
      sourceRef.current.scrollTop = 0;
      sourceRef.current.scrollLeft = 0;
    }
    if (secondaryScrollRef.current) {
      secondaryScrollRef.current.scrollTop = 0;
      secondaryScrollRef.current.scrollLeft = 0;
    }
    if (compareLeftScrollRef.current) {
      compareLeftScrollRef.current.scrollTop = 0;
      compareLeftScrollRef.current.scrollLeft = 0;
    }
  }, [splitVisible, splitAxis, viewMode]);

  useEffect(() => {
    if (viewMode !== 'compare' || !secondaryScrollRef.current) return;
    secondaryScrollRef.current.scrollTop = 0;
    secondaryScrollRef.current.scrollLeft = 0;
    if (compareLeftScrollRef.current) {
      compareLeftScrollRef.current.scrollTop = 0;
      compareLeftScrollRef.current.scrollLeft = 0;
    }
  }, [compareTargetId, diffMode, viewMode]);

  const selectTab = (next: RibbonTab) => {
    setTab(next);
    if (next !== 'table') tabBeforeTableRef.current = next;
    setFileMenu(false);
    setLanguageMenu(false);
    if (ribbonCollapsed) setRibbonCollapsed(false);
  };

  const patchRibbonView = (patch: Partial<RibbonView>) => {
    setRibbonView((current) => ({ ...current, ...patch }));
  };

  useEffect(() => {
    const inTable = Boolean(tableState) && viewMode === 'render';
    if (inTable === wasInTableRef.current) return;
    wasInTableRef.current = inTable;
    if (inTable) {
      setTab((current) => {
        if (current !== 'table') tabBeforeTableRef.current = current;
        return 'table';
      });
    } else {
      setTab((current) => (current === 'table' ? tabBeforeTableRef.current : current));
    }
  }, [tableState, viewMode]);

  const cancelAutoHide = () => {
    if (autoHideTimerRef.current) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  };

  const scheduleAutoHide = () => {
    cancelAutoHide();
    if (!ribbonView.autoHide || ribbonView.pinned || ribbonCollapsed || ribbonMenu) return;
    autoHideTimerRef.current = window.setTimeout(() => {
      setRibbonCollapsed(true);
      autoHideTimerRef.current = null;
    }, 1000);
  };

  const openRibbonMenu = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest('input, textarea, select')) return;
    event.preventDefault();
    event.stopPropagation();
    cancelAutoHide();
    const width = 250;
    const height = 330;
    setRibbonMenu({
      x: Math.min(event.clientX, window.innerWidth - width - 8),
      y: Math.min(event.clientY, window.innerHeight - height - 8)
    });
  };

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'eye', 'system'];
    const index = order.indexOf(themeMode);
    setThemeMode(order[(index + 1) % order.length]);
  };

  const resizeGroup = (label: string, width: number) => {
    setGroupWidths((current) => ({ ...current, [label]: width }));
  };

  const clampCompareSplit = (value: number) => Math.min(72, Math.max(28, value));

  const startCompareResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'compare' && !splitOpen) return;
    event.preventDefault();
    event.stopPropagation();
    const layout = workspaceRef.current;
    if (!layout) return;
    const rect = layout.getBoundingClientRect();
    const vertical = splitAxis === 'vertical';
    const setRatio = viewMode === 'compare' ? setCompareSplit : setSplitRatio;
    setCompareDragging(true);
    document.body.classList.add('compare-resizing', vertical ? 'vertical' : 'horizontal');
    const move = (moveEvent: PointerEvent) => {
      const ratio = vertical
        ? (moveEvent.clientX - rect.left) / Math.max(1, rect.width)
        : (moveEvent.clientY - rect.top) / Math.max(1, rect.height);
      setRatio(clampCompareSplit(ratio * 100));
    };
    const finish = () => {
      setCompareDragging(false);
      document.body.classList.remove('compare-resizing', 'vertical', 'horizontal');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  const nudgeCompareSplit = (delta: number) => {
    if (viewMode === 'compare') {
      setCompareSplit((current) => clampCompareSplit(current + delta));
    } else {
      setSplitRatio((current) => clampCompareSplit(current + delta));
    }
  };

  const toggleSplit = () => {
    if (viewMode === 'compare') return;
    setSplitOpen((value) => !value);
  };

  const chooseSplitAxis = (axis: SplitAxis) => {
    setSplitAxis(axis);
    if (viewMode !== 'compare') setSplitOpen(true);
  };

  const groupOrderIndex = (label: string) => {
    if (ribbonView.order === 'default') return undefined;
    const list = GROUP_ORDER_PRESETS[ribbonView.order];
    const index = list.indexOf(label);
    return index >= 0 ? index : list.length;
  };

  const groupProps = (label: string) => ({
    width: groupWidths[label],
    order: groupOrderIndex(label),
    onResize: (width: number) => resizeGroup(label, width),
    language
  });

  const showTab = useCallback(
    (tab: DocTab) => {
      const view = viewRef.current;
      if (view) view.updateState(tab.state);
      secondaryViewRef.current?.updateState(tab.state);
      activeTabIdRef.current = tab.id;
      setActiveTabId(tab.id);
      originalRef.current = tab.originalText;
      savedTextRef.current = tab.savedText;
      lastDocRef.current = tab.state.doc;
      setFile(tab.file);
      setUntitled(tab.untitled);
      setDirty(tab.dirty);
      setSourceText(tab.sourceText);
      setPreviewHtml(tab.previewHtml);
      sourceEditingRef.current = false;
      setSyntaxEditor(null);
      refresh();
    },
    [refresh]
  );

  const focusActiveEditor = useCallback(() => {
    requestAnimationFrame(() => {
      if (viewMode === 'render') {
        const secondary = secondaryViewRef.current;
        if (activePaneRef.current === 'secondary' && secondary) secondary.focus();
        else viewRef.current?.focus();
      } else if (viewMode === 'source' || viewMode === 'compare') sourceRef.current?.focus();
    });
  }, [viewMode]);

  const activateTab = useCallback(
    (id: string, focus = false) => {
      if (id === activeTabIdRef.current) {
        if (focus) focusActiveEditor();
        return;
      }
      const current = getActiveTab();
      if (current && viewRef.current) current.state = viewRef.current.state;
      const next = tabsRef.current.find((tab) => tab.id === id);
      if (!next) return;
      showTab(next);
      if (focus) focusActiveEditor();
    },
    [focusActiveEditor, getActiveTab, showTab]
  );

  const makeTabId = () => `doc-${Date.now().toString(36)}-${++tabIdSeq}`;

  const makeBlankTab = useCallback((): DocTab => {
    const parsed = parseMarkdown('');
    return {
      id: makeTabId(),
      file: null,
      untitled: true,
      untitledIndex: ++untitledSeqRef.current,
      state: createEditorState(parsed.doc),
      originalText: parsed.text,
      savedText: parsed.text,
      sourceText: parsed.text,
      previewHtml: docToHtml(parsed.doc),
      dirty: false
    };
  }, []);

  const addTabRecord = useCallback(
    (tab: DocTab, activate = true) => {
      tabsRef.current = [...tabsRef.current, tab];
      setTabMetas(tabsRef.current.map(tabMetaFor));
      if (activate) showTab(tab);
    },
    [showTab, tabMetaFor]
  );

  const addFileInfos = useCallback(
    (infos: FileInfo[] | null) => {
      if (!infos?.length) return;
      const failed = infos.filter((info) => info?.error);
      failed.forEach((info) => window.alert(`${t('打开失败')}: ${info.error}`));
      const valid = infos.filter((info) => info && !info.error);
      if (!valid.length) return;

      let next = tabsRef.current;
      const onlyUntouchedSample =
        next.length === 1 && next[0].id === 'doc-initial' && !next[0].dirty && !next[0].file;
      if (onlyUntouchedSample) next = [];

      let activated: DocTab | null = null;
      for (const info of valid) {
        const existing = next.find((tab) => sameFilePath(tab.file?.path, info.path));
        if (existing) {
          activated = existing;
          continue;
        }
        const parsed = parseMarkdown(info.text);
        const tab: DocTab = {
          id: makeTabId(),
          file: info,
          untitled: false,
          untitledIndex: 0,
          state: createEditorState(parsed.doc),
          originalText: parsed.text,
          savedText: parsed.text,
          sourceText: parsed.text,
          previewHtml: docToHtml(parsed.doc),
          dirty: false
        };
        next = [...next, tab];
        activated = tab;
      }

      tabsRef.current = next;
      setTabMetas(next.map(tabMetaFor));
      if (activated) showTab(activated);
      setFileMenu(false);
    },
    [showTab, t, tabMetaFor]
  );

  const addFileInfo = useCallback(
    (info: FileInfo | null) => {
      if (info) addFileInfos([info]);
    },
    [addFileInfos]
  );

  const openPath = useCallback(
    async (path: string) => {
      if (!api) return;
      try {
        const info = await api.readFile(path);
        addFileInfo(info);
      } catch (error) {
        window.alert(`${t('打开失败')}: ${String((error as Error)?.message || error)}`);
      }
    },
    [addFileInfo, api, t]
  );

  const openFile = useCallback(async () => {
    if (!api) {
      window.alert(t('请在Electron窗口中运行以打开本地文件', 'Run the Electron window to open local files.'));
      return;
    }
    try {
      const infos = await api.openFile();
      addFileInfos(infos);
    } catch (error) {
      window.alert(`${t('打开失败')}: ${String((error as Error)?.message || error)}`);
    }
  }, [addFileInfos, api, t]);

  const newDocument = useCallback(() => {
    addTabRecord(makeBlankTab(), true);
    setFileMenu(false);
    focusActiveEditor();
  }, [addTabRecord, focusActiveEditor, makeBlankTab]);

  const closeTab = useCallback(
    (id?: string) => {
      const targetId = id || activeTabIdRef.current;
      const tab = tabsRef.current.find((item) => item.id === targetId);
      if (!tab) return;
      const label = tabTitle(tab);
      if (
        tab.dirty &&
        !window.confirm(
          t(
            `文档“${label}”有未保存的更改，关闭将丢失这些更改。确定关闭吗？`,
            `"${label}" has unsaved changes that will be lost. Close it?`
          )
        )
      ) {
        return;
      }
      const index = tabsRef.current.findIndex((item) => item.id === targetId);
      const remaining = tabsRef.current.filter((item) => item.id !== targetId);
      if (!remaining.length) {
        const blank = makeBlankTab();
        tabsRef.current = [blank];
        setTabMetas([tabMetaFor(blank)]);
        showTab(blank);
        focusActiveEditor();
        return;
      }
      tabsRef.current = remaining;
      setTabMetas(remaining.map(tabMetaFor));
      if (targetId === activeTabIdRef.current) {
        showTab(remaining[Math.min(index, remaining.length - 1)]);
        focusActiveEditor();
      }
    },
    [focusActiveEditor, makeBlankTab, showTab, t, tabMetaFor, tabTitle]
  );

  const closeWindow = useCallback(() => {
    if (api) {
      api.setDirty(tabsRef.current.some((tab) => tab.dirty));
      api.close();
    } else {
      window.close();
    }
  }, [api]);

  const doSave = useCallback(
    async (saveAs = false): Promise<boolean> => {
      const view = viewRef.current;
      const tab = getActiveTab();
      if (!view || !tab) return false;
      if (!api) {
        window.alert(t('请在Electron窗口中运行以保存文件', 'Run the Electron window to save files.'));
        return false;
      }
      const text = serializeDoc(view.state.doc, tab.originalText);
      const payload = {
        path: tab.file?.path,
        text,
        encoding: tab.file?.encoding || 'utf-8',
        eol: tab.file?.eol || 'LF',
        bom: tab.file?.bom || false,
        suggestedName: tab.file?.name || tabTitle(tab)
      };
      let result: { ok: boolean; path?: string; filePath?: string; name?: string; error?: string } | null = null;
      try {
        result = saveAs || !tab.file?.path ? await api.saveFileAs(payload) : await api.saveFile(payload);
      } catch (error) {
        window.alert(`${t('保存失败', 'Save failed')}: ${String((error as Error)?.message || error)}`);
        return false;
      }
      if (!result) return false;
      if (!result.ok) {
        window.alert(`${t('保存失败', 'Save failed')}: ${result.error || t('未知错误', 'Unknown error')}`);
        return false;
      }
      const savedPath = result.filePath || result.path || tab.file?.path || '';
      const savedName = result.name || savedPath.split(/[\\/]/).pop() || tab.file?.name || tabTitle(tab);
      const savedFile: FileInfo = {
        path: savedPath,
        name: savedName,
        text: tab.file?.text || '',
        encoding: tab.file?.encoding || 'utf-8',
        bom: tab.file?.bom || false,
        eol: tab.file?.eol || 'LF'
      };
      tab.file = savedFile;
      tab.untitled = false;
      tab.state = view.state;
      tab.originalText = text;
      tab.savedText = text;
      tab.sourceText = serializeDoc(view.state.doc, text);
      tab.previewHtml = docToHtml(view.state.doc);
      tab.dirty = tab.sourceText !== text;
      originalRef.current = text;
      savedTextRef.current = text;
      setFile(savedFile);
      setSourceText(tab.sourceText);
      setPreviewHtml(tab.previewHtml);
      setUntitled(false);
      setDirty(tab.dirty);
      syncTabMeta(tab);
      setFileMenu(false);
      return true;
    },
    [api, getActiveTab, syncTabMeta, t, tabTitle]
  );

  const saveAllBeforeClose = useCallback(async () => {
    const activeId = activeTabIdRef.current;
    const order = [
      ...tabsRef.current.filter((tab) => tab.id === activeId),
      ...tabsRef.current.filter((tab) => tab.id !== activeId)
    ];
    for (const tab of order) {
      if (!tab.dirty) continue;
      if (tab.id !== activeTabIdRef.current) activateTab(tab.id);
      const saved = await doSave(false);
      if (!saved) return false;
    }
    return true;
  }, [activateTab, doSave]);

  useEffect(() => {
    if (!api) return;
    return api.onSaveBeforeClose(() => {
      void saveAllBeforeClose().then((saved) => {
        if (saved) api.confirmClose();
      });
    });
  }, [api, saveAllBeforeClose]);

  const save = useCallback(() => {
    void doSave(false);
  }, [doSave]);

  const saveAs = useCallback(() => {
    void doSave(true);
  }, [doSave]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;
      if (event.key === 'Tab') {
        event.preventDefault();
        const tabs = tabsRef.current;
        if (tabs.length < 2) return;
        const index = tabs.findIndex((tab) => tab.id === activeTabIdRef.current);
        const delta = event.shiftKey ? -1 : 1;
        const next = tabs[(index + delta + tabs.length) % tabs.length];
        activateTab(next.id, true);
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 's') {
        event.preventDefault();
        if (event.shiftKey) saveAs();
        else save();
      } else if (key === 'o') {
        event.preventDefault();
        void openFile();
      } else if (key === 'n') {
        event.preventDefault();
        newDocument();
      } else if (key === 'w') {
        event.preventDefault();
        closeTab();
      } else if (key === 'p') {
        event.preventDefault();
        const view = viewRef.current;
        if (view) setPreviewHtml(docToHtml(view.state.doc));
        setPrintOpen(true);
        setFileMenu(false);
      } else if (key === 'f') {
        event.preventDefault();
        setFindOpen(true);
        setFindReplaceOpen(false);
      } else if (key === 'h') {
        event.preventDefault();
        setFindOpen(true);
        setFindReplaceOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [save, saveAs, openFile, newDocument, closeTab, activateTab]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setAboutOpen(false);
      setDialog(null);
      setFindOpen(false);
      setPageSetupOpen(false);
      setPrintOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (!api) return;
    const off = api.onOpenPath((path: string) => {
      void openPath(path);
    });
    return off;
  }, [api, openPath]);

  useEffect(() => {
    if (!api?.onRequestOpen) return;
    return api.onRequestOpen(() => {
      void openFile();
    });
  }, [api, openFile]);

  useEffect(() => {
    const mask = document.querySelector<HTMLElement>('.modal-mask') || document.querySelector<HTMLElement>('.print-overlay');
    if (!mask) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusables = () =>
      Array.from(
        mask.querySelectorAll<HTMLElement>(
          'button, input, textarea, select, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => !element.hasAttribute('disabled') && element.offsetParent !== null);
    const timer = window.setTimeout(() => {
      if (!mask.contains(document.activeElement) && focusables()[0]) focusables()[0].focus();
    }, 30);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown, true);
      previous?.focus?.();
    };
  }, [dialog, aboutOpen, pageSetupOpen, printOpen]);

  const withView = (action: (view: EditorView) => void) => {
    const view =
      viewMode === 'render' && activePaneRef.current === 'secondary' && secondaryViewRef.current
        ? secondaryViewRef.current
        : viewRef.current;
    if (!view) return;
    action(view);
    view.focus();
    refresh();
  };

  const markActive = (name: string) => {
    const view = viewRef.current;
    if (!view) return false;
    const state = view.state;
    const type = (schema.marks as any)[name];
    const { from, to, empty } = state.selection;
    if (empty) {
      const marks = state.storedMarks || state.selection.$from.marks();
      return marks.some((mark) => mark.type === type);
    }
    return state.doc.rangeHasMark(from, to, type);
  };


  const applyAlign = (value: 'left' | 'center' | 'right' | 'justify') => {
    withView((view) => cmd.setTextAlign(view, value));
    setAlignment(value);
  };

  const switchView = (next: ViewMode) => {
    const view = viewRef.current;
    const tab = getActiveTab();
    if (next === 'source' || next === 'compare') {
      if ((viewMode === 'render' || viewMode === 'reading') && view) {
        const currentText = serializeDoc(view.state.doc, originalRef.current);
        setSourceText(currentText);
        if (tab) tab.sourceText = currentText;
      }
    }
    if (next === 'reading' && view) {
      const html = docToHtml(view.state.doc);
      setPreviewHtml(html);
      if (tab) tab.previewHtml = html;
    }
    if (next === 'render' && view) {
      const current = serializeDoc(view.state.doc, originalRef.current);
      if (current !== sourceText) {
        const parsed = parseMarkdown(sourceText);
        resetActiveEditor(parsed.doc);
        originalRef.current = parsed.text;
        const html = docToHtml(parsed.doc);
        setPreviewHtml(html);
        if (tab) {
          tab.state = view.state;
          tab.originalText = parsed.text;
          tab.sourceText = parsed.text;
          tab.previewHtml = html;
          tab.dirty = parsed.text !== tab.savedText;
          syncTabMeta(tab);
        }
        refresh();
      }
    }
    setViewMode(next);
    setFileMenu(false);
  };

  const handleSourceChange = (value: string) => {
    sourceEditingRef.current = true;
    setSourceText(value);
    const parsed = parseMarkdown(value);
    originalRef.current = parsed.text;
    resetActiveEditor(parsed.doc);
    const html = docToHtml(parsed.doc);
    setPreviewHtml(html);
    const tab = getActiveTab();
    if (tab) {
      tab.state = viewRef.current?.state || tab.state;
      tab.originalText = parsed.text;
      tab.sourceText = value;
      tab.previewHtml = html;
      tab.dirty = value !== tab.savedText;
      syncTabMeta(tab);
    }
    setDirty(tab ? tab.dirty : value !== savedTextRef.current);
    refresh();
    sourceEditingRef.current = false;
  };

  const syncPanes = (origin: 'source' | 'render') => {
    if (!syncScroll || viewMode !== 'compare' || syncingRef.current) return;
    const left = diffMode ? compareLeftScrollRef.current : sourceRef.current;
    const from = origin === 'source' ? left : secondaryScrollRef.current;
    const to = origin === 'source' ? secondaryScrollRef.current : left;
    if (!from || !to) return;
    syncingRef.current = true;
    const topRange = from.scrollHeight - from.clientHeight;
    const topTarget = to.scrollHeight - to.clientHeight;
    if (topRange > 0 && topTarget > 0) to.scrollTop = (from.scrollTop / topRange) * topTarget;
    const leftRange = from.scrollWidth - from.clientWidth;
    const leftTarget = to.scrollWidth - to.clientWidth;
    if (leftRange > 0 && leftTarget > 0) to.scrollLeft = (from.scrollLeft / leftRange) * leftTarget;
    requestAnimationFrame(() => {
      syncingRef.current = false;
    });
  };

  const waitForPaint = () =>
    new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => resolve());
      });
    });

  const waitForPrintPages = async () => {
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const stack = printRef.current?.querySelector<HTMLElement>('.page-stack');
      if (stack?.dataset.ready === '1') return;
      await new Promise((resolve) => window.setTimeout(resolve, 30));
    }
  };

  const openPrintPreview = () => {
    const view = viewRef.current;
    if (view) setPreviewHtml(docToHtml(view.state.doc));
    setPrintOpen(true);
    setFileMenu(false);
  };

  const doPrint = async () => {
    await waitForPrintPages();
    await waitForPaint();
    await hydrateMermaid(printRef.current);
    await document.fonts?.ready;
    if (api?.print) {
      const result = await api.print(pageSetupPayload(pageSetup));
      if (!result.ok && result.error && !/cancel/i.test(result.error)) {
        window.alert(`${t('打印失败', 'Print failed')}: ${result.error}`);
      }
      return;
    }
    window.print();
  };

  const exportDocument = async (format: 'doc' | 'docx' | 'wps' | 'pdf' | 'txt' | 'html') => {
    const view = viewRef.current;
    if (!view) return;
    if (!api) {
      window.alert(t('请在Electron窗口中运行以导出文档', 'Run the Electron window to export documents.'));
      return;
    }
    const html = docToHtml(view.state.doc);
    const baseName = (file?.name || t('未命名')).replace(/\.(md|markdown|mdown|txt)$/i, '') || t('未命名');
    setDialog(null);
    setFileMenu(false);

    if (format === 'txt') {
      const result = await api.exportText({ text: plainTextFromHtml(cleanExportHtml(html)), suggestedName: `${baseName}.txt` });
      if (result && !result.ok) window.alert(`${t('导出失败', 'Export failed')}: ${result.error || t('未知错误', 'Unknown error')}`);
      return;
    }

    if (format === 'html') {
      const baseHref = file?.path ? fileBaseHref(file.path) : '';
      const standalone = buildHtmlExport(html, { title: baseName, baseHref, language });
      const result = await api.exportHtml({ html: standalone, suggestedName: `${baseName}.html` });
      if (result && !result.ok && !result.canceled) window.alert(`${t('导出失败', 'Export failed')}: ${result.error || t('未知错误', 'Unknown error')}`);
      return;
    }

    if (format === 'pdf') {
      setPreviewHtml(html);
      setPrintOpen(true);
      await waitForPrintPages();
      await waitForPaint();
      await hydrateMermaid(printRef.current);
      await document.fonts?.ready;
      const result = await api.exportPdf({ suggestedName: `${baseName}.pdf`, ...pageSetupPayload(pageSetup) });
      setPrintOpen(false);
      if (result && !result.ok && !result.canceled) window.alert(`${t('导出失败', 'Export failed')}: ${result.error || t('未知错误', 'Unknown error')}`);
      return;
    }

    const cleanHtml = cleanExportHtml(html);
    if (format === 'docx') {
      const result = await api.exportDocx({ html: cleanHtml, suggestedName: `${baseName}.docx` });
      if (result && !result.ok && !result.canceled) window.alert(`${t('导出失败', 'Export failed')}: ${result.error || t('未知错误', 'Unknown error')}`);
      return;
    }
    const result = await api.exportRtf({ format, html: cleanHtml, suggestedName: `${baseName}.${format}` });
    if (result && !result.ok && !result.canceled) window.alert(`${t('导出失败', 'Export failed')}: ${result.error || t('未知错误', 'Unknown error')}`);
  };

  const openAbout = () => {
    setAboutOpen(true);
    setFileMenu(false);
  };

  const openPageSetup = () => {
    setPageDraft(pageSetup);
    setPageSetupOpen(true);
    setFileMenu(false);
  };

  const applyPageSetup = () => {
    const next = normalizePageSetup(pageDraft);
    setPageSetup(next);
    setPageSetupOpen(false);
    setFileMenu(false);
  };

  const insertFromDialog = () => {
    if (!dialog || dialog.type === 'export') return;
    const view = viewRef.current;
    if (!view) return;
    if (dialog.type === 'link') {
      if (!cmd.insertLink(view, linkUrl.trim())) {
        window.alert(t('链接地址无效请使用httphttps或mailto开头的地址', 'The link address is invalid. Use an http://, https:// or mailto: address.'));
        return;
      }
    } else if (dialog.type === 'image') {
      if (!cmd.insertImage(view, imageUrl.trim(), imageAlt.trim())) {
        window.alert(t('图片地址无效请使用http地址dataimage或本地相对路径', 'The image address is invalid. Use an http(s) address, data:image or a local relative path.'));
        return;
      }
    } else if (dialog.type === 'mermaid') {
      if (!mermaidCode.trim()) {
        window.alert(t('请输入Mermaid源码', 'Enter Mermaid source.'));
        return;
      }
      cmd.insertMermaid(view, mermaidCode);
    } else if (dialog.type === 'math') {
      if (!mathLatex.trim()) {
        window.alert(t('请输入LaTeX公式', 'Enter a LaTeX formula.'));
        return;
      }
      if (mathDisplay) cmd.insertMathBlock(view, mathLatex);
      else cmd.insertMathInline(view, mathLatex);
    }
    view.focus();
    refresh();
    setDialog(null);
  };

  const printNow = async () => {
    openPrintPreview();
    await waitForPaint();
    await hydrateMermaid(printRef.current);
    await document.fonts?.ready;
    await doPrint();
  };

  const themeIcon =
    themeMode === 'dark' ? <Sun size={17} /> : themeMode === 'eye' ? <Leaf size={17} /> : themeMode === 'system' ? <Monitor size={17} /> : <Moon size={17} />;

  const printPageCss = `@page { size: ${pageSetup.size} ${pageSetup.landscape ? 'landscape' : 'portrait'}; margin: 0; }`;

  const syntaxPanelWidth = 360;
  let syntaxPanelStyle: React.CSSProperties | undefined;
  if (syntaxEditor) {
    const top = Math.max(116, Math.min(syntaxEditor.anchor.top, window.innerHeight - 380));
    const maxLeft = Math.max(12, window.innerWidth - syntaxPanelWidth - 18);
    // Keep the panel to the right of the node where possible. A wide display
    // formula spans the page, so fall back to the right side of the window
    // rather than covering the document from the left.
    const preferredLeft = syntaxEditor.anchor.right + 14;
    const left =
      preferredLeft <= maxLeft
        ? preferredLeft
        : Math.min(maxLeft, Math.max(syntaxEditor.anchor.left + 12, window.innerWidth - syntaxPanelWidth - 24));
    syntaxPanelStyle = {
      left,
      top,
      maxHeight: `calc(100vh - ${top}px - 18px)`
    };
  }

  const mathPreview = syntaxEditor && syntaxEditor.kind !== 'mermaid' ? syntaxEditor.value : '';
  let mathPreviewNode: React.ReactNode = null;
  if (syntaxEditor && mathPreview) {
    try {
      mathPreviewNode = (
        <div
          className="syntax-editor-preview"
          dangerouslySetInnerHTML={{
            __html: katex.renderToString(mathPreview, {
              throwOnError: true,
              displayMode: syntaxEditor.kind === 'math_block',
              strict: 'ignore'
            })
          }}
        />
      );
    } catch {
      mathPreviewNode = (
        <div className="syntax-editor-preview syntax-editor-preview-error">
          {language === 'en' ? 'Formula syntax error' : '公式语法错误'}
        </div>
      );
    }
  }

  const activeTab = getActiveTab();
  const compareTargetTab =
    viewMode === 'compare'
      ? compareTargetId === 'active'
        ? activeTab
        : tabsRef.current.find((tab) => tab.id === compareTargetId) || activeTab
      : null;
  const compareTargetHtml = compareTargetTab?.previewHtml ?? previewHtml;
  const showCompareDiff = viewMode === 'compare' && diffMode;
  const compareDiff = useMemo(
    () =>
      showCompareDiff
        ? buildDiffHtml(previewHtml, compareTargetHtml)
        : { leftHtml: previewHtml, rightHtml: compareTargetHtml, changes: 0 },
    [compareTargetHtml, previewHtml, showCompareDiff]
  );

  return (
    <div className="app">
      <style>{printPageCss}</style>
      <header
        className="titlebar"
        onDoubleClick={(event) => {
          if ((event.target as HTMLElement).closest('button, .doc-tab, .doc-tab-actions')) return;
          api?.maximize();
        }}
      >
        <div className="titlebar-left">
          <div className="app-badge" title="Doc Lite">
            <img src={appIcon} alt="Doc Lite" />
          </div>
          <button className="quick" title={t('打开一个或多个文件')} aria-label={t('打开一个或多个文件')} onClick={() => void openFile()}>
            <FolderOpen size={17} />
          </button>
          <button className="quick" title={t('保存')} aria-label={t('保存')} onClick={save}>
            <Save size={17} />
          </button>
          <span className="quick-divider" />
          <button className="quick" title={t('撤销')} aria-label={t('撤销')} onClick={() => withView((view) => void cmd.run(view, undo))}>
            <Undo2 size={17} />
          </button>
          <button className="quick" title={t('重做')} aria-label={t('重做')} onClick={() => withView((view) => void cmd.run(view, redo))}>
            <Redo2 size={17} />
          </button>
        </div>
        <DocumentTabs
          tabs={tabMetas}
          activeId={activeTabId}
          onActivate={(id) => activateTab(id, true)}
          onClose={closeTab}
          onNew={newDocument}
          onOpen={() => void openFile()}
          onCloseActive={() => closeTab()}
          language={language}
        />
        <div className="titlebar-right">
          <button
            className="quick"
            title={t('切换外观', 'Switch appearance: Light → Dark → Eye care → System')}
            aria-label={t('切换外观')}
            onClick={cycleTheme}
          >
            {themeIcon}
          </button>
          <div className="window-controls">
            <button className="winbtn" title={t('最小化')} aria-label={t('最小化')} onClick={() => api?.minimize()}>
              <Minus size={14} />
            </button>
            <button className="winbtn" title={t('最大化还原')} aria-label={t('最大化还原')} onClick={() => api?.maximize()}>
              <Square size={12} />
            </button>
            <button className="winbtn close" title={t('关闭')} aria-label={t('关闭窗口')} onClick={closeWindow}>
              <X size={15} />
            </button>
          </div>
        </div>
      </header>

      <div
        className={`ribbon ${ribbonCollapsed ? 'collapsed' : ''} ${ribbonView.showLabels ? '' : 'labels-hidden'} ${ribbonView.showGroupLabels ? '' : 'group-labels-hidden'} ${ribbonView.center ? 'center' : ''} layout-${ribbonView.layout}`}
        onContextMenu={openRibbonMenu}
        onMouseEnter={cancelAutoHide}
        onMouseLeave={scheduleAutoHide}
      >
        <div className="ribbon-tabs">
          <button className={`ftab ${fileMenu ? 'active' : ''}`} onClick={() => { setLanguageMenu(false); setFileMenu((value) => !value); }}>
            <MenuIcon size={15} strokeWidth={2.4} />
            {t('文件')}
          </button>
          <button className={`tab ${tab === 'home' ? 'active' : ''}`} onClick={() => selectTab('home')} onDoubleClick={() => setRibbonCollapsed(true)}>
            {t('开始')}
          </button>
          <button className={`tab ${tab === 'insert' ? 'active' : ''}`} onClick={() => selectTab('insert')} onDoubleClick={() => setRibbonCollapsed(true)}>
            {t('插入')}
          </button>
          <button className={`tab ${tab === 'view' ? 'active' : ''}`} onClick={() => selectTab('view')} onDoubleClick={() => setRibbonCollapsed(true)}>
            {t('视图')}
          </button>
          {tableState && viewMode === 'render' ? (
            <button
              className={`tab table-tools-tab ${tab === 'table' ? 'active' : ''}`}
              onClick={() => selectTab('table')}
              onDoubleClick={() => setRibbonCollapsed(true)}
              title={t('光标位于表格中时显示表格工具', 'Table tools appear when the cursor is inside a table')}
            >
              {t('表格工具')}
            </button>
          ) : null}
          <button className={`tab ${tab === 'help' ? 'active' : ''}`} onClick={() => selectTab('help')} onDoubleClick={() => setRibbonCollapsed(true)}>
            {t('帮助')}
          </button>
          <div className="language-picker" ref={languageMenuRef}>
            <button
              type="button"
              className={`language-tab ${languageMenu ? 'active' : ''}`}
              aria-haspopup="menu"
              aria-expanded={languageMenu}
              title={t('界面语言', 'Language')}
              onClick={() => { setFileMenu(false); setLanguageMenu((value) => !value); }}
            >
              {language === 'en' ? '语言' : 'Languange'}
              <ChevronDown size={12} />
            </button>
            {languageMenu ? (
              <div className="language-menu" role="menu" aria-label={t('语言')}>
                <button
                  type="button"
                  className={languagePreference === 'zh' ? 'active' : ''}
                  onClick={() => {
                    setLanguagePreference('zh');
                    setLanguageMenu(false);
                  }}
                >
                  {t('中文')} <span>{languagePreference === 'zh' ? '✓' : ''}</span>
                </button>
                <button
                  type="button"
                  className={languagePreference === 'en' ? 'active' : ''}
                  onClick={() => {
                    setLanguagePreference('en');
                    setLanguageMenu(false);
                  }}
                >
                  English <span>{languagePreference === 'en' ? '✓' : ''}</span>
                </button>
                <button
                  type="button"
                  className={languagePreference === 'system' ? 'active' : ''}
                  onClick={() => {
                    setLanguagePreference('system');
                    setLanguageMenu(false);
                  }}
                >
                  {t('跟随系统', 'Follow system')}
                  <span>{languagePreference === 'system' ? `✓ ${language === 'zh' ? '中文' : 'English'}` : ''}</span>
                </button>
              </div>
            ) : null}
          </div>
          <button
            className="ribbon-collapse"
            title={ribbonCollapsed ? t('展开功能区') : t('隐藏功能区')}
            aria-label={ribbonCollapsed ? t('展开功能区') : t('隐藏功能区')}
            onClick={() => setRibbonCollapsed((value) => !value)}
          >
            {ribbonCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>
        </div>

        {fileMenu ? (
          <div className="file-menu">
            <button onClick={newDocument}><FilePlus size={16} />{t('新建')}</button>
            <button
              onClick={() => void openFile()}
              title={t('可一次选择多个文件，全部在当前窗口的新标签页打开')}
            >
              <FolderOpen size={16} />{t('打开')}…
            </button>
            <button onClick={save}><Save size={16} />{t('保存')}</button>
            <button onClick={saveAs}><Save size={16} />{t('另存为')}…</button>
            <div className="file-menu-sep" />
            <button onClick={() => { setFileMenu(false); setDialog({ type: 'export' }); }}><Download size={16} />{t('导出')}…</button>
            <button onClick={openPrintPreview}><Printer size={16} />{t('打印预览')}</button>
            <button onClick={printNow}><Printer size={16} />{t('打印')}</button>
            <button onClick={openPageSetup}><Settings2 size={16} />{t('页面设置')}…</button>
            <div className="file-menu-sep" />
            <button onClick={closeWindow}>{t('退出')}</button>
          </div>
        ) : null}

        {!ribbonCollapsed ? (
          <div className="ribbon-panel" ref={ribbonRef}>
            {tab === 'home' ? (
            <>
              <Group label={t('剪贴板')} {...groupProps('剪贴板')}>
                <label className="ribbon-select-label" title={t('粘贴模式')}>
                  <span>{t('粘贴模式')}</span>
                  <select
                    className="ribbon-select"
                    value={pasteMode}
                    onChange={(event) => setPasteMode(event.target.value as PasteMode)}
                    aria-label={t('粘贴模式')}
                  >
                    {PASTE_MODES.map((mode) => (
                      <option key={mode.value} value={mode.value} title={language === 'en' ? mode.hintEn : mode.hint}>
                        {language === 'en' ? mode.labelEn : mode.label}
                      </option>
                    ))}
                  </select>
                </label>
              </Group>
              <Group label={t('编辑')} {...groupProps('编辑')}>
                <ToolButton icon={Undo2} label={t('撤销')} onClick={() => withView((view) => void cmd.run(view, undo))} />
                <ToolButton icon={Redo2} label={t('重做')} onClick={() => withView((view) => void cmd.run(view, redo))} />
              </Group>
              <Group label={t('查找')} {...groupProps('查找')}>
                <ToolButton icon={Search} label={t('查找')} onClick={() => { setFindOpen(true); setFindReplaceOpen(false); }} />
                <ToolButton icon={Replace} label={t('替换')} onClick={() => { setFindOpen(true); setFindReplaceOpen(true); }} />
              </Group>
              <Group label={t('字体')} {...groupProps('字体')}>
                <ToolButton icon={Bold} label={t('加粗')} active={markActive('strong')} onClick={() => withView(cmd.toggleStrong)} />
                <ToolButton icon={Italic} label={t('斜体')} active={markActive('em')} onClick={() => withView(cmd.toggleEm)} />
                <ToolButton icon={Strikethrough} label={t('删除线')} active={markActive('strike')} onClick={() => withView(cmd.toggleStrike)} />
                <ToolButton icon={Code2} label={t('行内代码')} active={markActive('code')} onClick={() => withView(cmd.toggleCode)} />
                <ToolButton icon={Superscript} label={t('上标')} active={markActive('superscript')} onClick={() => withView(cmd.toggleSuperscript)} />
                <ToolButton icon={Subscript} label={t('下标')} active={markActive('subscript')} onClick={() => withView(cmd.toggleSubscript)} />
              </Group>
              <Group label={t('段落')} className="paragraph-group" {...groupProps('段落')}>
                <ToolButton icon={List} label={t('项目符号')} onClick={() => withView(cmd.toggleBulletList)} />
                <ToolButton icon={ListOrdered} label={t('编号')} onClick={() => withView(cmd.toggleOrderedList)} />
                <ToolButton icon={IndentDecrease} label={t('减少缩进')} onClick={() => withView(cmd.outdentList)} />
                <ToolButton icon={IndentIncrease} label={t('增加缩进')} onClick={() => withView(cmd.indentList)} />
                <ToolButton icon={AlignLeft} label={t('左对齐')} active={alignment === 'left'} onClick={() => applyAlign('left')} />
                <ToolButton icon={AlignCenter} label={t('居中')} active={alignment === 'center'} onClick={() => applyAlign('center')} />
                <ToolButton icon={AlignRight} label={t('右对齐')} active={alignment === 'right'} onClick={() => applyAlign('right')} />
                <ToolButton icon={AlignJustify} label={t('两端对齐')} active={alignment === 'justify'} onClick={() => applyAlign('justify')} />
                <ToolButton icon={Quote} label={t('引用')} onClick={() => withView(cmd.toggleQuote)} />
              </Group>
              <Group label={t('样式')} {...groupProps('样式')}>
                <div className="style-gallery">
                  {STYLE_OPTIONS.map((option) => (
                    <button
                      key={option.level}
                      type="button"
                      className={`style-card style-level-${option.level} ${option.level >= 1 ? 'heading-style' : ''} ${heading === option.level ? 'active' : ''}`}
                      title={language === 'en' ? option.labelEn : option.label}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() =>
                        withView((view) => {
                          if (option.level === 0) cmd.setParagraph(view);
                          else cmd.setHeading(view, option.level);
                        })
                      }
                    >
                      {language === 'en' ? option.labelEn : option.label}
                    </button>
                  ))}
                </div>
              </Group>
            </>
          ) : tab === 'insert' ? (
            <>
              <Group label={t('插入')} {...groupProps('插入')}>
                <ToolButton icon={Link2} label={t('链接')} onClick={() => setDialog({ type: 'link' })} />
                <ToolButton icon={ImageIcon} label={t('图片')} onClick={() => setDialog({ type: 'image' })} />
                <TableInsertMenu
                  language={language}
                  t={t}
                  onInsert={(rows, cols, style) => withView((view) => cmd.insertTable(view, rows, cols, style))}
                />
                <ToolButton icon={Workflow} label="Mermaid" onClick={() => setDialog({ type: 'mermaid' })} />
                <ToolButton icon={Sigma} label={t('公式')} onClick={() => setDialog({ type: 'math' })} />
                <ToolButton icon={SquareCode} label={t('代码块')} onClick={() => withView(cmd.setCodeBlock)} />
                <ToolButton icon={Minus} label={t('分割线')} onClick={() => withView(cmd.insertRule)} />
              </Group>
              <div className="ribbon-hint">
                {language === 'en'
                  ? 'Mermaid supports flow, sequence and Gantt diagrams. Formulas work inline as $…$ or as blocks $$…$$; both can also be inserted from the Insert tab.'
                  : 'Mermaid 支持流程 / 时序 / 甘特等图；公式支持行内 $…$ 与公式块 $$…$$，也可从“插入”入口完成。'}
              </div>
            </>
          ) : tab === 'view' ? (
            <>
              <Group label={t('模式')} {...groupProps('模式')}>
                <ToolButton icon={FileText} label={t('渲染')} active={viewMode === 'render'} onClick={() => switchView('render')} />
                <ToolButton icon={FileCode2} label={t('源码')} active={viewMode === 'source'} onClick={() => switchView('source')} />
                <ToolButton icon={Columns2} label={t('对照')} active={viewMode === 'compare'} onClick={() => switchView('compare')} />
                <ToolButton icon={Eye} label={t('阅读')} active={viewMode === 'reading'} onClick={() => switchView('reading')} />
              </Group>
              <Group label={t('页面')} {...groupProps('页面')}>
                <ToolButton
                  icon={Rows2}
                  label={t('分页')}
                  title={language === 'en' ? 'Show page boundaries and page numbers; printing uses the real page setup' : '显示页面边界与页码；打印按页面设置真实分页'}
                  active={pagination}
                  onClick={() => setPagination((value) => !value)}
                />
                <ToolButton icon={Settings2} label={t('页面设置')} onClick={openPageSetup} />
              </Group>
              <Group label={t('分屏')} {...groupProps('分屏')}>
                <ToolButton
                  icon={PanelRight}
                  label={t('分屏')}
                  title={
                    viewMode === 'compare'
                      ? t('对照模式始终分屏')
                      : splitOpen
                        ? t('关闭分屏')
                        : t('同一文件分成两个窗格，独立滚动')
                  }
                  active={splitVisible}
                  disabled={viewMode === 'compare'}
                  onClick={toggleSplit}
                />
                <ToolButton
                  icon={Columns2}
                  label={t('垂直')}
                  title={
                    viewMode === 'compare'
                      ? t('左右排列，两篇文档同步滚动')
                      : t('左右分屏，两个窗格独立滚动')
                  }
                  active={splitAxis === 'vertical' && splitVisible}
                  onClick={() => chooseSplitAxis('vertical')}
                />
                <ToolButton
                  icon={Rows2}
                  label={t('水平')}
                  title={
                    viewMode === 'compare'
                      ? t('上下排列，两篇文档同步滚动')
                      : t('上下分屏，两个窗格独立滚动')
                  }
                  active={splitAxis === 'horizontal' && splitVisible}
                  onClick={() => chooseSplitAxis('horizontal')}
                />
                <ToolButton
                  icon={RefreshCw}
                  label={t('同步')}
                  title={
                    viewMode === 'compare'
                      ? t('开启 / 关闭左右文档的滚动同步')
                      : t('仅对照模式支持同步滚动；非对照分屏始终独立滚动')
                  }
                  active={syncScroll && viewMode === 'compare'}
                  disabled={viewMode !== 'compare'}
                  onClick={() => setSyncScroll((value) => !value)}
                />
                <ToolButton
                  icon={Diff}
                  label={t('差异')}
                  title={
                    viewMode === 'compare'
                      ? t('高亮显示左右两篇文档的块级差异；开启后左右两栏为只读')
                      : t('仅对照模式支持差异高亮')
                  }
                  active={diffMode && viewMode === 'compare'}
                  disabled={viewMode !== 'compare'}
                  onClick={() => setDiffMode((value) => !value)}
                />
              </Group>
              <Group label={t('显示')} {...groupProps('显示')}>
                <ToolButton icon={Sun} label={t('浅色')} active={themeMode === 'light'} onClick={() => setThemeMode('light')} />
                <ToolButton icon={Moon} label={t('深色')} active={themeMode === 'dark'} onClick={() => setThemeMode('dark')} />
                <ToolButton icon={Monitor} label={t('跟随系统')} active={themeMode === 'system'} onClick={() => setThemeMode('system')} />
                <ToolButton icon={Leaf} label={t('护眼')} active={themeMode === 'eye'} onClick={() => setThemeMode('eye')} />
              </Group>
              <Group label={t('输出')} {...groupProps('输出')}>
                <ToolButton icon={Download} label={t('导出')} onClick={() => setDialog({ type: 'export' })} />
                <ToolButton icon={Printer} label={t('打印预览')} onClick={openPrintPreview} />
                <ToolButton icon={Printer} label={t('打印')} onClick={printNow} />
              </Group>
              <Group label={t('缩放')} {...groupProps('缩放')}>
                <ToolButton icon={ZoomOut} label={t('缩小')} onClick={() => changeZoom(-10)} />
                <div className="zoom-value">
                  {viewMode === 'compare' ? `${compareZoomSide === 'source' ? t('源码') : t('渲染')} ` : ''}
                  {zoom}%
                </div>
                <ToolButton icon={ZoomIn} label={t('放大')} onClick={() => changeZoom(10)} />
              </Group>
            </>
          ) : tab === 'table' && tableState ? (
            <TableRibbon
              state={tableState}
              language={language}
              t={t}
              onAddRowAbove={() => withView(cmd.addRowAbove)}
              onAddRowBelow={() => withView(cmd.addRowBelow)}
              onAddColumnLeft={() => withView(cmd.addColumnLeft)}
              onAddColumnRight={() => withView(cmd.addColumnRight)}
              onDeleteRow={() => withView(cmd.removeRow)}
              onDeleteColumn={() => withView(cmd.removeColumn)}
              onDeleteTable={() => withView(cmd.removeTable)}
              onAlignColumn={(align) => withView((view) => cmd.setTableColumnAlign(view, align))}
              onSort={(direction) => withView((view) => cmd.sortTableByColumn(view, direction))}
              onSelect={(kind) => withView((view) => cmd.selectTable(view, kind))}
              onStyle={(style) => withView((view) => cmd.setTableAttrs(view, { tableStyle: style }))}
              onOpenProperties={() => setTablePropsOpen(true)}
            />
          ) : (
            <>
              <Group label={t('帮助')} {...groupProps('帮助')}>
                <ToolButton
                  icon={BookOpen}
                  label={t('快捷键')}
                  onClick={() =>
                    window.alert(
                      language === 'en'
                        ? 'Shortcuts: Ctrl/Cmd+S save, Ctrl/Cmd+O open, Ctrl/Cmd+F find, Ctrl/Cmd+H replace, Ctrl+B bold, Ctrl+I italic, Ctrl+Z undo, Ctrl+Y redo; Ctrl + wheel zooms inside a view.'
                        : '快捷键：Ctrl/Cmd+S 保存，Ctrl/Cmd+O 打开，Ctrl/Cmd+F 查找，Ctrl/Cmd+H 替换，Ctrl+B 加粗，Ctrl+I 斜体，Ctrl+Z 撤销，Ctrl+Y 重做；视图内可用 Ctrl+滚轮缩放。'
                    )
                  }
                />
                <ToolButton icon={Info} label={t('关于小文')} onClick={openAbout} />
              </Group>
              <Group label={t('版本')} {...groupProps('版本')}>
                <div className="about-inline">
                  <img src={appIcon} alt="" />
                  <div>
                    <strong>{language === 'en' ? 'Doc Lite' : '小文 Doc Lite'}</strong>
                    <span>v{appVersion} · {t('多文件版', 'Multi-file edition')}</span>
                  </div>
                </div>
              </Group>
              <div className="ribbon-hint">
                {language === 'en'
                  ? 'Markdown-first editing with Word-style commands. Mermaid, formulas, super/subscripts and multiple export formats are supported. See About Doc Lite for author information.'
                  : 'Markdown 优先、Word 式操作；支持 Mermaid、公式、上下标与多格式导出。作者信息见“关于小文”。'}
              </div>
            </>
          )}
          </div>
        ) : null}
      </div>

      {ribbonMenu ? (
        <div
          className="ribbon-menu"
          role="menu"
          aria-label={t('功能区显示选项')}
          style={{ left: ribbonMenu.x, top: ribbonMenu.y }}
          onContextMenu={(event) => event.preventDefault()}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest('button')) setRibbonMenu(null);
          }}
        >
          <button
            className="ribbon-menu-item"
            role="menuitemcheckbox"
            aria-checked={!ribbonCollapsed}
            onClick={() => setRibbonCollapsed((value) => !value)}
          >
            <span className="ribbon-menu-check">{ribbonCollapsed ? '' : '✓'}</span>
            {t('显示功能区')}
          </button>
          <button
            className="ribbon-menu-item"
            role="menuitemcheckbox"
            aria-checked={ribbonView.showLabels}
            onClick={() => patchRibbonView({ showLabels: !ribbonView.showLabels })}
          >
            <span className="ribbon-menu-check">{ribbonView.showLabels ? '✓' : ''}</span>
            {t('显示功能区按钮名')}
          </button>
          <button
            className="ribbon-menu-item"
            role="menuitemcheckbox"
            aria-checked={ribbonView.showGroupLabels}
            onClick={() => patchRibbonView({ showGroupLabels: !ribbonView.showGroupLabels })}
          >
            <span className="ribbon-menu-check">{ribbonView.showGroupLabels ? '✓' : ''}</span>
            {t('显示功能分组名')}
          </button>
          <button
            className="ribbon-menu-item"
            role="menuitemcheckbox"
            aria-checked={ribbonView.center}
            onClick={() => patchRibbonView({ center: !ribbonView.center })}
          >
            <span className="ribbon-menu-check">{ribbonView.center ? '✓' : ''}</span>
            {t('功能区按钮居中')}
          </button>
          <button
            className="ribbon-menu-item"
            role="menuitemcheckbox"
            aria-checked={ribbonView.autoHide}
            onClick={() => {
              const next = !ribbonView.autoHide;
              patchRibbonView({ autoHide: next, pinned: next ? false : ribbonView.pinned });
            }}
          >
            <span className="ribbon-menu-check">{ribbonView.autoHide ? '✓' : ''}</span>
            {t('功能区自动折叠')}
          </button>
          <button
            className="ribbon-menu-item"
            role="menuitemcheckbox"
            aria-checked={ribbonView.pinned}
            onClick={() => {
              const next = !ribbonView.pinned;
              patchRibbonView({ pinned: next, autoHide: next ? false : ribbonView.autoHide });
            }}
          >
            <span className="ribbon-menu-check">{ribbonView.pinned ? '✓' : ''}</span>
            {t('锁定显示不自动折叠', 'Keep ribbon visible (no auto-hide)')}
          </button>
          <div className="ribbon-menu-sep" />
          <div className="ribbon-menu-heading">{t('布局方案')}</div>
          <div className="ribbon-menu-chips">
            {([
              ['standard', language === 'en' ? 'Standard' : '标准'],
              ['compact', language === 'en' ? 'Compact' : '紧凑'],
              ['two-row', language === 'en' ? 'Two-row' : '两行']
            ] as [RibbonLayout, string][]).map(([value, label]) => (
              <button
                key={value}
                className={`ribbon-menu-chip ${ribbonView.layout === value ? 'active' : ''}`}
                onClick={() => patchRibbonView({ layout: value })}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="ribbon-menu-heading">{t('分组顺序')}</div>
          <div className="ribbon-menu-chips">
            {([
              ['default', language === 'en' ? 'Default' : '默认'],
              ['edit-first', language === 'en' ? 'Edit first' : '编辑优先'],
              ['style-first', language === 'en' ? 'Styles first' : '样式优先']
            ] as [RibbonOrder, string][]).map(([value, label]) => (
              <button
                key={value}
                className={`ribbon-menu-chip ${ribbonView.order === value ? 'active' : ''}`}
                onClick={() => patchRibbonView({ order: value })}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="ribbon-menu-note">{t('右键功能区可再次打开设置会自动保存', 'Right-click the ribbon to reopen this menu. Settings are saved automatically.')}</div>
        </div>
      ) : null}

      <main
        ref={workspaceRef}
        className={`workspace view-${viewMode} split-${splitAxis} ${splitVisible ? 'has-split' : ''} ${compareDragging ? 'dragging' : ''}`}
        data-theme={effectiveTheme === 'eye' ? 'eye' : undefined}
        onClick={() => fileMenu && setFileMenu(false)}
      >
        <div
          className={`primary-region mode-${viewMode}`}
          style={splitVisible ? { flexBasis: `${activeSplitRatio}%` } : undefined}
        >
          {splitVisible && (viewMode === 'render' || viewMode === 'reading') ? (
            <div className="pane-head pane-head-sticky split-primary-head">
              <span className="pane-title">
                {viewMode === 'render' ? <FileText size={14} /> : <Eye size={14} />}
                {activeTab ? tabTitle(activeTab) : t('当前文档')}
              </span>
            </div>
          ) : null}
          {viewMode === 'compare' ? (
            <section className={`source-pane compare-source ${showCompareDiff ? 'compare-diff-source' : ''}`} onPointerEnter={() => setCompareZoomSide('source')}>
              <div className="pane-head">
                <span className="pane-title"><FileCode2 size={14} /> {t('左侧文档')}</span>
                <div className="pane-head-tools">
                  <select
                    className="compare-doc-select compare-left-select"
                    value={activeTabId}
                    aria-label={t('选择左侧文档')}
                    title={t('选择左侧文档')}
                    onChange={(event) => activateTab(event.target.value, true)}
                  >
                    {tabMetas.map((meta) => (
                      <option key={meta.id} value={meta.id}>
                        {metaTitle(meta)}
                      </option>
                    ))}
                  </select>
                  {!showCompareDiff ? <SourceFontPicker value={sourceFont} onChange={setSourceFont} language={language} /> : null}
                  <span className="pane-meta">
                    {sourceText.split('\n').length} {t('行')} · {sourceText.length} {t('字符')}
                    {pagination ? ` · ${pageSetupLabel(pageSetup, language)} · ${t('约')} ${sourcePageStats(sourceText, 13 * zooms.compareSource / 100, pageInfo.contentHeightPx).pages} ${t('页')}` : ''}
                  </span>
                  <span className="pane-zoom">
                    <button onClick={() => changeZoom(-10, 'compareSource')}>−</button>
                    {zooms.compareSource}%
                    <button onClick={() => changeZoom(10, 'compareSource')}>＋</button>
                  </span>
                </div>
              </div>
              {showCompareDiff ? (
                <div className="compare-diff-scroll" ref={compareLeftScrollRef} onScroll={() => syncPanes('source')}>
                  <div className="compare-paper-wrap">
                    <ReadOnlyPreview
                      html={compareDiff.leftHtml}
                      setup={pageSetup}
                      variant="compare"
                      zoom={zooms.compareSource / 100}
                      pagination={pagination}
                      gapHidden={pageGapHidden}
                      onToggleGap={() => setPageGapHidden((value) => !value)}
                      className="compare-paged"
                      language={language}
                    />
                  </div>
                </div>
              ) : (
                <SourceEditor
                  textareaRef={sourceRef}
                  value={sourceText}
                  onChange={handleSourceChange}
                  onScroll={() => syncPanes('source')}
                  fontKey={sourceFont}
                  fontSize={13 * zooms.compareSource / 100}
                  paged={pagination}
                  pageHeight={pageInfo.contentHeightPx}
                  ariaLabel={t('Markdown源码')}
                  language={language}
                />
              )}
            </section>
          ) : viewMode === 'source' ? (
            <section className={`source-pane full-source ${splitVisible ? 'in-split' : ''}`}>
              <div className="pane-head">
                <span className="pane-title"><FileCode2 size={14} /> {t('Markdown源码')}</span>
                <div className="pane-head-tools">
                  <SourceFontPicker value={sourceFont} onChange={setSourceFont} language={language} />
                  <span className="pane-meta">
                    {sourceText.split('\n').length} {t('行')} · {sourceText.length} {t('字符')}
                    {!splitVisible ? ` · ${t('直接编辑将同步渲染')}` : ''}
                    {pagination ? ` · ${pageSetupLabel(pageSetup, language)} · ${t('约')} ${sourcePageStats(sourceText, 13 * zooms.source / 100, pageInfo.contentHeightPx).pages} ${t('页')}` : ''}
                  </span>
                  <span className="pane-zoom">
                    <button onClick={() => changeZoom(-10, 'source')}>−</button>
                    {zooms.source}%
                    <button onClick={() => changeZoom(10, 'source')}>＋</button>
                  </span>
                </div>
              </div>
              <SourceEditor
                textareaRef={sourceRef}
                value={sourceText}
                onChange={handleSourceChange}
                fontKey={sourceFont}
                fontSize={13 * zooms.source / 100}
                paged={pagination}
                pageHeight={pageInfo.contentHeightPx}
                ariaLabel={t('Markdown源码')}
                language={language}
              />
            </section>
          ) : viewMode === 'reading' ? (
            <div className={`reading-surface ${splitVisible ? 'split-reading-surface' : ''}`}>
              {pagination ? (
                <PagedDocument
                  html={previewHtml}
                  setup={pageSetup}
                  variant="reading"
                  zoom={zooms.reading / 100}
                  gapHidden={pageGapHidden}
                  onToggleGap={() => setPageGapHidden((value) => !value)}
                  className="reading-paged"
                  language={language}
                />
              ) : (
                <div
                  className="paper preview-paper"
                  style={{ zoom: zooms.reading / 100 } as React.CSSProperties}
                >
                  <div className="ProseMirror preview-doc reading-doc" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                </div>
              )}
            </div>
          ) : null}
          {viewMode === 'render' && pagination ? (
            <div className="reading-surface render-preview-surface">
              <div className="render-preview-bar">
                <span className="render-preview-title">
                  <Eye size={14} />
                  <span>
                    {t('分页预览')} · {pageSetupLabel(pageSetup, language)} · {t('列表、表格、代码块可跨页拆分')}
                  </span>
                </span>
                {splitVisible ? (
                  <span className="render-preview-note">{t('在右侧编辑，左侧实时分页')}</span>
                ) : (
                  <button
                    type="button"
                    className="render-preview-edit"
                    onClick={() => {
                      setPagination(false);
                      window.setTimeout(() => viewRef.current?.focus(), 0);
                    }}
                  >
                    {t('编辑')}
                  </button>
                )}
              </div>
              <ReadOnlyPreview
                html={previewHtml}
                setup={pageSetup}
                variant="mirror"
                zoom={zooms.render / 100}
                pagination={pagination}
                gapHidden={pageGapHidden}
                onToggleGap={() => setPageGapHidden((value) => !value)}
                className="render-preview-paged"
                language={language}
              />
            </div>
          ) : null}
          <div
            ref={renderPaperRef}
            className={`paper editor-paper ${viewMode === 'render' ? '' : 'hidden-paper'} ${pagination ? 'paged render-paged-paper' : ''} ${viewMode === 'render' && pagination ? 'editor-paper-preview-source' : ''}`}
            style={{
              zoom: zooms.render / 100,
              ...(pagination ? pagePaperStyle(pageSetup) : {})
            } as React.CSSProperties}
          >
            {viewMode === 'render' && pagination ? null : (
              <RenderPages
                paperRef={renderPaperRef}
                hostRef={hostRef}
                setup={pageSetup}
                enabled={pagination && viewMode === 'render'}
                gapHidden={pageGapHidden}
                onToggleGap={() => setPageGapHidden((value) => !value)}
                zoom={zooms.render / 100}
                revision={tick}
                language={language}
              />
            )}
            <div ref={hostRef} className="editor-host" onFocusCapture={() => { activePaneRef.current = 'primary'; }} />
          </div>
        </div>

        {splitVisible ? (
          <>
            <div
              className={`compare-divider split-divider ${compareDragging ? 'active' : ''}`}
              role="separator"
              aria-orientation={splitAxis === 'vertical' ? 'vertical' : 'horizontal'}
              aria-label={t('拖动调整两栏大小')}
              tabIndex={0}
              onPointerDown={startCompareResize}
              onDoubleClick={() => {
                if (viewMode === 'compare') setCompareSplit(46);
                else setSplitRatio(50);
              }}
              onKeyDown={(event) => {
                const relevant = splitAxis === 'vertical' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
                if (!relevant.includes(event.key)) return;
                event.preventDefault();
                const decrease = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
                nudgeCompareSplit(decrease ? -2 : 2);
              }}
            />
            {viewMode === 'compare' ? (
              <section
                className={`secondary-region compare-render ${showCompareDiff ? 'compare-diff-render' : ''}`}
                ref={secondaryScrollRef}
                onPointerEnter={() => setCompareZoomSide('render')}
                onScroll={() => syncPanes('render')}
              >
                <div className="pane-head pane-head-sticky">
                  <span className="pane-title"><FileText size={14} /> {t('右侧文档')}</span>
                  <div className="pane-head-tools">
                    <select
                      className="compare-doc-select"
                      value={compareTargetId}
                      aria-label={t('选择右侧文档')}
                      title={t('选择要固定到右侧的文档')}
                      onChange={(event) => setCompareTargetId(event.target.value)}
                    >
                      <option value="active">{t('跟随当前文档')}</option>
                      {tabMetas.map((meta) => (
                        <option key={meta.id} value={meta.id}>
                          {metaTitle(meta)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className={`compare-toggle ${diffMode ? 'active' : ''}`}
                      title={t('高亮显示两侧差异')}
                      aria-pressed={diffMode}
                      onClick={() => setDiffMode((value) => !value)}
                    >
                      <Diff size={13} />
                      <span>{t('差异')}</span>
                    </button>
                    <button
                      type="button"
                      className={`compare-toggle ${syncScroll ? 'active' : ''}`}
                      title={t('开启 / 关闭两栏滚动同步')}
                      aria-pressed={syncScroll}
                      onClick={() => setSyncScroll((value) => !value)}
                    >
                      {syncScroll ? <Link2 size={13} /> : <Unlink size={13} />}
                      <span>{t('同步')}</span>
                    </button>
                    {showCompareDiff ? (
                      <span className={`pane-meta ${compareDiff.changes ? 'diff-count' : ''}`}>
                        {compareDiff.changes
                          ? language === 'en'
                            ? `${compareDiff.changes} changes`
                            : `${compareDiff.changes} 处差异`
                          : t('无差异')}
                      </span>
                    ) : null}
                    <span className="pane-zoom">
                      <button onClick={() => changeZoom(-10, 'compareRender')}>−</button>
                      {zooms.compareRender}%
                      <button onClick={() => changeZoom(10, 'compareRender')}>＋</button>
                    </span>
                  </div>
                </div>
                <div className="compare-paper-wrap">
                  <ReadOnlyPreview
                    html={showCompareDiff ? compareDiff.rightHtml : compareTargetHtml}
                    setup={pageSetup}
                    variant="compare"
                    zoom={zooms.compareRender / 100}
                    pagination={pagination}
                    gapHidden={pageGapHidden}
                    onToggleGap={() => setPageGapHidden((value) => !value)}
                    className="compare-paged"
                    language={language}
                  />
                </div>
              </section>
            ) : (
              <section className={`secondary-region split-secondary ${viewMode === 'source' ? 'source-mirror-pane' : 'preview-mirror-pane'}`}>
                <div className="pane-head pane-head-sticky">
                  <span className="pane-title">
                    {viewMode === 'source' ? <FileCode2 size={14} /> : viewMode === 'render' ? <FileText size={14} /> : <Eye size={14} />}
                    {viewMode === 'source' ? t('Markdown源码') : viewMode === 'render' ? t('当前文档') : t('阅读预览')}
                  </span>
                </div>
                {viewMode === 'source' ? (
                  <SourceEditor
                    textareaRef={mirrorSourceRef}
                    value={sourceText}
                    onChange={handleSourceChange}
                    fontKey={sourceFont}
                    fontSize={13 * zooms.source / 100}
                    paged={pagination}
                    pageHeight={pageInfo.contentHeightPx}
                    ariaLabel={t('Markdown源码')}
                    language={language}
                  />
                ) : viewMode === 'render' ? (
                  <div
                    className={`split-scroll secondary-editor-scroll ${pagination ? 'paged' : ''}`}
                    ref={secondaryScrollRef}
                    onPointerDown={() => { activePaneRef.current = 'secondary'; }}
                    onFocusCapture={() => { activePaneRef.current = 'secondary'; }}
                  >
                    <div
                      ref={secondaryPaperRef}
                      className={`paper editor-paper secondary-editor-paper ${pagination ? 'paged render-paged-paper' : ''}`}
                      style={{
                        zoom: zooms.render / 100,
                        ...(pagination ? pagePaperStyle(pageSetup) : {})
                      } as React.CSSProperties}
                    >
                      <RenderPages
                        paperRef={secondaryPaperRef}
                        hostRef={secondaryHostRef}
                        setup={pageSetup}
                        enabled={pagination}
                        gapHidden={pageGapHidden}
                        onToggleGap={() => setPageGapHidden((value) => !value)}
                        zoom={zooms.render / 100}
                        revision={tick}
                        language={language}
                      />
                      <div
                        ref={secondaryHostRef}
                        className="editor-host"
                        onFocusCapture={() => { activePaneRef.current = 'secondary'; }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className={`split-scroll ${pagination ? 'paged' : ''}`} ref={secondaryScrollRef}>
                    <ReadOnlyPreview
                      html={previewHtml}
                      setup={pageSetup}
                      variant="reading"
                      zoom={zooms.reading / 100}
                      pagination={pagination}
                      gapHidden={pageGapHidden}
                      onToggleGap={() => setPageGapHidden((value) => !value)}
                      className="reading-paged split-reading-paged"
                      language={language}
                    />
                  </div>
                )}
              </section>
            )}
          </>
        ) : null}
      </main>

      {syntaxEditor ? (
        <div
          ref={syntaxPanelRef}
          className="syntax-editor"
          style={syntaxPanelStyle}
          role="dialog"
          aria-label={syntaxEditor.kind === 'mermaid' ? t('Mermaid编辑') : t('公式编辑')}
        >
          <div className="syntax-editor-head">
            <div>
              <strong>{syntaxEditor.kind === 'mermaid' ? t('Mermaid编辑') : t('公式编辑')}</strong>
              <span>{syntaxEditor.kind === 'mermaid' ? 'Mermaid' : 'LaTeX'}</span>
            </div>
            <button type="button" className="syntax-editor-close" title={t('关闭')} aria-label={t('关闭')} onClick={closeSyntaxEditor}>
              <X size={15} />
            </button>
          </div>
          <textarea
            className="syntax-editor-input"
            value={syntaxEditor.value}
            onChange={(event) => updateSyntaxEditor(event.target.value)}
            spellCheck={false}
            autoFocus
            aria-label={syntaxEditor.kind === 'mermaid' ? t('Mermaid源码') : t('LaTeX公式')}
          />
          {syntaxEditor.kind === 'mermaid' ? (
            <div ref={syntaxPreviewRef} className="syntax-editor-preview syntax-editor-mermaid-preview">
              <div className="mermaid-canvas" />
            </div>
          ) : (
            mathPreviewNode
          )}
          <div className="syntax-editor-status">
            <span>
              {syntaxEditor.kind === 'mermaid'
                ? t('修改会实时更新正文中的图形')
                : t('输入会实时更新正文语法错误时节点处会显示红框提示', 'Changes update the document in real time. If the syntax is invalid, a red error box appears at the node.')}
            </span>
          </div>
        </div>
      ) : null}

      <FindBar
        open={findOpen}
        replaceOpen={findReplaceOpen}
        viewMode={viewMode}
        compareSide={findCompareSide}
        onChangeCompareSide={setFindCompareSide}
        viewRef={viewRef}
        sourceRef={sourceRef}
        sourceText={sourceText}
        onSourceChange={handleSourceChange}
        revision={tick}
        onClose={() => setFindOpen(false)}
        onToggleReplace={() => setFindReplaceOpen((value) => !value)}
        language={language}
      />

      <footer className="statusbar">
        <span className={`status-msg ${dirty ? 'dirty' : ''}`}>{dirty ? t('未保存') : t('就绪')}</span>
        <span>{viewMode === 'reading' ? t('只读阅读') : viewMode === 'compare' ? (showCompareDiff ? t('差异对比', 'Diff compare') : t('源码对照', 'Source compare')) : viewMode === 'source' ? t('源码编辑') : viewMode === 'render' && pagination ? (splitVisible ? t('左侧分页预览') : t('只读分页预览')) : t('编辑中')}</span>
        <span>{language === 'en' ? `${tabMetas.length} document${tabMetas.length === 1 ? '' : 's'}` : `${tabMetas.length} 个文档`}</span>
        {splitVisible && viewMode !== 'compare' ? (
          <span>{viewMode === 'reading' ? t('分屏 · 阅读预览') : viewMode === 'render' && pagination ? t('分屏 · 左侧分页预览', 'Split · left paginated preview') : t('分屏 · 双栏可编辑')}</span>
        ) : null}
        <span>{t('字数')} {stats.words}</span>
        <span>{t('字符数')} {stats.chars}</span>
        <span>{encodingLabel(file?.encoding || 'utf-8')}</span>
        <span>{file?.eol || 'LF'}</span>
        <span className="status-spacer" />
        <span
          className={`page-status ${pagination ? 'active' : ''}`}
          title={`${t('页边距')}：${t('上')} ${pageSetup.marginTop} / ${t('右')} ${pageSetup.marginRight} / ${t('下')} ${pageSetup.marginBottom} / ${t('左')} ${pageSetup.marginLeft} mm`}
        >
          {pageSetupLabel(pageSetup, language)} · {pagination ? t('分页状态', 'Paginated') : t('连续')}
        </span>
        <span>
          {viewMode === 'compare'
            ? `${language === 'en' ? VIEW_LABELS[viewMode].en : VIEW_LABELS[viewMode].zh} · ${splitAxis === 'vertical' ? t('垂直') : t('水平')}`
            : language === 'en'
              ? VIEW_LABELS[viewMode].en
              : VIEW_LABELS[viewMode].zh}
        </span>
        <span className="zoom-status">
          {viewMode === 'compare'
            ? `${t('源码')} ${zooms.compareSource}% · ${t('渲染')} ${zooms.compareRender}%`
            : `${zoom}%`}
        </span>
      </footer>

      {dialog ? (
        <div className="modal-mask" onClick={() => setDialog(null)}>
          <div
            className={`modal ${dialog.type === 'export' ? 'export-modal' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label={
              dialog.type === 'link'
                ? t('插入链接')
                : dialog.type === 'image'
                  ? t('插入图片')
                  : dialog.type === 'mermaid'
                    ? t('插入Mermaid图')
                    : dialog.type === 'math'
                      ? t('插入公式')
                      : t('导出文档')
            }
            onClick={(event) => event.stopPropagation()}
          >
            <h3>
              {dialog.type === 'link'
                ? t('插入链接')
                : dialog.type === 'image'
                  ? t('插入图片')
                  : dialog.type === 'mermaid'
                    ? t('插入Mermaid图')
                    : dialog.type === 'math'
                      ? t('插入公式')
                      : t('导出文档')}
            </h3>

            {dialog.type === 'link' ? (
              <label>
                {t('链接地址')}
                <input value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} autoFocus />
              </label>
            ) : null}

            {dialog.type === 'image' ? (
              <>
                <label>
                  {t('图片地址')}
                  <input
                    value={imageUrl}
                    onChange={(event) => setImageUrl(event.target.value)}
                    autoFocus
                    placeholder={language === 'en' ? 'https://… or a local relative path' : 'https://… 或本地相对路径'}
                  />
                </label>
                <label>
                  {t('替代文字')}
                  <input value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} />
                </label>
              </>
            ) : null}

            {dialog.type === 'mermaid' ? (
              <>
                <label>
                  {t('Mermaid源码')}
                  <textarea
                    className="dialog-code"
                    value={mermaidCode}
                    onChange={(event) => setMermaidCode(event.target.value)}
                    spellCheck={false}
                    autoFocus
                  />
                </label>
                <p className="dialog-hint">
                  {language === 'en'
                    ? 'Supports flowcharts, sequence diagrams, Gantt charts and more. After inserting, the diagram appears directly in Render mode.'
                    : '支持流程图、时序图、甘特图等 Mermaid 语法；插入后可在渲染模式直接看到图形。'}
                </p>
              </>
            ) : null}

            {dialog.type === 'math' ? (
              <>
                <label>
                  {t('LaTeX公式')}
                  <textarea
                    className="dialog-code math-code"
                    value={mathLatex}
                    onChange={(event) => setMathLatex(event.target.value)}
                    spellCheck={false}
                    autoFocus
                  />
                </label>
                <label className="check-row">
                  <input type="checkbox" checked={mathDisplay} onChange={(event) => setMathDisplay(event.target.checked)} />
                  {language === 'en' ? 'Insert as a display formula block (otherwise inline)' : '作为独立公式块（否则插入行内公式）'}
                </label>
                <p className="dialog-hint">{language === 'en' ? 'Example: E = mc^2, \\frac{a}{b}, \\sum_{i=1}^{n} i.' : '示例：E = mc^2、\\frac{a}{b}、\\sum_{i=1}^{n} i。'}</p>
              </>
            ) : null}

            {dialog.type === 'export' ? (
              <div className="export-list">
                <button onClick={() => void exportDocument('docx')}>
                  <strong>{language === 'en' ? 'Word document (.docx)' : 'Word 文档（.docx）'}</strong>
                  <span>{language === 'en' ? 'Keeps headings, lists, tables and basic styling' : '保留标题、列表、表格与基础样式'}</span>
                </button>
                <button onClick={() => void exportDocument('doc')}>
                  <strong>{language === 'en' ? 'Word 97-2003 (.doc)' : 'Word 97-2003（.doc）'}</strong>
                  <span>{language === 'en' ? 'RTF-compatible format; opens directly in Word / WPS' : 'RTF 兼容格式，Word / WPS 可直接打开'}</span>
                </button>
                <button onClick={() => void exportDocument('wps')}>
                  <strong>{language === 'en' ? 'WPS document (.wps)' : 'WPS 文档（.wps）'}</strong>
                  <span>{language === 'en' ? 'RTF-compatible format; opens directly in WPS Writer' : 'RTF 兼容格式，WPS Writer 可直接打开'}</span>
                </button>
                <button onClick={() => void exportDocument('pdf')}>
                  <strong>{language === 'en' ? 'PDF (.pdf)' : 'PDF（.pdf）'}</strong>
                  <span>{language === 'en' ? 'A4 layout; keeps the current layout and graphics' : 'A4 版式，保留当前排版与图形'}</span>
                </button>
                <button onClick={() => void exportDocument('html')}>
                  <strong>{language === 'en' ? 'HTML page (.html)' : 'HTML 网页（.html）'}</strong>
                  <span>{language === 'en' ? 'Standalone page; keeps headings, tables, links and styling' : '独立网页，保留标题、表格、链接与样式'}</span>
                </button>
                <button onClick={() => void exportDocument('txt')}>
                  <strong>{language === 'en' ? 'Plain text (.txt)' : '纯文本（.txt）'}</strong>
                  <span>{language === 'en' ? 'Body text with Markdown markup removed' : '去掉 Markdown 标记后的正文'}</span>
                </button>
              </div>
            ) : null}

            <div className="modal-actions">
              <button onClick={() => setDialog(null)}>{t('取消')}</button>
              {dialog.type !== 'export' ? (
                <button className="primary" onClick={insertFromDialog}>
                  {t('插入')}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {pageSetupOpen ? (
        <div className="modal-mask" onClick={() => setPageSetupOpen(false)}>
          <div
            className="modal page-setup-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t('页面设置')}
            onClick={(event) => event.stopPropagation()}
          >
            <h3>{t('页面设置')}</h3>
            <div className="page-setup-preview-row">
              <div
                className="page-mini"
                style={{ aspectRatio: `${pageMetrics(pageDraft).widthMm} / ${pageMetrics(pageDraft).heightMm}` }}
                aria-hidden="true"
              >
                <div
                  className="page-mini-margin"
                  style={{
                    top: `${pageDraft.marginTop / pageMetrics(pageDraft).heightMm * 100}%`,
                    right: `${pageDraft.marginRight / pageMetrics(pageDraft).widthMm * 100}%`,
                    bottom: `${pageDraft.marginBottom / pageMetrics(pageDraft).heightMm * 100}%`,
                    left: `${pageDraft.marginLeft / pageMetrics(pageDraft).widthMm * 100}%`
                  }}
                />
              </div>
              <div className="page-setup-summary">
                <strong>{pageSetupLabel(pageDraft, language)}</strong>
                <span>
                  {t('版心')} {Math.round(pageMetrics(pageDraft).contentWidthPx)} × {Math.round(pageMetrics(pageDraft).contentHeightPx)} px (96 dpi)
                </span>
                <span>{t('分页与打印按这套页面设置计算')}</span>
              </div>
            </div>

            <div className="page-setup-section">
              <span className="page-setup-label">{t('纸张')}</span>
              <div className="segmented-control" role="group" aria-label={t('纸张尺寸')}>
                {(['A4', 'A5', 'Letter'] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={pageDraft.size === size ? 'active' : ''}
                    onClick={() => setPageDraft((current) => ({ ...current, size }))}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div className="page-setup-section">
              <span className="page-setup-label">{t('方向')}</span>
              <div className="segmented-control" role="group" aria-label={t('页面方向')}>
                <button
                  type="button"
                  className={!pageDraft.landscape ? 'active' : ''}
                  onClick={() => setPageDraft((current) => ({ ...current, landscape: false }))}
                >
                  {t('纵向')}
                </button>
                <button
                  type="button"
                  className={pageDraft.landscape ? 'active' : ''}
                  onClick={() => setPageDraft((current) => ({ ...current, landscape: true }))}
                >
                  {t('横向')}
                </button>
              </div>
            </div>

            <div className="page-setup-section">
              <span className="page-setup-label">{t('页边距mm', 'Margins (mm)')}</span>
              <div className="margin-grid">
                {([
                  ['marginTop', t('上')],
                  ['marginBottom', t('下')],
                  ['marginLeft', t('左')],
                  ['marginRight', t('右')]
                ] as const).map(([key, label]) => (
                  <label key={key} className="margin-field">
                    <span>{label}</span>
                    <input
                      type="number"
                      min="0"
                      max="60"
                      step="0.1"
                      value={pageDraft[key]}
                      onChange={(event) =>
                        setPageDraft((current) => ({
                          ...current,
                          [key]: event.target.value === '' ? 0 : Number(event.target.value)
                        }))
                      }
                    />
                    <em>mm</em>
                  </label>
                ))}
              </div>
            </div>

            <p className="dialog-hint">
              {language === 'en'
                ? 'Page settings are saved as a local preference and are not written into the Markdown file. All documents share the same page setup.'
                : '页面设置默认作为本机个人偏好保存，不写入 Markdown 文件；不同文档共用同一套页面设置。'}
            </p>
            <div className="modal-actions">
              <button onClick={() => setPageSetupOpen(false)}>{t('取消')}</button>
              <button onClick={() => setPageDraft({ ...DEFAULT_PAGE_SETUP })}>{t('恢复默认')}</button>
              <button className="primary" onClick={applyPageSetup}>{t('应用')}</button>
            </div>
          </div>
        </div>
      ) : null}

      {aboutOpen ? (
        <div className="modal-mask" onClick={() => setAboutOpen(false)}>
          <div className="modal about-modal" role="dialog" aria-modal="true" aria-label={t('关于小文DocLite', 'About Doc Lite')} onClick={(event) => event.stopPropagation()}>
            <div className="about-head">
              <img src={appIcon} alt="Doc Lite" />
              <div>
                <h2>{language === 'en' ? 'Doc Lite' : '小文 Doc Lite'}</h2>
                <p>{language === 'en' ? 'A lightweight, focused, Word-style Markdown desktop editor' : '轻量、专注、Word 风格的 Markdown 桌面编辑器'}</p>
              </div>
            </div>
            <dl className="about-list">
              <dt>{t('版本')}</dt><dd>{appVersion}</dd>
              <dt>{t('作者')}</dt><dd>{language === 'en' ? 'Wang Guan' : '王冠'}</dd>
              <dt>{t('说明')}</dt>
              <dd>
                {language === 'en'
                  ? 'Markdown stays the source, with a browsing, layout, diagramming and printing experience close to Word.'
                  : '以 Markdown 为原文，提供接近 Word 的浏览、排版、绘图与打印体验。'}
              </dd>
            </dl>
            <div className="about-foot">© 2026 {language === 'en' ? 'Wang Guan' : '王冠'} · {language === 'en' ? 'Author attribution reserved' : '保留作者署名权'}</div>
            <div className="modal-actions">
              <button className="primary" onClick={() => setAboutOpen(false)}>{t('知道了')}</button>
            </div>
          </div>
        </div>
      ) : null}

      {tablePropsOpen && tableState ? (
        <TablePropertiesDialog
          attrs={tableState}
          language={language}
          t={t}
          onClose={() => setTablePropsOpen(false)}
          onApply={(attrs: TableAttrs) => {
            withView((view) => cmd.setTableAttrs(view, attrs));
            setTablePropsOpen(false);
          }}
        />
      ) : null}

      {printOpen ? (
        <div className="print-overlay" ref={printRef} role="dialog" aria-modal="true" aria-label={t('打印预览标题')}>
          <div className="print-toolbar">
            <span className="print-toolbar-title">
              <Printer size={15} /> {t('打印预览PDF导出', 'Print preview / PDF export')}{' '}
              <em>{file?.name || (untitled ? t('未命名') + '.md' : t('示例') + '.md')}</em>
            </span>
            <span className="print-page-meta">
              {pageSetupLabel(pageSetup, language)} · {t('边距')} {pageSetup.marginTop}/{pageSetup.marginRight}/{pageSetup.marginBottom}/{pageSetup.marginLeft} mm
            </span>
            <div className="print-toolbar-actions">
              <button onClick={() => setPrintOpen(false)}>{t('关闭')}</button>
              <button className="primary" onClick={() => void doPrint()}><Printer size={14} /> {t('打印')}</button>
            </div>
          </div>
          <div className="print-scroll">
            <PagedDocument
              html={previewHtml}
              setup={pageSetup}
              variant="print"
              className="print-paged"
              language={language}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

