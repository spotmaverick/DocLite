export type Language = 'zh' | 'en';
export type LanguagePreference = 'system' | Language;

export const LANGUAGE_KEY = 'doclite.language';

/** Locales that should start in Simplified Chinese. */
const GREATER_CHINA_REGIONS = new Set(['cn', 'hk', 'mo', 'tw']);

export function isGreaterChinaLocale(locale?: string | null): boolean {
  const value = (locale || '').replace(/_/g, '-').trim().toLowerCase();
  if (!value) return false;
  const [language, region] = value.split('-');
  if (language === 'zh') return true;
  return Boolean(region && GREATER_CHINA_REGIONS.has(region));
}

export function detectLanguage(locale?: string | null): Language {
  return isGreaterChinaLocale(locale) ? 'zh' : 'en';
}

/** First system locale available in a plain browser / renderer context. */
export function browserLocale(): string {
  try {
    return navigator.languages?.[0] || navigator.language || '';
  } catch {
    return '';
  }
}

export function readLanguagePreference(): LanguagePreference {
  try {
    const stored = localStorage.getItem(LANGUAGE_KEY);
    if (stored === 'zh' || stored === 'en') return stored;
  } catch {
    // Ignore unavailable local storage.
  }
  return 'system';
}

export function resolveLanguage(preference: LanguagePreference, locale?: string | null): Language {
  if (preference === 'zh' || preference === 'en') return preference;
  return detectLanguage(locale || browserLocale());
}

/**
 * UI strings are kept in Chinese at the call site so the two languages stay
 * next to the component that uses them. The English dictionary is intentionally
 * flat: a missing key falls back to Chinese instead of rendering a key name.
 */
