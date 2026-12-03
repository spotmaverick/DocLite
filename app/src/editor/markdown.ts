import MarkdownIt from 'markdown-it';
import { Node as PMNode, Mark, Schema } from 'prosemirror-model';
import { schema, blockMeta } from './schema';
import { safeHref, safeImageSrc } from './url';
import { normalizeTableAttrs, parseTableMetaComment, tableMetaComment } from './tableStyle';

const md = new MarkdownIt({
  html: true,
  linkify: true,
  breaks: false,
  typographer: false
});

function mathInlineRule(state: any, silent: boolean): boolean {
  const start = state.pos;
  if (start >= state.posMax || state.src.charCodeAt(start) !== 0x24) return false;
  if (start + 1 < state.posMax && state.src.charCodeAt(start + 1) === 0x24) return false;

  let end = start + 1;
  while (end < state.posMax) {
    const code = state.src.charCodeAt(end);
    if (code === 0x5c) {
      end += 2;
      continue;
    }
    if (code === 0x24) break;
    if (code === 0x0a) return false;
    end += 1;
  }
  if (end >= state.posMax || state.src.charCodeAt(end) !== 0x24) return false;
  const content = state.src.slice(start + 1, end);
  if (!content.trim() || /^\s/.test(content) || /\s$/.test(content)) return false;

  if (!silent) {
    const token = state.push('math_inline', 'math_inline', 0);
    token.content = content;
    token.markup = '$';
  }
  state.pos = end + 1;
  return true;
}

function mathBlockRule(state: any, startLine: number, endLine: number, silent: boolean): boolean {
  const pos = state.bMarks[startLine] + state.tShift[startLine];
  const max = state.eMarks[startLine];
  if (pos + 2 > max || state.src.slice(pos, pos + 2) !== '$$') return false;
  if (silent) return true;

  let body = '';
  let nextLine = startLine;
  const first = state.src.slice(pos + 2, max).trim();
  if (first.endsWith('$$') && first.length >= 2) {
    body = first.slice(0, -2).trim();
  } else {
    body = first;
    let closed = false;
    for (nextLine = startLine + 1; nextLine < endLine; nextLine += 1) {
      const lineStart = state.bMarks[nextLine] + state.tShift[nextLine];
      const lineEnd = state.eMarks[nextLine];
      const line = state.src.slice(lineStart, lineEnd);
      const close = line.indexOf('$$');
      if (close >= 0) {
        body += `\n${line.slice(0, close)}`;
        closed = true;
        break;
      }
      body += `\n${line}`;
    }
    if (!closed) return false;
  }

  const token = state.push('math_block', 'math_block', 0);
  token.block = true;
  token.content = body.trim();
  token.map = [startLine, nextLine + 1];
  state.line = nextLine + 1;
  return true;
}

function scriptRule(marker: string, openType: string, closeType: string) {
  return (state: any, silent: boolean): boolean => {
    const start = state.pos;
    if (start >= state.posMax || state.src[start] !== marker) return false;
    if (marker === '~' && start + 1 < state.posMax && state.src[start + 1] === '~') return false;
    if (marker === '^' && start + 1 < state.posMax && state.src[start + 1] === '^') return false;

    let end = start + 1;
    while (end < state.posMax) {
      const code = state.src.charCodeAt(end);
      if (code === 0x5c) {
        end += 2;
        continue;
      }
      if (state.src[end] === marker) break;
      if (code === 0x0a) return false;
      end += 1;
    }
    if (end >= state.posMax || state.src[end] !== marker) return false;
    const content = state.src.slice(start + 1, end);
    if (!content || !content.trim()) return false;
    if (marker === '~' && end + 1 < state.posMax && state.src[end + 1] === '~') return false;

    if (!silent) {
      const open = state.push(openType, marker === '^' ? 'sup' : 'sub', 1);
      open.markup = marker;
      const text = state.push('text', '', 0);
      text.content = content;
      const close = state.push(closeType, marker === '^' ? 'sup' : 'sub', -1);
      close.markup = marker;
    }
    state.pos = end + 1;
    return true;
  };
}

