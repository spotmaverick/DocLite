import { hydrateMermaid } from './editor/mermaid';
import { pageMetrics, type PageSetup } from './pageSetup';

type Attr = [name: string, value: string];

interface ListMeta {
  key: number;
  tag: string;
  attrs: Attr[];
  start: number;
}

interface TableMeta {
  key: number;
  tableOpen: string;
  tableClose: string;
  colgroup: string;
  head: string;
  bodyOpen: string;
  bodyClose: string;
}

interface CodeMeta {
  key: number;
  outerOpen: string;
  outerClose: string;
  preOpen: string;
  preClose: string;
}

type Fragment =
  | { kind: 'block'; html: string }
  | { kind: 'list'; meta: ListMeta; ordinal: number; html: string }
  | { kind: 'table'; meta: TableMeta; row: string }
  | { kind: 'code'; meta: CodeMeta; line: string };

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function attrsHtml(attrs: Attr[]): string {
  return attrs.map(([name, value]) => ` ${name}="${escapeHtml(value)}"`).join('');
}

function openingTag(element: Element): string {
  const clone = element.cloneNode(false) as HTMLElement;
  const html = clone.outerHTML;
  const end = html.indexOf('>');
  return end >= 0 ? html.slice(0, end + 1) : html;
}

function emptyOuter(element: Element): { open: string; close: string } {
  const open = openingTag(element);
  return { open, close: `</${element.tagName.toLowerCase()}>` };
}

function directChildren(element: Element, tag: string): HTMLElement[] {
  return Array.from(element.children).filter(
    (child): child is HTMLElement => child.tagName === tag
  );
}

function tableParts(table: HTMLTableElement, key: number): TableMeta | null {
  const allRows = Array.from(table.rows);
  if (!allRows.length) return null;

  const thead = directChildren(table, 'THEAD')[0] as HTMLTableSectionElement | undefined;
  const headRows: HTMLTableRowElement[] = [];
  const bodyRows: HTMLTableRowElement[] = [];

  if (thead) headRows.push(...Array.from(thead.rows));

  for (const body of Array.from(table.tBodies)) {
    bodyRows.push(...Array.from(body.rows));
  }
  for (const foot of Array.from(table.tFoot ? [table.tFoot] : [])) {
    bodyRows.push(...Array.from(foot.rows));
  }

  // ProseMirror serializes header cells inside tbody; treat a leading
  // all-<th> row as the repeating header.
  if (!thead && bodyRows[0] && bodyRows[0].querySelector('th')) {
    headRows.push(bodyRows.shift() as HTMLTableRowElement);
  }

  if (!bodyRows.length) return null;

  const clone = table.cloneNode(false) as HTMLTableElement;
  const tableParts = emptyOuter(clone);
  const colgroup = directChildren(table, 'COLGROUP')[0]?.outerHTML || '';
  const head = headRows.length
    ? `<thead>${headRows.map((row) => row.outerHTML).join('')}</thead>`
    : '';
  const body = table.tBodies[0];
  const bodyParts = body ? emptyOuter(body) : { open: '<tbody>', close: '</tbody>' };

  return {
    key,
    tableOpen: tableParts.open,
    tableClose: tableParts.close,
    colgroup,
    head,
    bodyOpen: bodyParts.open,
    bodyClose: bodyParts.close
  };
}

function codeParts(element: HTMLElement, key: number): { meta: CodeMeta; lines: string[] } | null {
  if (element.classList.contains('mermaid-block') || element.classList.contains('mermaid-code-view')) {
    return null;
  }
  const pre = element.tagName === 'PRE' ? element : directChildren(element, 'PRE')[0];
  if (!pre || pre.dataset.language === 'mermaid') return null;
  const raw = pre.textContent || '';
  if (!raw.includes('\n') && raw.length < 240) return null;

  const outer = element.tagName === 'PRE' ? null : emptyOuter(element);
  const preParts = emptyOuter(pre);
  const text = raw.replace(/\n$/, '');
  const lines = text.split('\n').flatMap((line) => {
    // A single enormous line can itself be taller than a page. Split it into
    // visual chunks so pagination can still advance instead of clipping it.
    const chunks: string[] = [];
    const chars = Array.from(line);
    if (chars.length <= 240) {
      chunks.push(line);
    } else {
      for (let index = 0; index < chars.length; index += 240) {
        chunks.push(chars.slice(index, index + 240).join(''));
      }
    }
    return chunks.map((chunk) =>
      chunk.length
        ? `<span class="paged-code-line">${escapeHtml(chunk)}</span>`
        : '<span class="paged-code-line paged-code-line-empty">&#8203;</span>'
    );
  });

  return {
    meta: {
      key,
      outerOpen: outer?.open || '',
      outerClose: outer?.close || '',
      preOpen: preParts.open,
      preClose: preParts.close
    },
    lines
  };
}

