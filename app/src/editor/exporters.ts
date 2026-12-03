export type ExportFormat = 'doc' | 'docx' | 'wps' | 'pdf' | 'txt' | 'html';

export function cleanExportHtml(html: string): string {
  const container = document.createElement('div');
  container.innerHTML = html;
  container.querySelectorAll('.mermaid-canvas').forEach((element) => element.remove());
  container.querySelectorAll('.mermaid-label').forEach((element) => {
    const label = document.createElement('p');
    label.innerHTML = '<strong>Mermaid 图</strong>（源代码如下）';
    element.replaceWith(label);
  });
  container.querySelectorAll('.math-inline, .math-block').forEach((element) => {
    const latex = (element as HTMLElement).dataset.latex || element.textContent || '';
    const tag = element.classList.contains('math-block') ? 'div' : 'span';
    const replacement = document.createElement(tag);
    replacement.textContent = element.classList.contains('math-block') ? `$$${latex}$$` : `$${latex}$`;
    element.replaceWith(replacement);
  });
  container.querySelectorAll('a').forEach((element) => {
    const href = element.getAttribute('href');
    if (href) element.textContent = `${element.textContent}（${href}）`;
  });
  return container.innerHTML;
}

export function plainTextFromHtml(html: string): string {
  const holder = document.createElement('div');
  holder.style.position = 'fixed';
  holder.style.left = '-10000px';
  holder.style.top = '0';
  holder.style.width = '760px';
  holder.style.whiteSpace = 'pre-wrap';
  holder.innerHTML = html;
  holder.querySelectorAll('table').forEach((table) => {
    const rows = Array.from(table.querySelectorAll('tr')).map((row) =>
      Array.from(row.querySelectorAll('th, td'))
        .map((cell) => (cell.textContent || '').replace(/\s+/g, ' ').trim())
        .join('\t'),
    );
    const block = document.createElement('pre');
    block.style.whiteSpace = 'pre';
    block.textContent = rows.join('\n');
    table.replaceWith(block);
  });
  document.body.appendChild(holder);
  const text = (holder.innerText || holder.textContent || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
  holder.remove();
  return `${text}\n`;
}

export interface HtmlExportOptions {
  title: string;
  language?: 'zh' | 'en';
  baseHref?: string;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const HTML_EXPORT_CSS = `
:root {
  color-scheme: light;
  --text: #1f2328;
  --muted: #5b6472;
  --border: #d7dde6;
  --accent: #2b579a;
  --table-head: #f3f6fa;
}
* { box-sizing: border-box; }
html { background: #eef1f5; }
body {
  margin: 0;
  color: var(--text);
  background: #eef1f5;
  font-family: "Segoe UI", "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", Arial, sans-serif;
  font-size: 15px;
  line-height: 1.75;
  -webkit-font-smoothing: antialiased;
}
main.doc {
  width: min(820px, calc(100% - 32px));
  margin: 32px auto;
  padding: 52px 58px 60px;
  background: #fff;
  border-radius: 2px;
  box-shadow: 0 2px 6px rgba(15, 23, 42, .06), 0 16px 40px rgba(15, 23, 42, .08);
}
h1, h2, h3, h4, h5, h6 { line-height: 1.35; margin: 1.4em 0 .55em; font-weight: 650; }
h1 { font-size: 2em; margin-top: 0; padding-bottom: .3em; border-bottom: 1px solid var(--border); }
h2 { font-size: 1.55em; padding-bottom: .24em; border-bottom: 1px solid var(--border); }
h3 { font-size: 1.28em; }
h4 { font-size: 1.12em; }
h5 { font-size: 1em; }
h6 { font-size: .92em; color: var(--muted); }
p { margin: .65em 0; }
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
strong { font-weight: 650; }
mark { background: #fff1a8; padding: 0 .12em; }
hr { border: 0; border-top: 1px solid var(--border); margin: 2em 0; }
blockquote {
  margin: 1em 0;
  padding: .55em 1em;
  border-left: 3px solid var(--accent);
  background: #f7f9fc;
  color: var(--muted);
}
blockquote p { margin: .2em 0; }
ul, ol { padding-left: 1.7em; margin: .7em 0; }
li { margin: .22em 0; }
code {
  font-family: "Cascadia Code", Consolas, "Courier New", monospace;
  font-size: .88em;
  background: #f1f4f8;
  border: 1px solid #e3e8ef;
  border-radius: 3px;
  padding: .08em .32em;
}
pre {
  margin: 1em 0;
  padding: 14px 16px;
  overflow: auto;
  background: #f6f8fa;
  border: 1px solid #e3e8ef;
  border-radius: 4px;
  line-height: 1.55;
}
pre code { padding: 0; border: 0; background: transparent; font-size: .86em; }
img { max-width: 100%; height: auto; }
table.doc-table {
  width: 100%;
  border-collapse: collapse;
  margin: 1em 0;
  table-layout: fixed;
  font-size: .93em;
}
table.doc-table th, table.doc-table td {
  border: 1px solid var(--border);
  padding: 7px 10px;
  vertical-align: top;
  word-break: break-word;
}
table.doc-table th { background: var(--table-head); font-weight: 600; }
table.doc-table td p, table.doc-table th p { margin: 0; }
table.doc-table.table-width-auto { width: auto; max-width: 100%; table-layout: auto; }
table.doc-table.table-align-left { margin-left: 0; margin-right: auto; }
table.doc-table.table-align-center { margin-left: auto; margin-right: auto; }
table.doc-table.table-align-right { margin-left: auto; margin-right: 0; }
table.doc-table.table-style-three-line { border-top: 2px solid var(--text); border-bottom: 2px solid var(--text); }
table.doc-table.table-style-three-line th,
table.doc-table.table-style-three-line td { border: 0; border-bottom: 1px solid var(--border); }
table.doc-table.table-style-three-line tr:first-child th { border-bottom: 1.5px solid var(--text); }
table.doc-table.table-style-three-line tr:last-child td { border-bottom: 0; }
table.doc-table.table-style-striped tbody tr:nth-child(even) td { background: #f4f7fb; }
table.doc-table.table-style-compact th,
table.doc-table.table-style-compact td { padding: 3px 6px; font-size: 12.5px; }
.math-inline { display: inline; }
.math-block { display: block; margin: 1em 0; text-align: center; overflow-x: auto; }
.katex-mathml { display: inline; }
.katex-mathml math { font-size: 1.08em; }
.mermaid-raw { background: #f6f8fa; }
@media (max-width: 700px) {
  main.doc { width: 100%; margin: 0; padding: 28px 22px 36px; box-shadow: none; }
}
@media print {
  html, body { background: #fff; }
  main.doc { width: auto; margin: 0; padding: 0; box-shadow: none; }
}
`.trim();

/**
 * Build a standalone, self-contained HTML file from the editor's export HTML.
 * MathML is kept for formulas (no external KaTeX stylesheet), Mermaid source is
 * kept as a code block, and links stay clickable.
 */
export function buildHtmlExport(html: string, options: HtmlExportOptions): string {
  const container = document.createElement('div');
  container.innerHTML = html;

  container.querySelectorAll('.mermaid-block').forEach((block) => {
    const raw = block.querySelector('.mermaid-raw') || block.querySelector('pre');
    if (raw) block.replaceWith(raw.cloneNode(true));
    else block.remove();
  });
  container.querySelectorAll('.mermaid-canvas, .mermaid-label').forEach((element) => element.remove());

  container.querySelectorAll('.katex .katex-html').forEach((element) => element.remove());
  container.querySelectorAll('[contenteditable]').forEach((element) => element.removeAttribute('contenteditable'));
  container.querySelectorAll('.ProseMirror-selectednode, .selectedCell').forEach((element) => {
    element.classList.remove('ProseMirror-selectednode', 'selectedCell');
  });

  const lang = options.language === 'en' ? 'en' : 'zh-CN';
  const title = escapeAttribute(options.title);
  const base = options.baseHref ? `  <base href="${escapeAttribute(options.baseHref)}">\n` : '';
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
${base}  <title>${title}</title>
  <style>${HTML_EXPORT_CSS}</style>
</head>
<body>
<main class="doc">
${container.innerHTML}
</main>
</body>
</html>
`;
}