md.inline.ruler.before('escape', 'math_inline', mathInlineRule);
md.inline.ruler.before('emphasis', 'superscript', scriptRule('^', 'sup_open', 'sup_close'));
md.inline.ruler.before('emphasis', 'subscript', scriptRule('~', 'sub_open', 'sub_close'));
md.block.ruler.before('fence', 'math_block', mathBlockRule);

const ALIGN_RE = /^\s*<!--\s*align\s*:\s*(left|center|right|justify)\s*-->\s*$/i;

function attr(token: any, name: string): string | null {
  if (!token.attrs) return null;
  const found = token.attrs.find((entry: [string, string]) => entry[0] === name);
  return found ? found[1] : null;
}

function parseInline(children: any[]): PMNode[] {
  const out: PMNode[] = [];
  const marks: Mark[] = [];

  const popMark = (type: string) => {
    for (let i = marks.length - 1; i >= 0; i -= 1) {
      if (marks[i].type.name === type) {
        marks.splice(i, 1);
        return;
      }
    }
  };

  for (const token of children || []) {
    switch (token.type) {
      case 'text':
        if (token.content) out.push(schema.text(token.content, marks.slice()));
        break;
      case 'softbreak':
        out.push(schema.text(' ', marks.slice()));
        break;
      case 'hardbreak':
        out.push(schema.nodes.hard_break.create(null, null, marks.slice()));
        break;
      case 'strong_open':
        marks.push(schema.marks.strong.create());
        break;
      case 'strong_close':
        popMark('strong');
        break;
      case 'em_open':
        marks.push(schema.marks.em.create());
        break;
      case 'em_close':
        popMark('em');
        break;
      case 'sup_open':
        marks.push(schema.marks.superscript.create());
        break;
      case 'sup_close':
        popMark('superscript');
        break;
      case 'sub_open':
        marks.push(schema.marks.subscript.create());
        break;
      case 'sub_close':
        popMark('subscript');
        break;
      case 'math_inline':
        out.push(schema.nodes.math_inline.create({ latex: token.content || '' }, null, marks.slice()));
        break;
      case 's_open':
        marks.push(schema.marks.strike.create());
        break;
      case 's_close':
        popMark('strike');
        break;
      case 'code_inline':
        out.push(schema.text(token.content, [...marks, schema.marks.code.create()]));
        break;
      case 'link_open': {
        const href = safeHref(attr(token, 'href'));
        if (href) {
          marks.push(
            schema.marks.link.create({
              href,
              title: attr(token, 'title') || ''
            })
          );
        }
        break;
      }
      case 'link_close':
        popMark('link');
        break;
      case 'image':
        out.push(
          schema.nodes.image.create(
            {
              src: safeImageSrc(attr(token, 'src')),
              alt: token.content || '',
              title: attr(token, 'title') || ''
            },
            null,
            marks.slice()
          )
        );
        break;
      case 'html_inline': {
        const tag = token.content.trim().toLowerCase();
        if (tag === '<sup>') marks.push(schema.marks.superscript.create());
        else if (tag === '</sup>') popMark('superscript');
        else if (tag === '<sub>') marks.push(schema.marks.subscript.create());
        else if (tag === '</sub>') popMark('subscript');
        else out.push(schema.text(token.content, marks.slice()));
        break;
      }
      default:
        if (token.content) out.push(schema.text(token.content, marks.slice()));
    }
  }
  return out;
}

export interface ParsedMarkdown {
  doc: PMNode;
  text: string;
}

