import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(appDir, '..');
const docsDir = path.join(rootDir, 'docs');

const DOCS = [
  {
    id: 'p10-047',
    group: 'current',
    zh: 'P10-可编辑分页-0.4.7.md',
    en: 'en/P10-editable-render-pagination-0.4.7.md',
    zhTitle: 'P10 渲染模式可编辑分页与跨页拆分 · 0.4.7',
    enTitle: 'P10 Editable Render Pagination & Page Splits · 0.4.7',
    zhDesc: '撤回只读分页预览：渲染模式保持可编辑，编辑后实时重算分页；长列表、长表格和长代码块继续按行跨页。',
    enDesc: 'Removes the read-only preview: Render stays editable and repaginates live; long lists, tables and code blocks keep splitting by line.',
  },
  {
    id: 'p9-046',
    group: 'archive',
    zh: 'P9-分页拆分-0.4.6.md',
    en: 'en/P9-pagination-splitting-0.4.6.md',
    zhTitle: 'P9 分页拆分列表、表格与代码块 · 0.4.6',
    enTitle: 'P9 Pagination Splitting for Lists, Tables and Code Blocks · 0.4.6',
    zhDesc: '0.4.6 的首次分页拆分实现；其中渲染分页曾改为只读预览，已在 0.4.7 撤回。',
    enDesc: 'The first pagination-splitting implementation in 0.4.6; its read-only render preview was withdrawn in 0.4.7.',
  },
  {
    id: 'p8-045',
    group: 'current',
    zh: 'P8-多文件打开与差异对照-0.4.5.md',
    en: 'en/P8-multi-file-compare-0.4.5.md',
    zhTitle: 'P8 多文件打开与差异对照 · 0.4.5',
    enTitle: 'P8 Multi-File Open & Diff Compare · 0.4.5',
    zhDesc: '打开多个文件时保留现有页签，支持任意两篇文档对照、可选差异高亮与滚动同步，并精简分屏栏头。',
    enDesc: 'Keep existing tabs when opening multiple files, compare any two documents, optional diff highlighting and scroll sync, with cleaner split headers.',
  },
  {
    id: 'p7-044',
    group: 'current',
    zh: 'P7-双栏编辑-0.4.4.md',
    en: 'en/P7-dual-pane-editing-0.4.4.md',
    zhTitle: 'P7 双栏编辑与交互修正 · 0.4.4',
    enTitle: 'P7 Dual-Pane Editing & Interaction Fixes · 0.4.4',
    zhDesc: '语言按钮反向显示、同文件双栏编辑、深色滚动条与隐藏页间空白后的粗分页线。',
    enDesc: 'Opposite-language trigger, dual editable split panes, dark scrollbars and a strong page boundary rule.',
  },
  {
    id: 'p6-043',
    group: 'current',
    zh: 'P6-界面统一-0.4.3.md',
    en: 'en/P6-ui-consistency-0.4.3.md',
    zhTitle: 'P6 界面统一与 HTML 导出 · 0.4.3',
    enTitle: 'P6 UI Consistency & HTML Export · 0.4.3',
    zhDesc: 'WPS 风格文件入口、无图标表格工具标签、双语语言按钮与独立 HTML 导出。',
    enDesc: 'WPS-style file entry, icon-free table tools tab, bilingual language trigger and standalone HTML export.',
  },
  {
    id: 'p5-042',
    group: 'current',
    zh: 'P5-表格工具标签-0.4.2.md',
    en: 'en/P5-table-tools-tab-0.4.2.md',
    zhTitle: 'P5 表格工具标签 · 0.4.2',
    enTitle: 'P5 Table Tools Tab · 0.4.2',
    zhDesc: '把浮动表格工具条改为 WPS 风格上下文标签，进入表格自动出现，离开恢复原标签。',
    enDesc: 'Floating table toolbar becomes a WPS-style contextual tab that follows the cursor in and out of tables.',
  },
  {
    id: 'p5-041',
    group: 'current',
    zh: 'P5-表格菜单-0.4.1.md',
    en: 'en/P5-table-menu-0.4.1.md',
    zhTitle: 'P5 表格菜单 · 0.4.1',
    enTitle: 'P5 Table Menu · 0.4.1',
    zhDesc: '表格网格创建、行列编辑、选择、排序、四种样式、宽度与水平位置属性。',
    enDesc: 'Grid-based table creation, row/column editing, selection, sorting, four styles, width and placement properties.',
  },
  {
    id: 'p4-040',
    group: 'current',
    zh: 'P4-多文件页签与独立分屏-0.4.0.md',
    en: 'en/P4-tabs-and-split-0.4.0.md',
    zhTitle: 'P4 多文件页签与独立分屏 · 0.4.0',
    enTitle: 'P4 Multi-file Tabs & Split View · 0.4.0',
    zhDesc: 'WPS 风格多文件页签、非对照分屏独立滚动、多文件对照与同步滚动。',
    enDesc: 'WPS-style multi-file tabs, independent non-compare split and cross-file compare with sync.',
  },
  {
    id: 'p3-039',
    group: 'current',
    zh: 'P3-分页边距与瘦身-0.3.9.md',
    en: 'en/P3-pagination-and-size-0.3.9.md',
    zhTitle: 'P3 分页边距与安装包瘦身 · 0.3.9',
    enTitle: 'P3 Margin Guides & Smaller Builds · 0.3.9',
    zhDesc: '页面四角边距角标、按 3mm 规则隐藏页间空白、安装包与绿色版瘦身。',
    enDesc: 'Corner margin guides, precise 3 mm page-gap hiding and smaller installers.',
  },
  {
    id: 'p3-038',
    group: 'current',
    zh: 'P3-系统语言适配-0.3.8.md',
    en: 'en/P3-system-language-0.3.8.md',
    zhTitle: 'P3 系统语言适配 · 0.3.8',
    enTitle: 'P3 System Language · 0.3.8',
    zhDesc: '跟随系统语言、手动切换与记忆。',
    enDesc: 'System-language default, manual switch and memory.',
  },
  {
    id: 'p3-037',
    group: 'current',
    zh: 'P3-体验改造-0.3.7.md',
    en: 'en/P3-experience-0.3.7.md',
    zhTitle: 'P3 体验改造 · 0.3.7',
    enTitle: 'P3 Experience Improvements · 0.3.7',
    zhDesc: '页脚页码、可拖动分屏、护眼、公式与 Mermaid 就地编辑。',
    enDesc: 'Footer page numbers, draggable split, eye-care and in-place editing.',
  },
  {
    id: 'p3-drawing',
    group: 'guides',
    zh: 'P3-绘图与导出-说明.md',
    en: 'en/P3-drawing-export.md',
    zhTitle: 'P3 绘图、公式、阅读、查找与导出',
    enTitle: 'P3 Drawing, Formulas, Reading, Find and Export',
    zhDesc: 'Mermaid、KaTeX、页卡、查找替换、粘贴模式与五种导出。',
    enDesc: 'Mermaid, KaTeX, page cards, find/replace, paste modes and five exports.',
  },
  {
    id: 'p2-views',
    group: 'guides',
    zh: 'P2-视图与打印-说明.md',
    en: 'en/P2-views-and-print.md',
    zhTitle: 'P2 视图、打印与图标',
    enTitle: 'P2 Views, Printing and Icons',
    zhDesc: '四种视图、分屏同步、分页、页面设置与打印。',
    enDesc: 'Four views, split sync, pagination, page setup and printing.',
  },
  {
    id: 'ribbon',
    group: 'guides',
    zh: '功能区改版-定稿说明.md',
    en: 'en/ribbon-redesign.md',
    zhTitle: '功能区改版定稿说明',
    enTitle: 'Ribbon Redesign Final Notes',
    zhDesc: '样式库、菜单归属、分组调宽与视图主题。',
    enDesc: 'Style gallery, menu ownership, resizable groups and themes.',
  },
  {
    id: 'requirements-v02',
    group: 'design',
    zh: '需求与设计-v0.2.md',
    en: 'en/requirements-v0.2.md',
    zhTitle: '需求与设计 v0.2',
    enTitle: 'Requirements and Design v0.2',
    zhDesc: 'Word 式格式能力的完整设计基线。',
    enDesc: 'The full design baseline for Word-style formatting.',
  },
  {
    id: 'requirements-v01',
    group: 'archive',
    zh: '需求与设计-v0.1.md',
    en: 'en/requirements-v0.1.md',
    zhTitle: '需求与设计 v0.1（历史）',
    enTitle: 'Requirements and Design v0.1 (Archive)',
    zhDesc: '首版设计稿，已被 v0.2 取代。',
    enDesc: 'First design draft, superseded by v0.2.',
  },
];

