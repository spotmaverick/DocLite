export type ExportFormat = 'doc' | 'docx' | 'wps' | 'pdf' | 'txt';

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