export function parseMarkdown(source: string): ParsedMarkdown {
  const normalized = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  const blocks: { node: PMNode; startLine: number }[] = [];
  const stack: { type: string; content: PMNode[]; attrs: any; startLine: number }[] = [
    { type: 'doc', content: [], attrs: null, startLine: 0 }
  ];
  let pendingAlign: string | null = null;
  let pendingAlignLine: number | null = null;

  let frontMatter: { raw: string; end: number } | null = null;
  if (lines.length > 1 && lines[0].trim() === '---') {
    for (let i = 1; i < Math.min(lines.length, 400); i += 1) {
      if (/^(---|\.\.\.)\s*$/.test(lines[i])) {
        frontMatter = { raw: lines.slice(0, i + 1).join('\n'), end: i + 1 };
        break;
      }
    }
  }

  const offset = frontMatter ? frontMatter.end : 0;
  const parseText = lines.slice(offset).join('\n');

  const appendTop = (node: PMNode, startLine: number) => {
    const parent = stack[stack.length - 1];
    let finalNode = node;
    if (parent.type === 'doc' && pendingAlign && (node.type.name === 'paragraph' || node.type.name === 'heading')) {
      finalNode = node.type.create({ ...node.attrs, textAlign: pendingAlign }, node.content, node.marks);
    }
    parent.content.push(finalNode);
    if (parent.type === 'doc') {
      blocks.push({
        node: finalNode,
        startLine: pendingAlign && pendingAlignLine !== null ? Math.min(startLine, pendingAlignLine) : startLine
      });
      pendingAlign = null;
      pendingAlignLine = null;
    }
  };

  const current = () => stack[stack.length - 1];

  const closeBlock = () => {
    const ctx = stack.pop();
    if (!ctx) return;
    let node: PMNode;
    switch (ctx.type) {
      case 'paragraph':
        node = schema.nodes.paragraph.create(ctx.attrs, ctx.content.length ? ctx.content : null);
        break;
      case 'heading':
        node = schema.nodes.heading.create(ctx.attrs, ctx.content.length ? ctx.content : null);
        break;
      case 'blockquote':
        node = schema.nodes.blockquote.create(null, ctx.content.length ? ctx.content : null);
        break;
      case 'bullet_list':
        node = schema.nodes.bullet_list.create(null, ctx.content.length ? ctx.content : null);
        break;
      case 'ordered_list':
        node = schema.nodes.ordered_list.create(ctx.attrs, ctx.content.length ? ctx.content : null);
        break;
      case 'list_item':
        node = schema.nodes.list_item.create(null, ctx.content.length ? ctx.content : [schema.nodes.paragraph.create()]);
        break;
      default:
        return;
    }
    appendTop(node, offset + ctx.startLine);
  };

  let tableCtx: { rows: any[]; aligns: string[]; startLine: number; attrs: Record<string, unknown>; metaLine: number | null } | null = null;
  let currentRow: { cells: PMNode[]; header: boolean } | null = null;
  let currentCell: { inline: PMNode[]; header: boolean; align: string } | null = null;
  let inTableHead = false;
  let pendingTableAttrs: Record<string, unknown> | null = null;
  let pendingTableLine: number | null = null;

  if (frontMatter) {
    const node = schema.nodes.front_matter.create({ raw: frontMatter.raw });
    appendTop(node, 0);
    pendingAlign = null;
  }

  for (const token of md.parse(parseText, {}) as any[]) {
    const tokenLine = token.map ? token.map[0] : 0;
    const absLine = offset + tokenLine;
    const tableFlow = token.type === 'html_block' || token.type.startsWith('table_') || token.type.startsWith('thead_') ||
      token.type.startsWith('tbody_') || token.type.startsWith('tr_') || token.type.startsWith('th_') || token.type.startsWith('td_');
    if (!tableFlow) {
      pendingTableAttrs = null;
      pendingTableLine = null;
    }

    switch (token.type) {
      case 'paragraph_open':
        stack.push({ type: 'paragraph', content: [], attrs: {}, startLine: tokenLine });
        break;
      case 'paragraph_close':
        closeBlock();
        break;
      case 'heading_open':
        stack.push({
          type: 'heading',
          content: [],
          attrs: { level: Number(token.tag.slice(1)) || 1 },
          startLine: tokenLine
        });
        break;
      case 'heading_close':
        closeBlock();
        break;
      case 'blockquote_open':
        stack.push({ type: 'blockquote', content: [], attrs: {}, startLine: tokenLine });
        break;
      case 'blockquote_close':
        closeBlock();
        break;
      case 'bullet_list_open':
        stack.push({ type: 'bullet_list', content: [], attrs: {}, startLine: tokenLine });
        break;
      case 'bullet_list_close':
        closeBlock();
        break;
      case 'ordered_list_open':
        stack.push({
          type: 'ordered_list',
          content: [],
          attrs: { order: Number(attr(token, 'start')) || 1 },
          startLine: tokenLine
        });
        break;
      case 'ordered_list_close':
        closeBlock();
        break;
      case 'list_item_open':
        stack.push({ type: 'list_item', content: [], attrs: {}, startLine: tokenLine });
        break;
      case 'list_item_close':
        closeBlock();
        break;
      case 'inline': {
        if (currentCell) {
          currentCell.inline.push(...parseInline(token.children || []));
        } else {
          current().content.push(...parseInline(token.children || []));
        }
        break;
      }
      case 'math_block': {
        appendTop(schema.nodes.math_block.create({ latex: token.content || '' }), absLine);
        break;
      }
      case 'code_block':
      case 'fence': {
        const language = token.type === 'fence' ? (token.info || '').trim().split(/\s+/)[0] : '';
        const node = schema.nodes.code_block.create(
          { language },
          token.content ? schema.text(token.content) : null
        );
        appendTop(node, absLine);
        break;
      }
      case 'hr': {
        appendTop(schema.nodes.horizontal_rule.create(), absLine);
        break;
      }
      case 'html_block': {
        const content = (token.content || '').trim();
        const tableAttrs = parseTableMetaComment(content);
        if (tableAttrs) {
          pendingTableAttrs = tableAttrs;
          pendingTableLine = absLine;
          break;
        }
        const match = content.match(ALIGN_RE);
        if (match) {
          pendingAlign = match[1].toLowerCase();
          pendingAlignLine = absLine;
        } else {
          appendTop(schema.nodes.raw_html.create({ raw: token.content || '' }), absLine);
        }
        break;
      }
      case 'table_open':
        tableCtx = {
          rows: [],
          aligns: [],
          startLine: absLine,
          attrs: pendingTableAttrs || {},
          metaLine: pendingTableLine
        };
        pendingTableAttrs = null;
        pendingTableLine = null;
        break;
      case 'thead_open':
        inTableHead = true;
        break;
      case 'thead_close':
        inTableHead = false;
        break;
      case 'tbody_open':
        inTableHead = false;
        break;
      case 'tr_open':
        currentRow = { cells: [], header: inTableHead };
        break;
      case 'th_open':
      case 'td_open': {
        const header = token.type === 'th_open';
        const style = attr(token, 'style') || '';
        const match = style.match(/text-align\s*:\s*(left|center|right)/i);
        const align = match ? match[1].toLowerCase() : 'left';
        currentCell = { inline: [], header, align };
        break;
      }
      case 'th_close':
      case 'td_close': {
        if (currentCell && currentRow) {
          const paragraph = schema.nodes.paragraph.create(null, currentCell.inline.length ? currentCell.inline : null);
          const cellType = currentCell.header ? schema.nodes.table_header : schema.nodes.table_cell;
          const cell = cellType.create({ align: currentCell.align }, paragraph);
          const colIndex = currentRow.cells.length;
          if (currentCell.header && tableCtx) tableCtx.aligns[colIndex] = currentCell.align;
          currentRow.cells.push(cell);
        }
        currentCell = null;
        break;
      }
      case 'tr_close': {
        if (currentRow) {
          const cells = currentRow.cells.map((cell, index) => {
            if (cell.type.name === 'table_header') return cell;
            const align = tableCtx?.aligns[index] || 'left';
            return cell.type.create({ ...cell.attrs, align }, cell.content, cell.marks);
          });
          const row = schema.nodes.table_row.create(null, cells);
          tableCtx?.rows.push(row);
        }
        currentRow = null;
        break;
      }
      case 'table_close': {
        if (tableCtx && tableCtx.rows.length) {
          const table = schema.nodes.table.create(normalizeTableAttrs(tableCtx.attrs), tableCtx.rows);
          appendTop(table, tableCtx.metaLine !== null ? Math.min(tableCtx.startLine, tableCtx.metaLine) : tableCtx.startLine);
        }
        tableCtx = null;
        pendingTableAttrs = null;
        pendingTableLine = null;
        break;
      }
      default:
        break;
    }
  }

  while (stack.length > 1) closeBlock();

  let docNodes = stack[0].content;
  if (!docNodes.length) {
    docNodes = [schema.nodes.paragraph.create()];
    blocks.push({ node: docNodes[0], startLine: 0 });
  }

  const doc = schema.nodes.doc.create(null, docNodes);

  // Compute per-block raw slices and snapshots for byte-faithful save.
  for (let i = 0; i < blocks.length; i += 1) {
    const start = blocks[i].startLine;
    const end = i + 1 < blocks.length ? blocks[i + 1].startLine : lines.length;
    const raw = lines.slice(start, Math.max(start, end)).join('\n');
    blockMeta.set(blocks[i].node as unknown as object, {
      raw,
      snapshot: JSON.stringify(blocks[i].node.toJSON())
    });
  }

  return { doc, text: normalized };
}