const FILE_TO_ID = {};
for (const doc of DOCS) {
  FILE_TO_ID[path.basename(doc.zh)] = doc.id;
  FILE_TO_ID[path.basename(doc.en)] = doc.id;
}

const md = new MarkdownIt({ html: true, linkify: true, typographer: false });

const defaultImage = md.renderer.rules.image;
md.renderer.rules.image = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  const src = token.attrGet('src');
  if (src) {
    if (/^(https?:|data:|file:)/i.test(src)) {
      // keep absolute / embedded URLs
    } else {
      token.attrSet('src', src.replace(/^(\.\.\/)+/, '').replace(/^\.\//, ''));
    }
  }
  token.attrSet('loading', 'lazy');
  return defaultImage
    ? defaultImage(tokens, idx, options, env, self)
    : self.renderToken(tokens, idx, options);
};

const defaultLinkOpen = md.renderer.rules.link_open;
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx];
  const href = token.attrGet('href');
  if (href) {
    if (/\.md(?:#.*)?$/i.test(href)) {
      const clean = href.split('#')[0];
      const base = decodeURIComponent(clean.split('/').pop() || '');
      if (FILE_TO_ID[base]) token.attrSet('href', '#' + FILE_TO_ID[base]);
    }
    if (/^https?:/i.test(href)) {
      token.attrSet('target', '_blank');
      token.attrSet('rel', 'noopener noreferrer');
    }
  }
  return defaultLinkOpen
    ? defaultLinkOpen(tokens, idx, options, env, self)
    : self.renderToken(tokens, idx, options);
};