function fragmentsFrom(root: HTMLElement): Fragment[] {
  const fragments: Fragment[] = [];
  let key = 0;

  for (const child of Array.from(root.children) as HTMLElement[]) {
    const tag = child.tagName;
    if (tag === 'UL' || tag === 'OL') {
      const items = directChildren(child, 'LI');
      if (items.length) {
        const meta: ListMeta = {
          key: key++,
          tag: tag.toLowerCase(),
          attrs: Array.from(child.attributes).map((attr) => [attr.name, attr.value] as Attr),
          start: Number.parseInt(child.getAttribute('start') || '1', 10) || 1
        };
        items.forEach((item, ordinal) => {
          fragments.push({ kind: 'list', meta, ordinal, html: item.outerHTML });
        });
        continue;
      }
    }

    if (tag === 'TABLE') {
      const meta = tableParts(child as HTMLTableElement, key++);
      if (meta) {
        const table = child as HTMLTableElement;
        const headRows = new Set<HTMLTableRowElement>(
          table.tHead ? Array.from(table.tHead.rows) : []
        );
        const firstBodyRow = table.tBodies[0]?.rows[0];
        const implicitHead = !table.tHead && firstBodyRow?.querySelector('th') ? firstBodyRow : null;
        Array.from(table.rows).forEach((row) => {
          if (headRows.has(row) || row === implicitHead) return;
          fragments.push({ kind: 'table', meta, row: row.outerHTML });
        });
        continue;
      }
    }

    const code = codeParts(child, key++);
    if (code) {
      for (const line of code.lines) fragments.push({ kind: 'code', meta: code.meta, line });
      continue;
    }

    fragments.push({ kind: 'block', html: child.outerHTML });
  }

  return fragments;
}

function renderList(meta: ListMeta, items: string[], firstOrdinal: number): string {
  const attrs = meta.attrs.filter(([name]) => name !== 'start');
  if (meta.tag === 'ol') attrs.push(['start', String(meta.start + firstOrdinal)]);
  return `<${meta.tag}${attrsHtml(attrs)}>${items.join('')}</${meta.tag}>`;
}

function renderTable(meta: TableMeta, rows: string[]): string {
  return `${meta.tableOpen}${meta.colgroup}${meta.head}${meta.bodyOpen}${rows.join('')}${meta.bodyClose}${meta.tableClose}`;
}

function renderCode(meta: CodeMeta, lines: string[]): string {
  return `${meta.outerOpen}${meta.preOpen}${lines.join('')}${meta.preClose}${meta.outerClose}`;
}

function buildPageHtml(fragments: Fragment[]): string {
  let html = '';
  let list: { meta: ListMeta; items: string[]; first: number } | null = null;
  let table: { meta: TableMeta; rows: string[] } | null = null;
  let code: { meta: CodeMeta; lines: string[] } | null = null;

  const flush = () => {
    if (list) {
      html += renderList(list.meta, list.items, list.first);
      list = null;
    }
    if (table) {
      html += renderTable(table.meta, table.rows);
      table = null;
    }
    if (code) {
      html += renderCode(code.meta, code.lines);
      code = null;
    }
  };

  for (const fragment of fragments) {
    if (fragment.kind === 'block') {
      flush();
      html += fragment.html;
      continue;
    }
    if (fragment.kind === 'list') {
      if (list && list.meta.key === fragment.meta.key) {
        list.items.push(fragment.html);
      } else {
        flush();
        list = { meta: fragment.meta, items: [fragment.html], first: fragment.ordinal };
      }
      continue;
    }
    if (fragment.kind === 'table') {
      if (table && table.meta.key === fragment.meta.key) {
        table.rows.push(fragment.row);
      } else {
        flush();
        table = { meta: fragment.meta, rows: [fragment.row] };
      }
      continue;
    }
    if (code && code.meta.key === fragment.meta.key) {
      code.lines.push(fragment.line);
    } else {
      flush();
      code = { meta: fragment.meta, lines: [fragment.line] };
    }
  }
  flush();
  return html;
}

/**
 * Paginate rendered document HTML at line/list-item/table-row granularity.
 * The caller must pass a hidden measurement element with the same typography
 * and width as the page content; it is reused for all candidate pages.
 */
export function paginateHtml(
  root: HTMLElement,
  measure: HTMLElement,
  contentHeight: number
): string[] {
  const fragments = fragmentsFrom(root);
  if (!fragments.length) return [''];

  const pages: Fragment[][] = [];
  let current: Fragment[] = [];
  const fits = (items: Fragment[]) => {
    measure.innerHTML = buildPageHtml(items);
    return measure.getBoundingClientRect().height <= contentHeight + 0.5;
  };

  for (const fragment of fragments) {
    if (!current.length) {
      current = [fragment];
      continue;
    }
    const candidate = [...current, fragment];
    if (fits(candidate)) {
      current.push(fragment);
    } else {
      pages.push(current);
      current = [fragment];
    }
  }
  if (current.length) pages.push(current);
  return pages.map((page) => buildPageHtml(page));
}

export interface PaginatedHtmlOptions {
  html: string;
  setup: PageSetup;
  variant: 'reading' | 'compare' | 'print';
}

/** Build page HTML in an offscreen host; hydrate Mermaid first so its size is stable. */
export async function paginateRenderedHtml({
  html,
  setup,
  variant
}: PaginatedHtmlOptions): Promise<string[]> {
  const metrics = pageMetrics(setup);
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;z-index:-1;';
  host.style.width = `${metrics.contentWidthPx}px`;

  const content = document.createElement('div');
  content.className = `ProseMirror page-measure ${
    variant === 'reading' ? 'preview-doc reading-doc' : variant === 'print' ? 'print-measure' : 'preview-doc'
  }`;
  content.innerHTML = html;
  host.appendChild(content);

  const measure = content.cloneNode(false) as HTMLElement;
  measure.style.display = 'flow-root';
  measure.style.minHeight = '0';
  host.appendChild(measure);

  document.body.appendChild(host);
  try {
    await hydrateMermaid(host);
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      window.requestAnimationFrame(() => window.requestAnimationFrame(finish));
      window.setTimeout(finish, 300);
    });
    return paginateHtml(content, measure, metrics.contentHeightPx);
  } finally {
    host.remove();
  }
}