function escapeText(text: string, inTable = false): string {
  let out = text
    .replace(/\\/g, '\\\\')
    .replace(/([`*_[\]<>~^$])/g, '\\$1');
  if (inTable) out = out.replace(/\|/g, '\\|');
  out = out.replace(/^([#>+-])/, '\\$1').replace(/^(\d+)([.)])/, '$1\\$2');
  return out;
}

function applyMarks(text: string, marks: readonly Mark[], inTable = false): string {
  const hasCode = marks.some((mark) => mark.type.name === 'code');
  let out: string;
  if (hasCode) {
    const longest = Math.max(0, ...(text.match(/`+/g) || []).map((run) => run.length));
    const fence = '`'.repeat(Math.max(1, longest + 1));
    out = `${fence}${text}${fence}`;
  } else {
    out = escapeText(text, inTable);
  }

  if (marks.some((mark) => mark.type.name === 'em')) out = `*${out}*`;
  if (marks.some((mark) => mark.type.name === 'strong')) out = `**${out}**`;
  if (marks.some((mark) => mark.type.name === 'strike')) out = `~~${out}~~`;
  if (marks.some((mark) => mark.type.name === 'superscript')) out = `^${out}^`;
  if (marks.some((mark) => mark.type.name === 'subscript')) out = `~${out}~`;

  const link = marks.find((mark) => mark.type.name === 'link');
  if (link) {
    const href = String(link.attrs.href || '').replace(/[()]/g, '\\$&');
    const title = link.attrs.title ? ` "${String(link.attrs.title).replace(/"/g, '\\"')}"` : '';
    out = `[${out}](${href}${title})`;
  }
  return out;
}