function cleanMarkdown(text) {
  const lines = text.split(/\r?\n/);
  const filtered = [];
  let removedTitle = false;
  for (const line of lines) {
    const t = line.trim();
    if (/^\*\*中文\*\*\s*\|\s*\[English\]/i.test(t)) continue;
    if (/^\[中文\]\([^)]*\)\s*\|\s*\*\*English\*\*/i.test(t)) continue;
    if (!removedTitle && /^#\s+/.test(line)) {
      removedTitle = true;
      continue;
    }
    filtered.push(line);
  }
  while (filtered.length && filtered[0].trim() === '') filtered.shift();
  return filtered.join('\n');
}

const payload = {
  version: '0.4.7',
  updated: '2026-12-07',
  groups: [
    { id: 'current', zh: '当前版本', en: 'Current release' },
    { id: 'guides', zh: '使用与实现', en: 'Guides & implementation' },
    { id: 'design', zh: '设计基线', en: 'Design baseline' },
    { id: 'archive', zh: '历史文档', en: 'Archive' },
  ],
  docs: DOCS.map((doc) => {
    const zhText = cleanMarkdown(fs.readFileSync(path.join(docsDir, doc.zh), 'utf8'));
    const enText = cleanMarkdown(fs.readFileSync(path.join(docsDir, doc.en), 'utf8'));
    return {
      id: doc.id,
      group: doc.group,
      zhTitle: doc.zhTitle,
      enTitle: doc.enTitle,
      zhDesc: doc.zhDesc,
      enDesc: doc.enDesc,
      zhSource: doc.zh,
      enSource: doc.en,
      zh: md.render(zhText),
      en: md.render(enText),
    };
  }),
};

