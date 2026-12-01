import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EditorView } from 'prosemirror-view';
import { DOMSerializer, type Node as PMNode } from 'prosemirror-model';
import { undo, redo } from 'prosemirror-history';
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
  Minus,
  Monitor,
  Moon,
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
  Table2,
  Undo2,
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
import { mountEditor, resetEditor, type PasteMode } from './editor/editor';
import * as cmd from './editor/commands';
import { hydrateMermaid, resetMermaidCache } from './editor/mermaid';
import { cleanExportHtml, plainTextFromHtml } from './editor/exporters';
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
import { readSourceFont, SOURCE_FONT_KEY, type SourceFontKey } from './sourceHighlight';
import type { FileInfo } from './types';
import appIcon from '../build/icons/icon.png';
import 'katex/dist/katex.min.css';
import './styles.css';

const SAMPLE = `# 欢迎使用小文 Doc Lite

这是一款 **轻量、专注、Word 风格** 的 Markdown 编辑器。双击文字即可就地修改，选中文字后用功能区排版。

## 快速体验

- 标题：样式库切换 正文 / 标题 1–6
- 列表：项目符号、编号，Tab 多级缩进
- 对齐：左 / 居中 / 右 / 两端
- 表格：插入 3×3，光标在表格内会出现“表格工具”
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
type SplitAxis = 'horizontal' | 'vertical';
type ZoomKey = 'render' | 'source' | 'compareSource' | 'compareRender' | 'reading';

const VIEW_LABELS: Record<ViewMode, string> = {
  render: '渲染模式',
  source: '源码模式',
  compare: '对照模式',
  reading: '阅读模式'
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
    label.textContent = 'Mermaid 图';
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

const THEME_KEY = 'doclite.theme';
const RIBBON_KEY = 'doclite.ribbonCollapsed';
const GROUP_WIDTH_KEY = 'doclite.groupWidths';
const PASTE_MODE_KEY = 'doclite.pasteMode';
const RIBBON_VIEW_KEY = 'doclite.ribbonView';
type RibbonLayout = 'standard' | 'compact' | 'two-row';
type RibbonOrder = 'default' | 'edit-first' | 'style-first';
interface RibbonView {
  showLabels: boolean;
  center: boolean;
  autoHide: boolean;
  pinned: boolean;
  layout: RibbonLayout;
  order: RibbonOrder;
}
const DEFAULT_RIBBON_VIEW: RibbonView = {
  showLabels: true,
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
const PASTE_MODES: { value: PasteMode; label: string; hint: string }[] = [
  { value: 'rich', label: '保留格式', hint: '保留网页 / Word 样式' },
  { value: 'plain', label: '纯文本', hint: '只保留文字与换行' },
  { value: 'markdown', label: 'Markdown', hint: '把源码解析为标题、列表等' },
  { value: 'image', label: '图片', hint: '把剪贴板图片插入正文' }
];
const STYLE_OPTIONS: { level: number; label: string }[] = [
  { level: 0, label: '正文' },
  { level: 1, label: '标题 1' },
  { level: 2, label: '标题 2' },
  { level: 3, label: '标题 3' },
  { level: 4, label: '标题 4' },
  { level: 5, label: '标题 5' },
  { level: 6, label: '标题 6' }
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
  onResize
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  width?: number;
  order?: number;
  onResize?: (width: number) => void;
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
        title="拖动调整这一组的宽度"
        role="separator"
        aria-orientation="vertical"
        aria-label={`调整${label}组的宽度`}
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
  const [appVersion, setAppVersion] = useState('0.3.6');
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
  const [tableActive, setTableActive] = useState(false);
  const [heading, setHeading] = useState(0);
  const [tab, setTab] = useState<'home' | 'insert' | 'view' | 'help'>('home');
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
  const [syncScroll, setSyncScroll] = useState(true);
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
  const workspaceRef = useRef<HTMLElement | null>(null);
  const printRef = useRef<HTMLDivElement | null>(null);
  const renderPaperRef = useRef<HTMLDivElement | null>(null);
  const printReadyRef = useRef<Promise<void>>(Promise.resolve());
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const compareScrollRef = useRef<HTMLDivElement | null>(null);
  const syncingRef = useRef(false);
  const sourceEditingRef = useRef(false);
  const pasteModeRef = useRef<PasteMode>(pasteMode);
  const autoHideTimerRef = useRef<number | null>(null);

  const activeZoomKey = zoomKeyFor(viewMode, compareZoomSide);
  const zoom = zooms[activeZoomKey];
  const pageInfo = pageMetrics(pageSetup);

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

  const refresh = useCallback(() => {
    const view = viewRef.current;
    if (!view) return;
    const state = view.state;
    const text = state.doc.textBetween(0, state.doc.content.size, ' ', ' ');
    const computed = wordStats(text);
    setStats(computed);
    setAlignment(cmd.currentAlign(view));
    setTableActive(cmd.inTable(view));
    setHeading(headingLevel(view));
    setTick((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!hostRef.current || viewRef.current) return;
    const initial = initialRef.current!;
    const handle = mountEditor(hostRef.current, initial.doc, (state) => {
      const changed = !lastDocRef.current || !state.doc.eq(lastDocRef.current);
      lastDocRef.current = state.doc;
      if (changed) {
        const currentText = serializeDoc(state.doc, originalRef.current);
        setDirty(currentText !== savedTextRef.current);
        setPreviewHtml(docToHtml(state.doc));
        if (!sourceEditingRef.current && document.activeElement !== sourceRef.current) {
          setSourceText(currentText);
        }
      }
      refresh();
    }, { getPasteMode: () => pasteModeRef.current });
    viewRef.current = handle.view;
    lastDocRef.current = handle.view.state.doc;
    setSourceText(serializeDoc(handle.view.state.doc, originalRef.current));
    setPreviewHtml(docToHtml(handle.view.state.doc));
    refresh();
    return () => {
      handle.view.destroy();
      viewRef.current = null;
    };
  }, [refresh]);

  const effectiveTheme: 'light' | 'dark' | 'eye' =
    themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    // 护眼模式只作用于工作区/内容，窗口菜单、标题栏与状态栏保持原色。
    document.body.dataset.theme = effectiveTheme === 'eye' ? 'light' : effectiveTheme;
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
    api?.setDirty(dirty);
  }, [api, dirty]);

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
    if (viewMode !== 'compare') return;
    if (sourceRef.current) {
      sourceRef.current.scrollTop = 0;
      sourceRef.current.scrollLeft = 0;
    }
    if (compareScrollRef.current) {
      compareScrollRef.current.scrollTop = 0;
      compareScrollRef.current.scrollLeft = 0;
    }
  }, [viewMode, splitAxis]);

  const selectTab = (next: 'home' | 'insert' | 'view' | 'help') => {
    setTab(next);
    setFileMenu(false);
    if (ribbonCollapsed) setRibbonCollapsed(false);
  };

  const patchRibbonView = (patch: Partial<RibbonView>) => {
    setRibbonView((current) => ({ ...current, ...patch }));
  };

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

  const groupOrderIndex = (label: string) => {
    if (ribbonView.order === 'default') return undefined;
    const list = GROUP_ORDER_PRESETS[ribbonView.order];
    const index = list.indexOf(label);
    return index >= 0 ? index : list.length;
  };

  const groupProps = (label: string) => ({
    width: groupWidths[label],
    order: groupOrderIndex(label),
    onResize: (width: number) => resizeGroup(label, width)
  });

  const confirmDiscard = useCallback(() => {
    if (!dirty) return true;
    return window.confirm('当前文档有未保存的更改。继续操作将丢失这些更改，确定继续吗？');
  }, [dirty]);

  const loadInfo = useCallback(
    (info: FileInfo | null) => {
      if (!info) return;
      if (info.error) {
        window.alert(`打开失败：${info.error}`);
        return;
      }
      const parsed = parseMarkdown(info.text);
      if (viewRef.current) {
        resetEditor(viewRef.current, parsed.doc);
        lastDocRef.current = viewRef.current.state.doc;
      }
      originalRef.current = parsed.text;
      savedTextRef.current = parsed.text;
      setSourceText(parsed.text);
      setPreviewHtml(docToHtml(parsed.doc));
      setFile(info);
      setUntitled(false);
      setDirty(false);
      setFileMenu(false);
      refresh();
    },
    [refresh]
  );

  const openPath = useCallback(
    async (path: string) => {
      if (!api || !confirmDiscard()) return;
      try {
        const info = await api.readFile(path);
        loadInfo(info);
      } catch (error) {
        window.alert(`打开失败：${String((error as Error)?.message || error)}`);
      }
    },
    [api, confirmDiscard, loadInfo]
  );

  const openFile = useCallback(async () => {
    if (!api) {
      window.alert('请在 Electron 窗口中运行以打开本地文件。');
      return;
    }
    if (!confirmDiscard()) return;
    try {
      const info = await api.openFile();
      if (info) loadInfo(info);
    } catch (error) {
      window.alert(`打开失败：${String((error as Error)?.message || error)}`);
    }
  }, [api, confirmDiscard, loadInfo]);

  const newDocument = useCallback(() => {
    if (!confirmDiscard()) return;
    const parsed = parseMarkdown('');
    if (viewRef.current) {
      resetEditor(viewRef.current, parsed.doc);
      lastDocRef.current = viewRef.current.state.doc;
    }
    originalRef.current = parsed.text;
    savedTextRef.current = parsed.text;
    setSourceText(parsed.text);
    setPreviewHtml(docToHtml(parsed.doc));
    setFile(null);
    setUntitled(true);
    setDirty(false);
    setFileMenu(false);
    refresh();
  }, [confirmDiscard, refresh]);

  const closeWindow = useCallback(() => {
    if (api) {
      // Flush the dirty flag before asking the main process to close, so a
      // click right after typing cannot slip past the native save prompt.
      api.setDirty(dirty);
      api.close();
    } else {
      window.close();
    }
  }, [api, dirty]);

  const doSave = useCallback(
    async (saveAs = false): Promise<boolean> => {
      const view = viewRef.current;
      if (!view) return false;
      if (!api) {
        window.alert('请在 Electron 窗口中运行以保存文件。');
        return false;
      }
      const text = serializeDoc(view.state.doc, originalRef.current);
      const payload = {
        path: file?.path,
        text,
        encoding: file?.encoding || 'utf-8',
        eol: file?.eol || 'LF',
        bom: file?.bom || false,
        suggestedName: file?.name || '未命名.md'
      };
      let result: { ok: boolean; path?: string; filePath?: string; name?: string; error?: string } | null = null;
      try {
        result = saveAs || !file?.path ? await api.saveFileAs(payload) : await api.saveFile(payload);
      } catch (error) {
        window.alert(`保存失败：${String((error as Error)?.message || error)}`);
        return false;
      }
      if (!result) return false;
      if (!result.ok) {
        window.alert(`保存失败：${result.error || '未知错误'}`);
        return false;
      }
      const savedPath = result.filePath || result.path || file?.path || '';
      const savedName = result.name || savedPath.split(/[\\/]/).pop() || file?.name || '未命名.md';
      setFile((current) => ({
        path: savedPath,
        name: savedName,
        text: current?.text || '',
        encoding: current?.encoding || 'utf-8',
        bom: current?.bom || false,
        eol: current?.eol || 'LF'
      }));
      originalRef.current = text;
      savedTextRef.current = text;
      const currentText = serializeDoc(view.state.doc, text);
      setSourceText(currentText);
      setUntitled(false);
      setDirty(currentText !== text);
      setFileMenu(false);
      return true;
    },
    [api, file]
  );

  useEffect(() => {
    if (!api) return;
    return api.onSaveBeforeClose(() => {
      void doSave(false).then((saved) => {
        if (saved) api.confirmClose();
      });
    });
  }, [api, doSave]);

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
  }, [save, saveAs, openFile, newDocument]);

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
    const view = viewRef.current;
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

  const inTable = tableActive;

  const applyAlign = (value: 'left' | 'center' | 'right' | 'justify') => {
    withView((view) => cmd.setTextAlign(view, value));
    setAlignment(value);
  };

  const switchView = (next: ViewMode) => {
    const view = viewRef.current;
    if (next === 'source' || next === 'compare') {
      if ((viewMode === 'render' || viewMode === 'reading') && view) {
        setSourceText(serializeDoc(view.state.doc, originalRef.current));
      }
    }
    if (next === 'reading' && view) {
      setPreviewHtml(docToHtml(view.state.doc));
    }
    if (next === 'render' && view) {
      const current = serializeDoc(view.state.doc, originalRef.current);
      if (current !== sourceText) {
        const parsed = parseMarkdown(sourceText);
        resetEditor(view, parsed.doc);
        lastDocRef.current = view.state.doc;
        originalRef.current = parsed.text;
        setPreviewHtml(docToHtml(parsed.doc));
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
    const view = viewRef.current;
    if (view) {
      resetEditor(view, parsed.doc);
      lastDocRef.current = view.state.doc;
    }
    setPreviewHtml(docToHtml(parsed.doc));
    setDirty(value !== savedTextRef.current);
    refresh();
    sourceEditingRef.current = false;
  };

  const syncPanes = (origin: 'source' | 'render') => {
    if (!syncScroll || viewMode !== 'compare' || syncingRef.current) return;
    const from = origin === 'source' ? sourceRef.current : compareScrollRef.current;
    const to = origin === 'source' ? compareScrollRef.current : sourceRef.current;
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
        window.alert(`打印失败：${result.error}`);
      }
      return;
    }
    window.print();
  };

  const exportDocument = async (format: 'doc' | 'docx' | 'wps' | 'pdf' | 'txt') => {
    const view = viewRef.current;
    if (!view) return;
    if (!api) {
      window.alert('请在 Electron 窗口中运行以导出文档。');
      return;
    }
    const html = docToHtml(view.state.doc);
    const baseName = (file?.name || '未命名').replace(/\.(md|markdown|mdown|txt)$/i, '') || '未命名';
    setDialog(null);
    setFileMenu(false);

    if (format === 'txt') {
      const result = await api.exportText({ text: plainTextFromHtml(cleanExportHtml(html)), suggestedName: `${baseName}.txt` });
      if (result && !result.ok) window.alert(`导出失败：${result.error || '未知错误'}`);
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
      if (result && !result.ok && !result.canceled) window.alert(`导出失败：${result.error || '未知错误'}`);
      return;
    }

    const cleanHtml = cleanExportHtml(html);
    if (format === 'docx') {
      const result = await api.exportDocx({ html: cleanHtml, suggestedName: `${baseName}.docx` });
      if (result && !result.ok && !result.canceled) window.alert(`导出失败：${result.error || '未知错误'}`);
      return;
    }
    const result = await api.exportRtf({ format, html: cleanHtml, suggestedName: `${baseName}.${format}` });
    if (result && !result.ok && !result.canceled) window.alert(`导出失败：${result.error || '未知错误'}`);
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
        window.alert('链接地址无效。请使用 http://、https:// 或 mailto: 开头的地址。');
        return;
      }
    } else if (dialog.type === 'image') {
      if (!cmd.insertImage(view, imageUrl.trim(), imageAlt.trim())) {
        window.alert('图片地址无效。请使用 http(s) 地址、data:image 或本地相对路径。');
        return;
      }
    } else if (dialog.type === 'mermaid') {
      if (!mermaidCode.trim()) {
        window.alert('请输入 Mermaid 源码。');
        return;
      }
      cmd.insertMermaid(view, mermaidCode);
    } else if (dialog.type === 'math') {
      if (!mathLatex.trim()) {
        window.alert('请输入 LaTeX 公式。');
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

  return (
    <div className="app">
      <style>{printPageCss}</style>
      <header
        className="titlebar"
        onDoubleClick={(event) => {
          if ((event.target as HTMLElement).closest('button')) return;
          api?.maximize();
        }}
      >
        <div className="titlebar-left">
          <div className="app-badge" title="小文 Doc Lite">
            <img src={appIcon} alt="小文 Doc Lite" />
          </div>
          <button className="quick" title="打开" aria-label="打开文件" onClick={() => void openFile()}>
            <FolderOpen size={17} />
          </button>
          <button className="quick" title="保存" aria-label="保存文件" onClick={save}>
            <Save size={17} />
          </button>
          <span className="quick-divider" />
          <button className="quick" title="撤销" aria-label="撤销" onClick={() => withView((view) => void cmd.run(view, undo))}>
            <Undo2 size={17} />
          </button>
          <button className="quick" title="重做" aria-label="重做" onClick={() => withView((view) => void cmd.run(view, redo))}>
            <Redo2 size={17} />
          </button>
        </div>
        <div className="doc-title" title={file?.name || (untitled ? '未命名.md' : '示例.md')}>
          {file?.name || (untitled ? '未命名.md' : '示例.md')}
          {dirty ? <span className="dirty-dot" aria-label="有未保存的更改" /> : null}
        </div>
        <div className="titlebar-right">
          <button className="quick" title="切换外观：浅色 → 深色 → 护眼 → 跟随系统" aria-label="切换外观" onClick={cycleTheme}>
            {themeIcon}
          </button>
          <div className="window-controls">
            <button className="winbtn" title="最小化" aria-label="最小化" onClick={() => api?.minimize()}>
              <Minus size={14} />
            </button>
            <button className="winbtn" title="最大化 / 还原" aria-label="最大化或还原" onClick={() => api?.maximize()}>
              <Square size={12} />
            </button>
            <button className="winbtn close" title="关闭" aria-label="关闭窗口" onClick={closeWindow}>
              <X size={15} />
            </button>
          </div>
        </div>
      </header>

      <div
        className={`ribbon ${ribbonCollapsed ? 'collapsed' : ''} ${ribbonView.showLabels ? '' : 'labels-hidden'} ${ribbonView.center ? 'center' : ''} layout-${ribbonView.layout}`}
        onContextMenu={openRibbonMenu}
        onMouseEnter={cancelAutoHide}
        onMouseLeave={scheduleAutoHide}
      >
        <div className="ribbon-tabs">
          <button className={`ftab ${fileMenu ? 'active' : ''}`} onClick={() => setFileMenu((value) => !value)}>
            文件
          </button>
          <button className={`tab ${tab === 'home' ? 'active' : ''}`} onClick={() => selectTab('home')} onDoubleClick={() => setRibbonCollapsed(true)}>
            开始
          </button>
          <button className={`tab ${tab === 'insert' ? 'active' : ''}`} onClick={() => selectTab('insert')} onDoubleClick={() => setRibbonCollapsed(true)}>
            插入
          </button>
          <button className={`tab ${tab === 'view' ? 'active' : ''}`} onClick={() => selectTab('view')} onDoubleClick={() => setRibbonCollapsed(true)}>
            视图
          </button>
          <button className={`tab ${tab === 'help' ? 'active' : ''}`} onClick={() => selectTab('help')} onDoubleClick={() => setRibbonCollapsed(true)}>
            帮助
          </button>
          <button
            className="ribbon-collapse"
            title={ribbonCollapsed ? '展开功能区' : '隐藏功能区'}
            aria-label={ribbonCollapsed ? '展开功能区' : '隐藏功能区'}
            onClick={() => setRibbonCollapsed((value) => !value)}
          >
            {ribbonCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>
        </div>

        {fileMenu ? (
          <div className="file-menu">
            <button onClick={newDocument}><FilePlus size={16} />新建</button>
            <button onClick={() => void openFile()}><FolderOpen size={16} />打开…</button>
            <button onClick={save}><Save size={16} />保存</button>
            <button onClick={saveAs}><Save size={16} />另存为…</button>
            <div className="file-menu-sep" />
            <button onClick={() => setDialog({ type: 'export' })}><Download size={16} />导出为…</button>
            <button onClick={openPrintPreview}><Printer size={16} />打印预览</button>
            <button onClick={printNow}><Printer size={16} />打印</button>
            <button onClick={openPageSetup}><Settings2 size={16} />页面设置…</button>
            <div className="file-menu-sep" />
            <button onClick={closeWindow}>退出</button>
          </div>
        ) : null}

        {!ribbonCollapsed ? (
          <div className="ribbon-panel" ref={ribbonRef}>
            {tab === 'home' ? (
            <>
              <Group label="剪贴板" {...groupProps('剪贴板')}>
                <label className="ribbon-select-label" title="选择粘贴到渲染正文时使用的模式">
                  <span>粘贴模式</span>
                  <select
                    className="ribbon-select"
                    value={pasteMode}
                    onChange={(event) => setPasteMode(event.target.value as PasteMode)}
                    aria-label="粘贴模式"
                  >
                    {PASTE_MODES.map((mode) => (
                      <option key={mode.value} value={mode.value} title={mode.hint}>
                        {mode.label}
                      </option>
                    ))}
                  </select>
                </label>
              </Group>
              <Group label="编辑" {...groupProps('编辑')}>
                <ToolButton icon={Undo2} label="撤销" onClick={() => withView((view) => void cmd.run(view, undo))} />
                <ToolButton icon={Redo2} label="重做" onClick={() => withView((view) => void cmd.run(view, redo))} />
              </Group>
              <Group label="查找" {...groupProps('查找')}>
                <ToolButton icon={Search} label="查找" onClick={() => { setFindOpen(true); setFindReplaceOpen(false); }} />
                <ToolButton icon={Replace} label="替换" onClick={() => { setFindOpen(true); setFindReplaceOpen(true); }} />
              </Group>
              <Group label="字体" {...groupProps('字体')}>
                <ToolButton icon={Bold} label="加粗" active={markActive('strong')} onClick={() => withView(cmd.toggleStrong)} />
                <ToolButton icon={Italic} label="斜体" active={markActive('em')} onClick={() => withView(cmd.toggleEm)} />
                <ToolButton icon={Strikethrough} label="删除线" active={markActive('strike')} onClick={() => withView(cmd.toggleStrike)} />
                <ToolButton icon={Code2} label="行内代码" active={markActive('code')} onClick={() => withView(cmd.toggleCode)} />
                <ToolButton icon={Superscript} label="上标" active={markActive('superscript')} onClick={() => withView(cmd.toggleSuperscript)} />
                <ToolButton icon={Subscript} label="下标" active={markActive('subscript')} onClick={() => withView(cmd.toggleSubscript)} />
              </Group>
              <Group label="段落" className="paragraph-group" {...groupProps('段落')}>
                <ToolButton icon={List} label="项目符号" onClick={() => withView(cmd.toggleBulletList)} />
                <ToolButton icon={ListOrdered} label="编号" onClick={() => withView(cmd.toggleOrderedList)} />
                <ToolButton icon={IndentDecrease} label="减少缩进" onClick={() => withView(cmd.outdentList)} />
                <ToolButton icon={IndentIncrease} label="增加缩进" onClick={() => withView(cmd.indentList)} />
                <ToolButton icon={AlignLeft} label="左对齐" active={alignment === 'left'} onClick={() => applyAlign('left')} />
                <ToolButton icon={AlignCenter} label="居中" active={alignment === 'center'} onClick={() => applyAlign('center')} />
                <ToolButton icon={AlignRight} label="右对齐" active={alignment === 'right'} onClick={() => applyAlign('right')} />
                <ToolButton icon={AlignJustify} label="两端对齐" active={alignment === 'justify'} onClick={() => applyAlign('justify')} />
                <ToolButton icon={Quote} label="引用" onClick={() => withView(cmd.toggleQuote)} />
              </Group>
              <Group label="样式" {...groupProps('样式')}>
                <div className="style-gallery">
                  {STYLE_OPTIONS.map((option) => (
                    <button
                      key={option.level}
                      type="button"
                      className={`style-card style-level-${option.level} ${option.level >= 1 ? 'heading-style' : ''} ${heading === option.level ? 'active' : ''}`}
                      title={option.label}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() =>
                        withView((view) => {
                          if (option.level === 0) cmd.setParagraph(view);
                          else cmd.setHeading(view, option.level);
                        })
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </Group>
            </>
          ) : tab === 'insert' ? (
            <>
              <Group label="插入" {...groupProps('插入')}>
                <ToolButton icon={Link2} label="链接" onClick={() => setDialog({ type: 'link' })} />
                <ToolButton icon={ImageIcon} label="图片" onClick={() => setDialog({ type: 'image' })} />
                <ToolButton icon={Table2} label="表格" onClick={() => withView((view) => cmd.insertTable(view, 3, 3))} />
                <ToolButton icon={Workflow} label="Mermaid" onClick={() => setDialog({ type: 'mermaid' })} />
                <ToolButton icon={Sigma} label="公式" onClick={() => setDialog({ type: 'math' })} />
                <ToolButton icon={SquareCode} label="代码块" onClick={() => withView(cmd.setCodeBlock)} />
                <ToolButton icon={Minus} label="分割线" onClick={() => withView(cmd.insertRule)} />
              </Group>
              <div className="ribbon-hint">Mermaid 支持流程 / 时序 / 甘特等图；公式支持行内 $…$ 与公式块 $$…$$，也可从“插入”入口完成。</div>
            </>
          ) : tab === 'view' ? (
            <>
              <Group label="模式" {...groupProps('模式')}>
                <ToolButton icon={FileText} label="渲染" active={viewMode === 'render'} onClick={() => switchView('render')} />
                <ToolButton icon={FileCode2} label="源码" active={viewMode === 'source'} onClick={() => switchView('source')} />
                <ToolButton icon={Columns2} label="对照" active={viewMode === 'compare'} onClick={() => switchView('compare')} />
                <ToolButton icon={Eye} label="阅读" active={viewMode === 'reading'} onClick={() => switchView('reading')} />
              </Group>
              <Group label="页面" {...groupProps('页面')}>
                <ToolButton
                  icon={Rows2}
                  label="分页"
                  title="显示页面边界与页码；打印按页面设置真实分页"
                  active={pagination}
                  onClick={() => setPagination((value) => !value)}
                />
                <ToolButton icon={Settings2} label="页面设置" onClick={openPageSetup} />
              </Group>
              <Group label="分屏" {...groupProps('分屏')}>
                <ToolButton
                  icon={Columns2}
                  label="垂直"
                  title="垂直分屏：左右排列，水平滚动同步"
                  active={splitAxis === 'vertical'}
                  disabled={viewMode !== 'compare'}
                  onClick={() => setSplitAxis('vertical')}
                />
                <ToolButton
                  icon={Rows2}
                  label="水平"
                  title="水平分屏：上下排列，垂直滚动同步"
                  active={splitAxis === 'horizontal'}
                  disabled={viewMode !== 'compare'}
                  onClick={() => setSplitAxis('horizontal')}
                />
                <ToolButton
                  icon={RefreshCw}
                  label="同步"
                  title="开启 / 关闭滚动同步"
                  active={syncScroll}
                  disabled={viewMode !== 'compare'}
                  onClick={() => setSyncScroll((value) => !value)}
                />
              </Group>
              <Group label="显示" {...groupProps('显示')}>
                <ToolButton icon={Sun} label="浅色" active={themeMode === 'light'} onClick={() => setThemeMode('light')} />
                <ToolButton icon={Moon} label="深色" active={themeMode === 'dark'} onClick={() => setThemeMode('dark')} />
                <ToolButton icon={Monitor} label="跟随系统" active={themeMode === 'system'} onClick={() => setThemeMode('system')} />
                <ToolButton icon={Leaf} label="护眼" active={themeMode === 'eye'} onClick={() => setThemeMode('eye')} />
              </Group>
              <Group label="输出" {...groupProps('输出')}>
                <ToolButton icon={Download} label="导出" onClick={() => setDialog({ type: 'export' })} />
                <ToolButton icon={Printer} label="打印预览" onClick={openPrintPreview} />
                <ToolButton icon={Printer} label="打印" onClick={printNow} />
              </Group>
              <Group label="缩放" {...groupProps('缩放')}>
                <ToolButton icon={ZoomOut} label="缩小" onClick={() => changeZoom(-10)} />
                <div className="zoom-value">
                  {viewMode === 'compare' ? `${compareZoomSide === 'source' ? '源码' : '渲染'} ` : ''}
                  {zoom}%
                </div>
                <ToolButton icon={ZoomIn} label="放大" onClick={() => changeZoom(10)} />
              </Group>
              <div className="ribbon-hint">渲染 / 源码 / 对照 / 阅读均支持缩放；对照模式将鼠标移到某一栏后，可用 Ctrl+滚轮单独缩放该栏。</div>
            </>
          ) : (
            <>
              <Group label="帮助" {...groupProps('帮助')}>
                <ToolButton
                  icon={BookOpen}
                  label="快捷键"
                  onClick={() =>
                    window.alert('快捷键：Ctrl/Cmd+S 保存，Ctrl/Cmd+O 打开，Ctrl/Cmd+F 查找，Ctrl/Cmd+H 替换，Ctrl+B 加粗，Ctrl+I 斜体，Ctrl+Z 撤销，Ctrl+Y 重做；视图内可用 Ctrl+滚轮缩放。')
                  }
                />
                <ToolButton icon={Info} label="关于小文" onClick={openAbout} />
              </Group>
              <Group label="版本" {...groupProps('版本')}>
                <div className="about-inline">
                  <img src={appIcon} alt="" />
                  <div>
                    <strong>小文 Doc Lite</strong>
                    <span>v{appVersion} · P3 页卡与查找版</span>
                  </div>
                </div>
              </Group>
              <div className="ribbon-hint">Markdown 优先、Word 式操作；支持 Mermaid、公式、上下标与多格式导出。作者信息见“关于小文”。</div>
            </>
          )}
          </div>
        ) : null}
      </div>

      {ribbonMenu ? (
        <div
          className="ribbon-menu"
          role="menu"
          aria-label="功能区显示选项"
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
            显示功能区
          </button>
          <button
            className="ribbon-menu-item"
            role="menuitemcheckbox"
            aria-checked={ribbonView.showLabels}
            onClick={() => patchRibbonView({ showLabels: !ribbonView.showLabels })}
          >
            <span className="ribbon-menu-check">{ribbonView.showLabels ? '✓' : ''}</span>
            显示功能区按钮名
          </button>
          <button
            className="ribbon-menu-item"
            role="menuitemcheckbox"
            aria-checked={ribbonView.center}
            onClick={() => patchRibbonView({ center: !ribbonView.center })}
          >
            <span className="ribbon-menu-check">{ribbonView.center ? '✓' : ''}</span>
            功能区按钮居中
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
            功能区自动折叠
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
            锁定显示（不自动折叠）
          </button>
          <div className="ribbon-menu-sep" />
          <div className="ribbon-menu-heading">布局方案</div>
          <div className="ribbon-menu-chips">
            {([
              ['standard', '标准'],
              ['compact', '紧凑'],
              ['two-row', '两行']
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
          <div className="ribbon-menu-heading">分组顺序</div>
          <div className="ribbon-menu-chips">
            {([
              ['default', '默认'],
              ['edit-first', '编辑优先'],
              ['style-first', '样式优先']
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
          <div className="ribbon-menu-note">右键功能区可再次打开；设置会自动保存。</div>
        </div>
      ) : null}

      {inTable && viewMode === 'render' ? (
        <div className="table-bar">
          <span className="table-bar-title">表格工具</span>
          <button onClick={() => withView(cmd.addRow)}>插入行</button>
          <button onClick={() => withView(cmd.addColumn)}>插入列</button>
          <button onClick={() => withView(cmd.removeRow)}>删除行</button>
          <button onClick={() => withView(cmd.removeColumn)}>删除列</button>
          <span className="group-sep" />
          <button onClick={() => withView((view) => cmd.setTableColumnAlign(view, 'left'))}>列左对齐</button>
          <button onClick={() => withView((view) => cmd.setTableColumnAlign(view, 'center'))}>列居中</button>
          <button onClick={() => withView((view) => cmd.setTableColumnAlign(view, 'right'))}>列右对齐</button>
          <span className="group-sep" />
          <button className="danger" onClick={() => withView(cmd.removeTable)}>删除表格</button>
        </div>
      ) : null}

      <main
        ref={workspaceRef}
        className={`workspace view-${viewMode} split-${splitAxis}`}
        data-theme={effectiveTheme === 'eye' ? 'eye' : undefined}
        onClick={() => fileMenu && setFileMenu(false)}
      >
        {viewMode === 'compare' ? (
          <div className={`compare-layout ${splitAxis}`}>
            <section
              className="source-pane compare-source"
              onPointerEnter={() => setCompareZoomSide('source')}
            >
              <div className="pane-head">
                <span className="pane-title"><FileCode2 size={14} /> Markdown 源码</span>
                <div className="pane-head-tools">
                  <SourceFontPicker value={sourceFont} onChange={setSourceFont} />
                  <span className="pane-meta">
                    {sourceText.split('\n').length} 行 · {sourceText.length} 字符
                    {pagination ? ` · ${pageSetupLabel(pageSetup)} · 约 ${sourcePageStats(sourceText, 13 * zooms.compareSource / 100, pageInfo.contentHeightPx).pages} 页` : ''}
                  </span>
                  <span className="pane-zoom">
                    <button onClick={() => changeZoom(-10, 'compareSource')}>−</button>
                    {zooms.compareSource}%
                    <button onClick={() => changeZoom(10, 'compareSource')}>＋</button>
                  </span>
                </div>
              </div>
              <SourceEditor
                textareaRef={sourceRef}
                value={sourceText}
                onChange={handleSourceChange}
                onScroll={() => syncPanes('source')}
                fontKey={sourceFont}
                fontSize={13 * zooms.compareSource / 100}
                paged={pagination}
                pageHeight={pageInfo.contentHeightPx}
                ariaLabel="Markdown 源码"
              />
            </section>
            <div className="compare-divider" />
            <section
              className="compare-render"
              ref={compareScrollRef}
              onPointerEnter={() => setCompareZoomSide('render')}
              onScroll={() => syncPanes('render')}
            >
              <div className="pane-head pane-head-sticky">
                <span className="pane-title"><FileText size={14} /> 渲染结果</span>
                <div className="pane-head-tools">
                  <span className="pane-meta">{splitAxis === 'vertical' ? '左右分屏 · 水平滚动同步' : '上下分屏 · 垂直滚动同步'}</span>
                  <span className="pane-zoom">
                    <button onClick={() => changeZoom(-10, 'compareRender')}>−</button>
                    {zooms.compareRender}%
                    <button onClick={() => changeZoom(10, 'compareRender')}>＋</button>
                  </span>
                </div>
              </div>
              <div className="compare-paper-wrap">
                {pagination ? (
                  <PagedDocument
                    html={previewHtml}
                    setup={pageSetup}
                    variant="compare"
                    zoom={zooms.compareRender / 100}
                    gapHidden={pageGapHidden}
                    onToggleGap={() => setPageGapHidden((value) => !value)}
                    className="compare-paged"
                  />
                ) : (
                  <div
                    className="paper compare-paper"
                    style={{ zoom: zooms.compareRender / 100 } as React.CSSProperties}
                  >
                    <div className="ProseMirror preview-doc" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : viewMode === 'source' ? (
          <section className="source-pane full-source">
            <div className="pane-head">
              <span className="pane-title"><FileCode2 size={14} /> Markdown 源码</span>
              <div className="pane-head-tools">
                <SourceFontPicker value={sourceFont} onChange={setSourceFont} />
                <span className="pane-meta">
                  {sourceText.split('\n').length} 行 · {sourceText.length} 字符 · 直接编辑将同步渲染
                  {pagination ? ` · ${pageSetupLabel(pageSetup)} · 约 ${sourcePageStats(sourceText, 13 * zooms.source / 100, pageInfo.contentHeightPx).pages} 页` : ''}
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
              ariaLabel="Markdown 源码"
            />
          </section>
        ) : viewMode === 'reading' ? (
          pagination ? (
            <PagedDocument
              html={previewHtml}
              setup={pageSetup}
              variant="reading"
              zoom={zooms.reading / 100}
              gapHidden={pageGapHidden}
              onToggleGap={() => setPageGapHidden((value) => !value)}
              className="reading-paged"
            />
          ) : (
            <div
              className="paper preview-paper"
              style={{ zoom: zooms.reading / 100 } as React.CSSProperties}
            >
              <div className="ProseMirror preview-doc reading-doc" dangerouslySetInnerHTML={{ __html: previewHtml }} />
            </div>
          )
        ) : null}
        <div
          ref={renderPaperRef}
          className={`paper editor-paper ${viewMode === 'render' ? '' : 'hidden-paper'} ${pagination ? 'paged render-paged-paper' : ''}`}
          style={{
            zoom: zooms.render / 100,
            ...(pagination ? pagePaperStyle(pageSetup) : {})
          } as React.CSSProperties}
        >
          <RenderPages
            paperRef={renderPaperRef}
            hostRef={hostRef}
            setup={pageSetup}
            enabled={pagination && viewMode === 'render'}
            gapHidden={pageGapHidden}
            onToggleGap={() => setPageGapHidden((value) => !value)}
            zoom={zooms.render / 100}
            revision={tick}
          />
          <div ref={hostRef} className="editor-host" />
        </div>
      </main>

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
      />

      <footer className="statusbar">
        <span className={`status-msg ${dirty ? 'dirty' : ''}`}>{dirty ? '未保存' : '就绪'}</span>
        <span>{viewMode === 'reading' ? '只读阅读' : viewMode === 'source' || viewMode === 'compare' ? '源码编辑' : '编辑中'}</span>
        <span>字数 {stats.words}</span>
        <span>字符 {stats.chars}</span>
        <span>{encodingLabel(file?.encoding || 'utf-8')}</span>
        <span>{file?.eol || 'LF'}</span>
        <span className="status-spacer" />
        <span className={`page-status ${pagination ? 'active' : ''}`} title={`页边距：上 ${pageSetup.marginTop} / 右 ${pageSetup.marginRight} / 下 ${pageSetup.marginBottom} / 左 ${pageSetup.marginLeft} mm`}>
          {pageSetupLabel(pageSetup)} · {pagination ? '分页' : '连续'}
        </span>
        <span>{viewMode === 'compare' ? `${VIEW_LABELS[viewMode]} · ${splitAxis === 'vertical' ? '垂直' : '水平'}分屏` : VIEW_LABELS[viewMode]}</span>
        <span className="zoom-status">
          {viewMode === 'compare'
            ? `源码 ${zooms.compareSource}% · 渲染 ${zooms.compareRender}%`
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
                ? '插入链接'
                : dialog.type === 'image'
                  ? '插入图片'
                  : dialog.type === 'mermaid'
                    ? '插入 Mermaid 图'
                    : dialog.type === 'math'
                      ? '插入公式'
                      : '导出文档'
            }
            onClick={(event) => event.stopPropagation()}
          >
            <h3>
              {dialog.type === 'link'
                ? '插入链接'
                : dialog.type === 'image'
                  ? '插入图片'
                  : dialog.type === 'mermaid'
                    ? '插入 Mermaid 图'
                    : dialog.type === 'math'
                      ? '插入公式'
                      : '导出文档'}
            </h3>

            {dialog.type === 'link' ? (
              <label>
                链接地址
                <input value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} autoFocus />
              </label>
            ) : null}

            {dialog.type === 'image' ? (
              <>
                <label>
                  图片地址
                  <input value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} autoFocus placeholder="https://… 或本地相对路径" />
                </label>
                <label>
                  替代文字
                  <input value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} />
                </label>
              </>
            ) : null}

            {dialog.type === 'mermaid' ? (
              <>
                <label>
                  Mermaid 源码
                  <textarea
                    className="dialog-code"
                    value={mermaidCode}
                    onChange={(event) => setMermaidCode(event.target.value)}
                    spellCheck={false}
                    autoFocus
                  />
                </label>
                <p className="dialog-hint">支持流程图、时序图、甘特图等 Mermaid 语法；插入后可在渲染模式直接看到图形。</p>
              </>
            ) : null}

            {dialog.type === 'math' ? (
              <>
                <label>
                  LaTeX 公式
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
                  作为独立公式块（否则插入行内公式）
                </label>
                <p className="dialog-hint">{'示例：E = mc^2、\\frac{a}{b}、\\sum_{i=1}^{n} i。'}</p>
              </>
            ) : null}

            {dialog.type === 'export' ? (
              <div className="export-list">
                <button onClick={() => void exportDocument('docx')}>
                  <strong>Word 文档（.docx）</strong>
                  <span>保留标题、列表、表格与基础样式</span>
                </button>
                <button onClick={() => void exportDocument('doc')}>
                  <strong>Word 97-2003（.doc）</strong>
                  <span>RTF 兼容格式，Word / WPS 可直接打开</span>
                </button>
                <button onClick={() => void exportDocument('wps')}>
                  <strong>WPS 文档（.wps）</strong>
                  <span>RTF 兼容格式，WPS Writer 可直接打开</span>
                </button>
                <button onClick={() => void exportDocument('pdf')}>
                  <strong>PDF（.pdf）</strong>
                  <span>A4 版式，保留当前排版与图形</span>
                </button>
                <button onClick={() => void exportDocument('txt')}>
                  <strong>纯文本（.txt）</strong>
                  <span>去掉 Markdown 标记后的正文</span>
                </button>
              </div>
            ) : null}

            <div className="modal-actions">
              <button onClick={() => setDialog(null)}>取消</button>
              {dialog.type !== 'export' ? (
                <button className="primary" onClick={insertFromDialog}>
                  插入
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
            aria-label="页面设置"
            onClick={(event) => event.stopPropagation()}
          >
            <h3>页面设置</h3>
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
                <strong>{pageSetupLabel(pageDraft)}</strong>
                <span>版心 {Math.round(pageMetrics(pageDraft).contentWidthPx)} × {Math.round(pageMetrics(pageDraft).contentHeightPx)} px（96 dpi）</span>
                <span>分页与打印按这套页面设置计算。</span>
              </div>
            </div>

            <div className="page-setup-section">
              <span className="page-setup-label">纸张</span>
              <div className="segmented-control" role="group" aria-label="纸张尺寸">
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
              <span className="page-setup-label">方向</span>
              <div className="segmented-control" role="group" aria-label="页面方向">
                <button
                  type="button"
                  className={!pageDraft.landscape ? 'active' : ''}
                  onClick={() => setPageDraft((current) => ({ ...current, landscape: false }))}
                >
                  纵向
                </button>
                <button
                  type="button"
                  className={pageDraft.landscape ? 'active' : ''}
                  onClick={() => setPageDraft((current) => ({ ...current, landscape: true }))}
                >
                  横向
                </button>
              </div>
            </div>

            <div className="page-setup-section">
              <span className="page-setup-label">页边距（mm）</span>
              <div className="margin-grid">
                {([
                  ['marginTop', '上'],
                  ['marginBottom', '下'],
                  ['marginLeft', '左'],
                  ['marginRight', '右']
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

            <p className="dialog-hint">页面设置默认作为本机个人偏好保存，不写入 Markdown 文件；不同文档共用同一套页面设置。</p>
            <div className="modal-actions">
              <button onClick={() => setPageSetupOpen(false)}>取消</button>
              <button onClick={() => setPageDraft({ ...DEFAULT_PAGE_SETUP })}>恢复默认</button>
              <button className="primary" onClick={applyPageSetup}>应用</button>
            </div>
          </div>
        </div>
      ) : null}

      {aboutOpen ? (
        <div className="modal-mask" onClick={() => setAboutOpen(false)}>
          <div className="modal about-modal" role="dialog" aria-modal="true" aria-label="关于小文 Doc Lite" onClick={(event) => event.stopPropagation()}>
            <div className="about-head">
              <img src={appIcon} alt="小文 Doc Lite" />
              <div>
                <h2>小文 Doc Lite</h2>
                <p>轻量、专注、Word 风格的 Markdown 桌面编辑器</p>
              </div>
            </div>
            <dl className="about-list">
              <dt>版本</dt><dd>{appVersion}</dd>
              <dt>作者</dt><dd>王冠</dd>
              <dt>说明</dt><dd>以 Markdown 为原文，提供接近 Word 的浏览、排版、绘图与打印体验。</dd>
            </dl>
            <div className="about-foot">© 2026 王冠 · 保留作者署名权</div>
            <div className="modal-actions">
              <button className="primary" onClick={() => setAboutOpen(false)}>知道了</button>
            </div>
          </div>
        </div>
      ) : null}

      {printOpen ? (
        <div className="print-overlay" ref={printRef} role="dialog" aria-modal="true" aria-label="打印预览">
          <div className="print-toolbar">
            <span className="print-toolbar-title"><Printer size={15} /> 打印预览 / PDF 导出 <em>{file?.name || (untitled ? '未命名.md' : '示例.md')}</em></span>
            <span className="print-page-meta">{pageSetupLabel(pageSetup)} · 边距 {pageSetup.marginTop}/{pageSetup.marginRight}/{pageSetup.marginBottom}/{pageSetup.marginLeft} mm</span>
            <div className="print-toolbar-actions">
              <button onClick={() => setPrintOpen(false)}>关闭</button>
              <button className="primary" onClick={() => void doPrint()}><Printer size={14} /> 打印</button>
            </div>
          </div>
          <div className="print-scroll">
            <PagedDocument
              html={previewHtml}
              setup={pageSetup}
              variant="print"
              className="print-paged"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