function serializeInline(node: PMNode, inTable = false): string {
  let out = '';
  node.forEach((child) => {
    if (child.isText) {
      out += applyMarks(child.text || '', child.marks, inTable);
    } else if (child.type.name === 'hard_break') {
      out += '\\\n';
    } else if (child.type.name === 'image') {
      const alt = escapeText(String(child.attrs.alt || ''), inTable);
      let src = String(child.attrs.src || '');
      if (/\s/.test(src)) src = `<${src}>`;
      const title = child.attrs.title ? ` "${String(child.attrs.title).replace(/"/g, '\\"')}"` : '';
      out += `![${alt}](${src}${title})`;
    } else if (child.type.name === 'math_inline') {
      out += `$${String(child.attrs.latex || '')}$`;
    } else if (child.isInline) {
      out += child.textContent;
    }
  });
  return out;
}

function alignPrefix(node: PMNode): string {
  const align = node.attrs.textAlign as string | null;
  return align && align !== 'left' ? `<!-- align:${align} -->\n` : '';
}

function serializeListItem(item: PMNode, marker: string): string {
  const children = item.content.content;
  const lines: string[] = [];
  let firstDone = false;
  for (const child of children) {
    if (!firstDone && child.type.name === 'paragraph') {
      lines.push(marker + serializeInline(child));
      firstDone = true;
    } else if (child.type.name === 'paragraph') {
      const text = serializeInline(child);
      lines.push(`  ${text}`);
    } else {
      const nested = serializeBlock(child).trimEnd();
      for (const line of nested.split('\n')) lines.push(`  ${line}`);
    }
  }
  if (!lines.length) lines.push(marker.trimEnd());
  return lines.join('\n');
}