const dataJson = JSON.stringify(payload).replace(/</g, '\\u003c');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DocLite · 文档中心 / Documentation</title>
<style>
  :root {
    --bg: #ffffff;
    --surface: #f6f7f9;
    --surface-2: #eef1f5;
    --border: #dfe4ea;
    --text: #1f2328;
    --muted: #646b73;
    --accent: #1a5fb4;
    --accent-soft: #e8f0fe;
    --code-bg: #f6f8fa;
    --shadow: 0 10px 30px rgba(31, 35, 40, 0.08);
    --radius: 10px;
    --sidebar: 304px;
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0;
    color: var(--text);
    background: var(--bg);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif;
    font-size: 15px;
    line-height: 1.7;
    -webkit-font-smoothing: antialiased;
  }
  a { color: var(--accent); text-decoration: none; }
  a:hover { text-decoration: underline; }
  .layout { display: flex; height: 100vh; overflow: hidden; }
  .sidebar {
    width: var(--sidebar); flex: 0 0 var(--sidebar);
    display: flex; flex-direction: column;
    background: var(--surface); border-right: 1px solid var(--border);
    min-height: 0;
  }
  .brand { display: flex; align-items: center; gap: 12px; padding: 18px 18px 14px; }
  .brand-mark {
    width: 38px; height: 38px; border-radius: 8px;
    background: #12324f; color: #f6efe2;
    display: grid; place-items: center;
    font-family: "KaiTi", "STKaiti", serif; font-size: 23px; line-height: 1;
    box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12);
  }
  .brand-title { font-weight: 700; font-size: 16px; letter-spacing: 0.2px; }
  .brand-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .lang-row { padding: 0 18px 10px; }
  .lang-label { font-size: 12px; color: var(--muted); margin-bottom: 6px; }
  .segmented { display: flex; background: var(--surface-2); border-radius: 8px; padding: 3px; gap: 2px; }
  .segmented button {
    flex: 1; border: 0; background: transparent; color: var(--muted);
    font: inherit; font-size: 12px; padding: 5px 4px; border-radius: 6px; cursor: pointer;
    white-space: nowrap;
  }
  .segmented button:hover { color: var(--text); }
  .segmented button.active { background: #fff; color: var(--accent); font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
  .search-wrap { padding: 0 18px 12px; }
  .search {
    width: 100%; border: 1px solid var(--border); background: #fff; color: var(--text);
    border-radius: 8px; padding: 8px 10px; font: inherit; font-size: 13px; outline: none;
  }
  .search:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(26,95,180,0.12); }
  .nav { flex: 1 1 auto; overflow: auto; padding: 0 10px 12px; }
  .nav-group { margin: 6px 0 12px; }
  .nav-group-title {
    font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
    color: var(--muted); padding: 8px 10px 6px;
  }
  .nav-item {
    display: block; padding: 8px 10px; border-radius: 8px; color: var(--text);
    font-size: 13px; line-height: 1.45; margin-bottom: 2px; border: 1px solid transparent;
  }
  .nav-item:hover { background: #fff; text-decoration: none; }
  .nav-item.active { background: var(--accent-soft); border-color: #cfe0fb; color: #123f78; font-weight: 600; }
  .nav-desc { display: block; font-size: 11px; color: var(--muted); font-weight: 400; margin-top: 2px; }
  .nav-empty { padding: 18px 10px; color: var(--muted); font-size: 13px; }
  .sidebar-foot {
    padding: 12px 18px; border-top: 1px solid var(--border);
    font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; gap: 8px;
  }
  .main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; background: var(--bg); }
  .topbar {
    height: 52px; flex: 0 0 52px; display: flex; align-items: center; justify-content: space-between;
    gap: 16px; padding: 0 28px; border-bottom: 1px solid var(--border); background: rgba(255,255,255,0.92);
  }
  .crumbs { font-size: 12px; color: var(--muted); display: flex; align-items: center; gap: 8px; min-width: 0; }
  .crumbs strong { color: var(--text); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .top-actions { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; }
  .btn {
    border: 1px solid var(--border); background: #fff; color: var(--text);
    border-radius: 7px; padding: 5px 10px; font: inherit; font-size: 12px; cursor: pointer;
  }
  .btn:hover { border-color: #b9c4d0; text-decoration: none; }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .btn-primary:hover { background: #164f96; }
  .scroll { flex: 1 1 auto; overflow: auto; }
  .article { max-width: 900px; margin: 0 auto; padding: 38px 52px 72px; }
  .doc-head { margin-bottom: 26px; padding-bottom: 18px; border-bottom: 1px solid var(--border); }
  .doc-kicker { font-size: 12px; color: var(--accent); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 8px; }
  .doc-title { font-size: 30px; line-height: 1.3; margin: 0 0 10px; letter-spacing: -0.3px; }
  .doc-desc { color: var(--muted); margin: 0 0 12px; font-size: 14px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { background: var(--surface); border: 1px solid var(--border); color: var(--muted); border-radius: 999px; padding: 2px 9px; font-size: 11px; }
  .article h1 { font-size: 28px; line-height: 1.35; margin: 0 0 18px; }
  .article h2 { font-size: 23px; line-height: 1.4; margin: 38px 0 14px; padding-bottom: 7px; border-bottom: 1px solid var(--border); }
  .article h3 { font-size: 18px; line-height: 1.45; margin: 28px 0 10px; }
  .article h4 { font-size: 15px; margin: 22px 0 8px; }
  .article p { margin: 0 0 13px; }
  .article ul, .article ol { margin: 0 0 14px; padding-left: 24px; }
  .article li { margin: 3px 0; }
  .article li > p { margin: 0 0 6px; }
  .article blockquote {
    margin: 14px 0; padding: 10px 14px; border-left: 3px solid var(--accent);
    background: var(--surface); color: #3f4650; border-radius: 0 8px 8px 0;
  }
  .article blockquote p:last-child { margin-bottom: 0; }
  .article code {
    font-family: "Cascadia Code", Consolas, "SFMono-Regular", monospace;
    font-size: 0.88em; background: var(--code-bg); border: 1px solid #e6e9ee;
    border-radius: 4px; padding: 1px 4px;
  }
  .article pre {
    margin: 14px 0 18px; padding: 14px 16px; overflow: auto;
    background: var(--code-bg); border: 1px solid #e6e9ee; border-radius: 8px;
    line-height: 1.55;
  }
  .article pre code { background: transparent; border: 0; padding: 0; font-size: 12.5px; }
  .article table { width: 100%; border-collapse: collapse; margin: 14px 0 20px; font-size: 13px; display: block; overflow-x: auto; }
  .article th, .article td { border: 1px solid var(--border); padding: 7px 10px; text-align: left; vertical-align: top; }
  .article th { background: var(--surface); font-weight: 600; white-space: nowrap; }
  .article tr:nth-child(even) td { background: #fbfcfd; }
  .article img { max-width: 100%; height: auto; border: 1px solid var(--border); border-radius: 8px; display: block; margin: 16px auto; box-shadow: var(--shadow); }
  .article hr { border: 0; border-top: 1px solid var(--border); margin: 28px 0; }
  .article details { margin: 14px 0; padding: 10px 14px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; }
  .article summary { cursor: pointer; font-weight: 600; }
  .toc { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 12px 16px; margin: 0 0 24px; }
  .toc-title { font-size: 12px; font-weight: 700; color: var(--muted); letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 6px; }
  .toc ul { margin: 0; padding-left: 18px; columns: 2; column-gap: 28px; }
  .toc li { break-inside: avoid; margin: 2px 0; font-size: 12.5px; }
  .toc a { color: var(--text); }
  .toc a:hover { color: var(--accent); }
  .footer-note { max-width: 900px; margin: 0 auto; padding: 0 52px 40px; color: var(--muted); font-size: 12px; }
  .print-only { display: none; }
  @media (max-width: 1000px) {
    .layout { display: block; height: auto; overflow: visible; }
    .sidebar { width: 100%; height: auto; border-right: 0; border-bottom: 1px solid var(--border); }
    .nav { max-height: 260px; }
    .main { min-height: 60vh; }
    .topbar { padding: 0 18px; }
    .article { padding: 26px 22px 56px; }
    .footer-note { padding: 0 22px 32px; }
    .toc ul { columns: 1; }
  }
  @media print {
    .sidebar, .topbar, .footer-note, .toc { display: none !important; }
    .layout, .main, .scroll { display: block; height: auto; overflow: visible; }
    .article { max-width: none; padding: 0; }
    .article h2, .article h3 { break-after: avoid; }
    .article pre, .article table, .article img, .article blockquote { break-inside: avoid; }
    a { color: inherit; text-decoration: none; }
  }
</style>
</head>
<body>
<div class="layout">
  <aside class="sidebar">
    <div class="brand">
      <div class="brand-mark">文</div>
      <div>
        <div class="brand-title">DocLite</div>
        <div class="brand-sub" id="brand-sub">文档中心 · Documentation</div>
      </div>
    </div>
    <div class="lang-row">
      <div class="lang-label" id="lang-label">语言 / Language</div>
      <div class="segmented" role="group" aria-label="Language">
        <button type="button" data-lang="zh" id="lang-zh">简体中文</button>
        <button type="button" data-lang="en" id="lang-en">English</button>
        <button type="button" data-lang="auto" id="lang-auto">跟随系统</button>
      </div>
    </div>
    <div class="search-wrap">
      <input class="search" id="search" type="search" autocomplete="off" placeholder="搜索文档…">
    </div>
    <nav class="nav" id="nav" aria-label="Documentation"></nav>
    <div class="sidebar-foot">
      <span id="foot-version">DocLite ${payload.version}</span>
      <span>MIT License</span>
    </div>
  </aside>
  <main class="main">
    <div class="topbar">
      <div class="crumbs"><span id="crumb-group">文档</span><span>/</span><strong id="crumb-title"></strong></div>
      <div class="top-actions">
        <a class="btn" id="repo-link" href="https://github.com/spotmaverick/DocLite" target="_blank" rel="noopener">GitHub</a>
        <a class="btn" id="release-link" href="https://github.com/spotmaverick/DocLite/releases/tag/v${payload.version}" target="_blank" rel="noopener">v${payload.version}</a>
        <button class="btn btn-primary" id="print-btn" type="button">打印</button>
      </div>
    </div>
    <div class="scroll" id="scroll">
      <article class="article" id="article"></article>
      <div class="footer-note" id="footer-note"></div>
    </div>
  </main>
</div>
<script id="doc-data" type="application/json">${dataJson}</script>
<script>
(function () {
  const DATA = JSON.parse(document.getElementById('doc-data').textContent);
  const STR = {
    zh: {
      brandSub: '文档中心 · Documentation',
      langLabel: '语言 / Language',
      auto: '跟随系统',
      search: '搜索文档…',
      noResult: '没有匹配的文档',
      print: '打印',
      updated: '更新于 ' + DATA.updated,
      version: '版本 ' + DATA.version,
      language: '简体中文',
      toc: '本页目录',
      source: 'Markdown 原文',
      footer: 'DocLite 文档中心 · 中英双语 · 默认跟随系统语言',
      crumb: '文档'
    },
    en: {
      brandSub: 'Documentation · 文档中心',
      langLabel: 'Language / 语言',
      auto: 'Follow system',
      search: 'Search documents…',
      noResult: 'No matching documents',
      print: 'Print',
      updated: 'Updated ' + DATA.updated,
      version: 'Version ' + DATA.version,
      language: 'English',
      toc: 'On this page',
      source: 'Markdown source',
      footer: 'DocLite Documentation · Bilingual · Follows system language by default',
      crumb: 'Docs'
    }
  };
  const STORAGE_KEY = 'doclite.docs.language';
  const state = { lang: 'zh', docId: DATA.docs[0].id, query: '' };

  function isGreaterChina(locale) {
    const value = String(locale || '').toLowerCase();
    if (value.indexOf('zh') === 0) return true;
    const match = value.match(/[-_]([a-z]{2})\\b/);
    return !!match && ['cn', 'hk', 'mo', 'tw'].indexOf(match[1]) >= 0;
  }
  function detectLanguage() {
    const list = (navigator.languages && navigator.languages.length)
      ? navigator.languages
      : [navigator.language || 'en'];
    return isGreaterChina(list[0]) ? 'zh' : 'en';
  }
  function readPreference() {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === 'zh' || value === 'en' ? value : 'auto';
    } catch (e) { return 'auto'; }
  }
  function savePreference(value) {
    try {
      if (value === 'auto') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, value);
    } catch (e) { /* ignore */ }
  }

  const navEl = document.getElementById('nav');
  const articleEl = document.getElementById('article');
  const scrollEl = document.getElementById('scroll');
  const searchEl = document.getElementById('search');
  const crumbGroup = document.getElementById('crumb-group');
  const crumbTitle = document.getElementById('crumb-title');

  function docById(id) {
    return DATA.docs.find(function (doc) { return doc.id === id; }) || DATA.docs[0];
  }
  function titleOf(doc) { return state.lang === 'zh' ? doc.zhTitle : doc.enTitle; }
  function descOf(doc) { return state.lang === 'zh' ? doc.zhDesc : doc.enDesc; }
  function groupOf(id) {
    return DATA.groups.find(function (group) { return group.id === id; }) || DATA.groups[0];
  }
  function groupLabel(group) { return state.lang === 'zh' ? group.zh : group.en; }

  function renderChrome() {
    const s = STR[state.lang];
    document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
    document.title = titleOf(docById(state.docId)) + ' · DocLite';
    document.getElementById('brand-sub').textContent = s.brandSub;
    document.getElementById('lang-label').textContent = s.langLabel;
    document.getElementById('lang-zh').textContent = '简体中文';
    document.getElementById('lang-en').textContent = 'English';
    document.getElementById('lang-auto').textContent = s.auto;
    searchEl.placeholder = s.search;
    document.getElementById('print-btn').textContent = s.print;
    document.getElementById('foot-version').textContent = 'DocLite ' + DATA.version;
    document.getElementById('footer-note').textContent = s.footer;
    document.getElementById('crumb-group').textContent = s.crumb;
    document.getElementById('repo-link').textContent = 'GitHub';
    document.getElementById('release-link').textContent = 'v' + DATA.version;

    const pref = readPreference();
    ['zh', 'en', 'auto'].forEach(function (key) {
      const btn = document.getElementById('lang-' + key);
      const active = key === 'auto' ? pref === 'auto' : pref === key;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderNav() {
    const s = STR[state.lang];
    const query = state.query.trim().toLowerCase();
    let html = '';
    let count = 0;
    DATA.groups.forEach(function (group) {
      const docs = DATA.docs.filter(function (doc) {
        if (doc.group !== group.id) return false;
        if (!query) return true;
        return (doc.zhTitle + ' ' + doc.enTitle + ' ' + doc.zhDesc + ' ' + doc.enDesc)
          .toLowerCase().indexOf(query) >= 0;
      });
      if (!docs.length) return;
      html += '<div class="nav-group"><div class="nav-group-title">' + escapeHtml(groupLabel(group)) + '</div>';
      docs.forEach(function (doc) {
        count += 1;
        const active = doc.id === state.docId ? ' active' : '';
        html += '<a class="nav-item' + active + '" href="#' + doc.id + '">' +
          escapeHtml(titleOf(doc)) +
          '<span class="nav-desc">' + escapeHtml(descOf(doc)) + '</span></a>';
      });
      html += '</div>';
    });
    if (!count) html = '<div class="nav-empty">' + escapeHtml(s.noResult) + '</div>';
    navEl.innerHTML = html;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function buildToc(container, label) {
    const headings = Array.prototype.slice.call(container.querySelectorAll('h2, h3'));
    if (headings.length < 2) return;
    headings.forEach(function (heading, index) {
      heading.id = 'sec-' + index;
    });
    const box = document.createElement('nav');
    box.className = 'toc';
    box.setAttribute('aria-label', label);
    let list = '';
    headings.forEach(function (heading) {
      const level = heading.tagName === 'H3' ? ' style="margin-left:14px"' : '';
      list += '<li' + level + '><a href="#' + heading.id + '">' + escapeHtml(heading.textContent) + '</a></li>';
    });
    box.innerHTML = '<div class="toc-title">' + escapeHtml(label) + '</div><ul>' + list + '</ul>';
    headings[0].parentNode.insertBefore(box, headings[0]);
  }

  function renderArticle() {
    const doc = docById(state.docId);
    const s = STR[state.lang];
    const group = groupOf(doc.group);
    const sourcePath = state.lang === 'zh' ? doc.zhSource : doc.enSource;
    articleEl.innerHTML =
      '<header class="doc-head">' +
        '<div class="doc-kicker">' + escapeHtml(groupLabel(group)) + '</div>' +
        '<h1 class="doc-title">' + escapeHtml(titleOf(doc)) + '</h1>' +
        '<p class="doc-desc">' + escapeHtml(descOf(doc)) + '</p>' +
        '<div class="chips">' +
          '<span class="chip">' + escapeHtml(s.version) + '</span>' +
          '<span class="chip">' + escapeHtml(s.updated) + '</span>' +
          '<span class="chip">' + escapeHtml(s.language) + '</span>' +
          '<span class="chip">' + escapeHtml(sourcePath) + '</span>' +
        '</div>' +
      '</header>' +
      '<div class="doc-body">' + doc[state.lang] + '</div>';
    buildToc(articleEl, s.toc);
    crumbTitle.textContent = titleOf(doc);
    document.title = titleOf(doc) + ' · DocLite';
    scrollEl.scrollTop = 0;
  }

  function renderAll() {
    renderChrome();
    renderNav();
    renderArticle();
  }

  function setLanguagePreference(pref) {
    savePreference(pref);
    state.lang = pref === 'auto' ? detectLanguage() : pref;
    renderAll();
  }

  function openDoc(id, updateHash) {
    if (!DATA.docs.some(function (doc) { return doc.id === id; })) return;
    state.docId = id;
    renderNav();
    renderArticle();
    if (updateHash !== false && location.hash !== '#' + id) {
      history.replaceState(null, '', '#' + id);
    }
  }

  document.querySelectorAll('.segmented button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setLanguagePreference(btn.getAttribute('data-lang'));
    });
  });
  navEl.addEventListener('click', function (event) {
    const link = event.target.closest('a.nav-item');
    if (!link) return;
    event.preventDefault();
    openDoc(link.getAttribute('href').slice(1));
  });
  searchEl.addEventListener('input', function () {
    state.query = searchEl.value;
    renderNav();
  });
  document.getElementById('print-btn').addEventListener('click', function () { window.print(); });
  window.addEventListener('hashchange', function () {
    const id = location.hash.replace(/^#/, '');
    if (id && id !== state.docId) openDoc(id, false);
  });

  const pref = readPreference();
  state.lang = pref === 'auto' ? detectLanguage() : pref;
  const initial = location.hash.replace(/^#/, '');
  if (initial && DATA.docs.some(function (doc) { return doc.id === initial; })) state.docId = initial;
  renderAll();
})();
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(docsDir, 'index.html'), html, 'utf8');
console.log('docs/index.html written,', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB');