const EN: Record<string, string> = {
  // Window chrome and tabs
  打开: 'Open',
  保存: 'Save',
  另存为: 'Save as',
  撤销: 'Undo',
  重做: 'Redo',
  未命名: 'Untitled',
  示例: 'Sample',
  有未保存的更改: 'Unsaved changes',
  切换外观: 'Switch appearance',
  切换外观浅色深色护眼跟随系统: 'Switch appearance: Light → Dark → Eye care → System',
  最小化: 'Minimize',
  最大化还原: 'Maximize / Restore',
  关闭: 'Close',
  关闭窗口: 'Close window',
  文件: 'File',
  开始: 'Home',
  插入: 'Insert',
  视图: 'View',
  帮助: 'Help',
  展开功能区: 'Expand ribbon',
  隐藏功能区: 'Hide ribbon',

  // File menu
  新建: 'New',
  打开省略号: 'Open…',
  另存为省略号: 'Save As…',
  导出为省略号: 'Export as…',
  打印预览: 'Print preview',
  打印: 'Print',
  页面设置省略号: 'Page setup…',
  退出: 'Exit',

  // Ribbon groups and commands
  剪贴板: 'Clipboard',
  编辑: 'Edit',
  查找: 'Find',
  字体: 'Font',
  段落: 'Paragraph',
  样式: 'Styles',
  模式: 'Mode',
  页面: 'Page',
  分屏: 'Split',
  显示: 'Appearance',
  输出: 'Output',
  缩放: 'Zoom',
  版本: 'Version',
  粘贴模式: 'Paste mode',
  保留格式: 'Keep formatting',
  纯文本: 'Plain text',
  图片: 'Image',
  替换: 'Replace',
  加粗: 'Bold',
  斜体: 'Italic',
  删除线: 'Strikethrough',
  行内代码: 'Inline code',
  上标: 'Superscript',
  下标: 'Subscript',
  项目符号: 'Bullets',
  编号: 'Numbering',
  减少缩进: 'Decrease indent',
  增加缩进: 'Increase indent',
  左对齐: 'Align left',
  居中: 'Center',
  右对齐: 'Align right',
  两端对齐: 'Justify',
  引用: 'Quote',
  正文: 'Normal',
  标题1: 'Heading 1',
  标题2: 'Heading 2',
  标题3: 'Heading 3',
  标题4: 'Heading 4',
  标题5: 'Heading 5',
  标题6: 'Heading 6',
  链接: 'Link',
  表格: 'Table',
  公式: 'Formula',
  代码块: 'Code block',
  分割线: 'Divider',
  渲染: 'Render',
  源码: 'Source',
  对照: 'Compare',
  阅读: 'Reading',
  分页: 'Pagination',
  页面设置: 'Page setup',
  垂直: 'Vertical',
  水平: 'Horizontal',
  同步: 'Sync',
  浅色: 'Light',
  深色: 'Dark',
  跟随系统: 'System',
  护眼: 'Eye care',
  导出: 'Export',
  缩小: 'Zoom out',
  放大: 'Zoom in',
  快捷键: 'Shortcuts',
  关于小文: 'About Doc Lite',

  // Ribbon hints
  Mermaid支持流程时序甘特等图公式支持行内与公式块:
    'Mermaid supports flow, sequence and Gantt diagrams; formulas work inline as $…$ or as blocks $$…$$. You can also insert them from the Insert tab.',
  渲染源码对照阅读均支持缩放对照模式将鼠标移到某一栏后可用Ctrl滚轮单独缩放该栏:
    'Render, Source, Compare and Reading all support zoom. In Compare mode, move the pointer over a pane and use Ctrl + wheel to zoom that pane independently.',
  Markdown优先Word式操作支持Mermaid公式上下标与多格式导出作者信息见关于小文:
    'Markdown-first editing with Word-style commands. Mermaid, formulas, super/subscripts and multiple export formats are supported. See About Doc Lite for author information.',

  // Ribbon context menu
  功能区显示选项: 'Ribbon display options',
  显示功能区: 'Show ribbon',
  显示功能区按钮名: 'Show command labels',
  显示功能分组名: 'Show group labels',
  功能区按钮居中: 'Center ribbon commands',
  功能区自动折叠: 'Auto-hide ribbon',
  锁定显示不自动折叠: 'Keep ribbon visible (no auto-hide)',
  布局方案: 'Layout',
  标准: 'Standard',
  紧凑: 'Compact',
  两行: 'Two-row',
  分组顺序: 'Group order',
  默认: 'Default',
  编辑优先: 'Edit first',
  样式优先: 'Styles first',
  右键功能区可再次打开设置会自动保存: 'Right-click the ribbon to reopen this menu. Settings are saved automatically.',

  // Table bar
  表格工具: 'Table tools',
  插入行: 'Insert row',
  插入列: 'Insert column',
  删除行: 'Delete row',
  删除列: 'Delete column',
  列左对齐: 'Align column left',
  列居中: 'Center column',
  列右对齐: 'Align column right',
  删除表格: 'Delete table',

  // Compare / panes / status
  Markdown源码: 'Markdown source',
  行: 'lines',
  字符: 'characters',
  约: 'about',
  页: 'pages',
  渲染结果: 'Rendered result',
  左右分屏水平滚动同步: 'Side by side · horizontal scroll sync',
  上下分屏垂直滚动同步: 'Stacked · vertical scroll sync',
  未保存: 'Unsaved',
  就绪: 'Ready',
  只读阅读: 'Read-only',
  只读分页预览: 'Read-only paginated preview',
  左侧分页预览: 'Left paginated preview',
  分页预览: 'Paginated preview',
  '列表、表格、代码块可跨页拆分': 'Lists, tables and code blocks can split across pages',
  '在右侧编辑，左侧实时分页': 'Edit on the right; the left paginates live',
  '分屏 · 左侧分页预览': 'Split · left paginated preview',
  源码编辑: 'Source editing',
  编辑中: 'Editing',
  字数: 'Words',
  字符数: 'Characters',
  边距: 'Margins',
  分页状态: 'Paginated',
  连续: 'Continuous',
  页边距: 'Margins',
  源码渲染: 'Source / Render',
  正在计算分页: 'Calculating pages…',
  第页: 'Page',
  双击展开页间空白: 'Double-click to show page gap',
  双击隐藏页间空白: 'Double-click to hide page gap',

  // Search bar
  查找与替换: 'Find and replace',
  查找内容: 'Find text',
  上一个: 'Previous',
  下一个: 'Next',
  区分大小写: 'Match case',
  全字匹配: 'Whole word',
  全词: 'Whole word',
  切换查找的栏: 'Switch search pane',
  对照渲染: 'Compare preview',
  关闭查找: 'Close find',
  替换为: 'Replace with',
  替换内容: 'Replacement text',
  当前预览只读不能替换: 'This preview is read-only; replacement is unavailable',
  全部替换: 'Replace all',
  预览只读: 'Preview is read-only',
  源码字体: 'Source font',
  选择Markdown源码字体: 'Choose the Markdown source font',

  // Dialogs
  插入链接: 'Insert link',
  插入图片: 'Insert image',
  插入Mermaid图: 'Insert Mermaid diagram',
  插入公式: 'Insert formula',
  导出文档: 'Export document',
  链接地址: 'Link address',
  图片地址: 'Image address',
  替代文字: 'Alt text',
  Mermaid源码: 'Mermaid source',
  支持流程图时序图甘特图等Mermaid语法插入后可在渲染模式直接看到图形:
    'Supports flowcharts, sequence diagrams, Gantt charts and more. After inserting, the diagram appears directly in Render mode.',
  LaTeX公式: 'LaTeX formula',
  作为独立公式块否则插入行内公式: 'Insert as a display formula block (otherwise inline)',
  示例E_mc_frac_sum: 'Example: E = mc^2, \\frac{a}{b}, \\sum_{i=1}^{n} i.',
  Word文档docx: 'Word document (.docx)',
  保留标题列表表格与基础样式: 'Keeps headings, lists, tables and basic styling',
  Word97_2003doc: 'Word 97-2003 (.doc)',
  RTF兼容格式WordWPS可直接打开: 'RTF-compatible format; opens directly in Word / WPS',
  WPS文档wps: 'WPS document (.wps)',
  RTF兼容格式WPSWriter可直接打开: 'RTF-compatible format; opens directly in WPS Writer',
  PDFpdf: 'PDF (.pdf)',
  A4版式保留当前排版与图形: 'A4 layout; keeps the current layout and graphics',
  纯文本txt: 'Plain text (.txt)',
  去掉Markdown标记后的正文: 'Body text with Markdown markup removed',
  取消: 'Cancel',

  // Page setup
  页面设置标题: 'Page setup',
  版心: 'Text area',
  分页与打印按这套页面设置计算: 'Pagination and printing use these page settings.',
  纸张: 'Paper',
  纸张尺寸: 'Paper size',
  方向: 'Orientation',
  页面方向: 'Page orientation',
  纵向: 'Portrait',
  横向: 'Landscape',
  页边距mm: 'Margins (mm)',
  上: 'Top',
  下: 'Bottom',
  左: 'Left',
  右: 'Right',
  页面设置默认作为本机个人偏好保存不写入Markdown文件不同文档共用同一套页面设置:
    'Page settings are saved as a local preference and are not written into the Markdown file. All documents share the same page setup.',
  恢复默认: 'Restore defaults',
  应用: 'Apply',

  // About
  关于小文DocLite: 'About Doc Lite',
  轻量专注Word风格的Markdown桌面编辑器: 'A lightweight, focused, Word-style Markdown desktop editor',
  作者: 'Author',
  王冠: 'Wang Guan',
  说明: 'Description',
  以Markdown为原文提供接近Word的浏览排版绘图与打印体验:
    'Markdown stays the source, with a browsing, layout, diagramming and printing experience close to Word.',
  保留作者署名权: 'Author attribution reserved',
  知道了: 'Got it',

  // Print
  打印预览PDF导出: 'Print preview / PDF export',
  打印预览标题: 'Print preview',

  // Language menu
  语言: 'Language',
  中文: '中文',
  English: 'English',
  切换到英文界面: 'Switch to English',
  切换到中文界面: 'Switch to Chinese',

  // Syntax editor
  公式编辑: 'Formula editor',
  Mermaid编辑: 'Mermaid editor',
  实时预览: 'Live preview',
  修改会实时更新正文中的图形: 'Changes update the diagram in the document in real time.',
  输入会实时更新正文语法错误时节点处会显示红框提示:
    'Changes update the document in real time. If the syntax is invalid, a red error box appears at the node.',
  语法错误: 'Syntax error',
  已完成: 'Done',
  源码可编辑: 'Source is also editable',

  // Misc
  打开失败: 'Open failed',
  请在Electron窗口中运行以打开本地文件: 'Run the Electron window to open local files.',
  链接地址无效请使用httphttps或mailto开头的地址:
    'The link address is invalid. Use an http://, https:// or mailto: address.',
  图片地址无效请使用http地址dataimage或本地相对路径:
    'The image address is invalid. Use an http(s) address, data:image or a local relative path.',
  请输入Mermaid源码: 'Enter Mermaid source.',
  请输入LaTeX公式: 'Enter a LaTeX formula.',
  当前文档有未保存的更改继续操作将丢失这些更改确定继续吗:
    'The current document has unsaved changes. Continuing will discard them. Continue?',
  快捷键说明:
    'Shortcuts: Ctrl/Cmd+S save, Ctrl/Cmd+O open, Ctrl/Cmd+F find, Ctrl/Cmd+H replace, Ctrl+B bold, Ctrl+I italic, Ctrl+Z undo, Ctrl+Y redo; Ctrl + wheel zooms inside a view.',
  页卡与查找版: 'P3 page cards & find',
  体验改造版: 'Experience update',
  多文件版: 'Multi-file edition',
  跟随系统语言: 'Follow system',
  简体中文: '简体中文',

  // Tabs and split panes
  打开的文档: 'Open documents',
  '新建 Markdown 文件': 'New Markdown file',
  新建文件: 'New file',
  更多新建选项: 'More new-file options',
  文档操作: 'Document actions',
  '新建 Markdown': 'New Markdown',
  打开文件: 'Open file',
  关闭当前页签: 'Close current tab',
  个文档: 'documents',
  '分屏 · 独立滚动': 'Split · independent scrolling',
  '左侧 · 当前文档': 'Left · current document',
  '右侧只读镜像 · 独立滚动': 'Read-only mirror on the right · independent scrolling',
  '右侧只读镜像': 'Read-only mirror on the right',
  直接编辑将同步渲染: 'Edits sync to the rendered document',
  对照文档: 'Compare document',
  选择对照文档: 'Choose compare document',
  选择要固定到右侧的文档: 'Choose a document to pin on the right',
  跟随当前文档: 'Follow current document',
  滚动同步: 'Scroll sync',
  滚动同步已关闭: 'Scroll sync off',
  只读镜像: 'Read-only mirror',
  '同一文件 · 独立滚动': 'Same file · independent scrolling',
  '同一文件 · 独立滚动，不跟随左侧': 'Same file · independent scrolling, not linked to the left',
  对照模式始终分屏: 'Compare mode is always split',
  关闭分屏: 'Close split',
  '同一文件分成两个窗格，独立滚动': 'Split the same file into two panes with independent scrolling',
  '左右排列，源码与渲染同步滚动': 'Side by side; source and render scroll together',
  '左右分屏，两个窗格独立滚动': 'Side-by-side split; panes scroll independently',
  '上下排列，源码与渲染同步滚动': 'Stacked; source and render scroll together',
  '上下分屏，两个窗格独立滚动': 'Stacked split; panes scroll independently',
  '开启 / 关闭源码与对照文档的滚动同步': 'Turn scroll sync between source and compare document on / off',
  '仅对照模式支持同步滚动；非对照分屏始终独立滚动':
    'Only compare mode supports scroll sync; other splits always scroll independently',
  拖动调整两栏大小: 'Drag to resize the panes'
};

export function readLanguage(): Language {
  return resolveLanguage(readLanguagePreference());
}

export function translate(language: Language, zh: string, en?: string): string {
  if (language === 'zh') return zh;
  return en ?? EN[zh] ?? zh;
}

export function isEnglish(language: Language): boolean {
  return language === 'en';
}

export function pageNumberLabel(language: Language, page: number): string {
  return language === 'en' ? `Page ${page}` : `第 ${page} 页`;
}