function serializeBlock(node: PMNode): string {
  switch (node.type.name) {
    case 'paragraph':
      return `${alignPrefix(node)}${serializeInline(node)}\n\n`;
    case 'heading':
      return `${alignPrefix(node)}${'#'.repeat(Number(node.attrs.level) || 1)} ${serializeInline(node)}\n\n`;
    case 'blockquote': {
      const inner = node.content.content.map(serializeBlock).join('').replace(/\n+$/, '');
      const quoted = inner.split('\n').map((line) => (line ? `> ${line}` : '>')).join('\n');
      return `${quoted}\n\n`;
    }
    case 'bullet_list': {
      const items: string[] = [];
      node.forEach((item) => items.push(serializeListItem(item, '- ')));
      return `${items.join('\n')}\n\n`;
    }
    case 'ordered_list': {
      let n = Number(node.attrs.order) || 1;
      const items: string[] = [];
      node.forEach((item) => {
        items.push(serializeListItem(item, `${n}. `));
        n += 1;
      });
      return `${items.join('\n')}\n\n`;
    }
    case 'code_block': {
      const content = node.textContent;
      const longest = Math.max(0, ...(content.match(/`+/g) || []).map((run) => run.length));
      const fence = '`'.repeat(Math.max(3, longest + 1));
      const language = node.attrs.language ? String(node.attrs.language) : '';
      const body = content.endsWith('\n') || content.length === 0 ? content : `${content}\n`;
      return `${fence}${language}\n${body}${fence}\n\n`;
    }
    case 'math_block':
      return `$$\n${String(node.attrs.latex || '')}\n$$\n\n`;
    case 'table': {
      const rows = node.content.content;
      if (!rows.length) return '';
      const first = rows[0];
      const aligns = first.content.content.map((cell) => String(cell.attrs.align || 'left'));
      const cellText = (cell: PMNode) => {
        const paragraphs: string[] = [];
        cell.forEach((child) => {
          if (child.type.name === 'paragraph') paragraphs.push(serializeInline(child, true));
          else paragraphs.push(serializeInline(child, true));
        });
        return paragraphs.join('<br>');
      };
      const renderRow = (row: PMNode) =>
        `| ${row.content.content.map((cell) => cellText(cell)).join(' | ')} |`;
      const sep = aligns
        .map((align) => (align === 'center' ? ':---:' : align === 'right' ? '---:' : '---'))
        .join(' | ');
      const meta = tableMetaComment(node.attrs).trimEnd();
      const lines = meta
        ? [meta, '', renderRow(first), `| ${sep} |`]
        : [renderRow(first), `| ${sep} |`];
      for (let i = 1; i < rows.length; i += 1) lines.push(renderRow(rows[i]));
      return `${lines.join('\n')}\n\n`;
    }
    case 'horizontal_rule':
      return '---\n\n';
    case 'front_matter':
      return `${node.attrs.raw || ''}\n\n`;
    case 'raw_html':
      return `${node.attrs.raw || ''}\n\n`;
    default:
      if (node.isTextblock) return `${serializeInline(node)}\n\n`;
      return `${node.textContent}\n\n`;
  }
}

export function serializeDoc(doc: PMNode, originalText: string): string {
  const parts: string[] = [];
  let allClean = true;
  doc.forEach((node) => {
    const info = blockMeta.get(node as unknown as object);
    const snapshot = JSON.stringify(node.toJSON());
    if (info && info.snapshot === snapshot) {
      parts.push(info.raw);
    } else {
      allClean = false;
      parts.push(serializeBlock(node));
    }
  });

  let out = parts.join('');
  if (allClean) return out;

  if (originalText.endsWith('\n')) {
    out = out.replace(/\n+$/, '\n');
  } else {
    out = out.replace(/\n+$/, '');
  }
  return out;
}

export { serializeBlock };
