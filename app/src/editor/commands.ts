import { EditorState, Transaction, TextSelection, Selection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { setBlockType, toggleMark, wrapIn } from 'prosemirror-commands';
import { wrapInList, liftListItem, sinkListItem } from 'prosemirror-schema-list';
import { addColumnAfter, addColumnBefore, addRowAfter, addRowBefore, deleteColumn, deleteRow, deleteTable, isInTable, selectedRect, TableMap, CellSelection } from 'prosemirror-tables';
import { schema } from './schema';
import { safeHref, safeImageSrc } from './url';
import { normalizeTableAttrs, type TableAttrs, type TableStyle } from './tableStyle';

type Command = (state: EditorState, dispatch?: (tr: Transaction) => void, view?: EditorView) => boolean;

export function run(view: EditorView | null, command: Command): boolean {
  if (!view) return false;
  const ok = command(view.state, view.dispatch, view);
  if (ok) view.focus();
  return ok;
}

export function toggleStrong(view: EditorView | null) {
  return run(view, toggleMark(schema.marks.strong));
}

export function toggleEm(view: EditorView | null) {
  return run(view, toggleMark(schema.marks.em));
}

export function toggleStrike(view: EditorView | null) {
  return run(view, toggleMark(schema.marks.strike));
}

export function toggleCode(view: EditorView | null) {
  return run(view, toggleMark(schema.marks.code));
}

export function toggleSuperscript(view: EditorView | null) {
  return run(view, toggleMark(schema.marks.superscript));
}

export function toggleSubscript(view: EditorView | null) {
  return run(view, toggleMark(schema.marks.subscript));
}

export function setHeading(view: EditorView | null, level: number) {
  return run(view, setBlockType(schema.nodes.heading, { level }));
}

export function setParagraph(view: EditorView | null) {
  return run(view, setBlockType(schema.nodes.paragraph));
}

function listAncestor(state: EditorState): { depth: number; name: string } | null {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const name = $from.node(depth).type.name;
    if (name === 'bullet_list' || name === 'ordered_list') return { depth, name };
  }
  return null;
}

function toggleList(view: EditorView | null, target: 'bullet_list' | 'ordered_list') {
  if (!view) return;
  const ancestor = listAncestor(view.state);
  if (!ancestor) {
    run(view, wrapInList(schema.nodes[target]));
    return;
  }
  if (ancestor.name === target) {
    run(view, liftListItem(schema.nodes.list_item));
    return;
  }
  const { $from } = view.state.selection;
  const pos = $from.before(ancestor.depth);
  const node = $from.node(ancestor.depth);
  if (!node) return;
  const tr = view.state.tr.setNodeMarkup(
    pos,
    schema.nodes[target],
    target === 'ordered_list' ? { order: 1 } : null
  );
  view.dispatch(tr);
  view.focus();
}

export function toggleBulletList(view: EditorView | null) {
  toggleList(view, 'bullet_list');
}

export function toggleOrderedList(view: EditorView | null) {
  toggleList(view, 'ordered_list');
}

export function indentList(view: EditorView | null) {
  run(view, sinkListItem(schema.nodes.list_item));
}

export function outdentList(view: EditorView | null) {
  run(view, liftListItem(schema.nodes.list_item));
}

export function toggleQuote(view: EditorView | null) {
  if (!view) return;
  const { state } = view;
  let quoteDepth = -1;
  for (let depth = state.selection.$from.depth; depth > 0; depth -= 1) {
    if (state.selection.$from.node(depth).type.name === 'blockquote') {
      quoteDepth = depth;
      break;
    }
  }
  if (quoteDepth > 0) {
    const pos = state.selection.$from.before(quoteDepth);
    const node = state.doc.nodeAt(pos);
    if (node && node.type.name === 'blockquote') {
      const tr = state.tr.replaceWith(pos, pos + node.nodeSize, node.content.content.map((child) => child));
      view.dispatch(tr);
      view.focus();
    }
  } else {
    run(view, wrapIn(schema.nodes.blockquote));
  }
}

export function setCodeBlock(view: EditorView | null) {
  run(view, setBlockType(schema.nodes.code_block));
}

export function setTextAlign(view: EditorView | null, align: 'left' | 'center' | 'right' | 'justify') {
  if (!view) return;
  const { state } = view;
  const { from, to, empty } = state.selection;
  const tr = state.tr;
  let changed = false;

  const apply = (node: any, pos: number) => {
    if (node.type.name !== 'paragraph' && node.type.name !== 'heading') return;
    if (node.attrs.textAlign === align) return;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, textAlign: align });
    changed = true;
  };

  if (empty) {
    const $from = state.selection.$from;
    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const node = $from.node(depth);
      if (node.type.name === 'paragraph' || node.type.name === 'heading') {
        apply(node, $from.before(depth));
        break;
      }
    }
  } else {
    state.doc.nodesBetween(from, to, (node, pos) => {
      apply(node, pos);
    });
  }

  if (changed) {
    view.dispatch(tr);
    view.focus();
  }
}

function makeCell(type: 'table_header' | 'table_cell', align = 'left') {
  return schema.nodes[type].create(
    { align },
    schema.nodes.paragraph.create()
  );
}

export function insertTable(view: EditorView | null, rows = 3, cols = 3, tableStyle: TableStyle = 'grid') {
  if (!view) return;
  const { state } = view;
  const $from = state.selection.$from;
  let depth = $from.depth;
  while (depth > 1) depth -= 1;
  const pos = depth > 0 ? $from.before(depth) + $from.node(depth).nodeSize : state.selection.to;
  const tableRows = [];
  for (let r = 0; r < Math.max(1, rows); r += 1) {
    const cells = [];
    for (let c = 0; c < Math.max(1, cols); c += 1) {
      cells.push(makeCell(r === 0 ? 'table_header' : 'table_cell'));
    }
    tableRows.push(schema.nodes.table_row.create(null, cells));
  }
  const table = schema.nodes.table.create(normalizeTableAttrs({ tableStyle }), tableRows);
  const tr = state.tr.insert(pos, table);
  const firstCellText = pos + 4;
  try {
    tr.setSelection(TextSelection.near(tr.doc.resolve(firstCellText)));
  } catch {
    // Selection fallback: keep cursor where it was.
  }
  view.dispatch(tr);
  view.focus();
}

interface TableContext {
  table: any;
  tablePos: number;
  tableDepth: number;
  cellDepth: number;
}

function findTableContext(state: EditorState): TableContext | null {
  const { $from } = state.selection;
  let tableDepth = -1;
  let cellDepth = -1;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const role = $from.node(depth).type.spec.tableRole;
    if (role === 'cell' || role === 'header_cell') cellDepth = depth;
    if (role === 'table') {
      tableDepth = depth;
      break;
    }
  }
  if (tableDepth < 0) return null;
  return {
    table: $from.node(tableDepth),
    tablePos: $from.before(tableDepth),
    tableDepth,
    cellDepth
  };
}

export interface TableState extends TableAttrs {
  rows: number;
  cols: number;
  rowIndex: number;
}

export function getTableState(view: EditorView | null): TableState | null {
  if (!view) return null;
  const ctx = findTableContext(view.state);
  if (!ctx) return null;
  const map = TableMap.get(ctx.table);
  const rect = selectedRect(view.state);
  return {
    rows: map.height,
    cols: map.width,
    rowIndex: rect.top,
    ...normalizeTableAttrs(ctx.table.attrs)
  };
}

export function addRow(view: EditorView | null) {
  run(view, addRowAfter);
}

export function addRowAbove(view: EditorView | null) {
  run(view, addRowBefore);
}

export function addRowBelow(view: EditorView | null) {
  run(view, addRowAfter);
}

export function addColumn(view: EditorView | null) {
  run(view, addColumnAfter);
}

export function addColumnLeft(view: EditorView | null) {
  run(view, addColumnBefore);
}

export function addColumnRight(view: EditorView | null) {
  run(view, addColumnAfter);
}

export function removeRow(view: EditorView | null) {
  run(view, deleteRow);
}

export function removeColumn(view: EditorView | null) {
  run(view, deleteColumn);
}

export function removeTable(view: EditorView | null) {
  run(view, deleteTable);
}

export function inTable(view: EditorView | null) {
  return view ? isInTable(view.state) : false;
}

export function setTableAttrs(view: EditorView | null, attrs: Partial<TableAttrs>) {
  if (!view) return;
  const ctx = findTableContext(view.state);
  if (!ctx) return;
  const next = normalizeTableAttrs({ ...ctx.table.attrs, ...attrs });
  const same = next.tableStyle === ctx.table.attrs.tableStyle &&
    next.tableAlign === ctx.table.attrs.tableAlign &&
    next.tableWidth === ctx.table.attrs.tableWidth;
  if (same) return;
  const tr = view.state.tr.setNodeMarkup(ctx.tablePos, undefined, next);
  view.dispatch(tr);
  view.focus();
}

export type TableSelectionKind = 'row' | 'column' | 'table';

export function selectTable(view: EditorView | null, kind: TableSelectionKind) {
  if (!view) return;
  const { state } = view;
  const ctx = findTableContext(state);
  if (!ctx) return;
  const map = TableMap.get(ctx.table);
  const rect = selectedRect(state);
  const tableStart = ctx.tablePos + 1;
  const cellAt = (row: number, col: number) =>
    state.doc.resolve(tableStart + map.positionAt(row, Math.max(0, Math.min(col, map.width - 1)), ctx.table));
  let selection: Selection;
  try {
    if (kind === 'row') {
      selection = CellSelection.rowSelection(cellAt(rect.top, 0));
    } else if (kind === 'column') {
      selection = CellSelection.colSelection(cellAt(0, rect.left), cellAt(map.height - 1, rect.left));
    } else {
      selection = CellSelection.create(
        state.doc,
        tableStart + map.positionAt(0, 0, ctx.table),
        tableStart + map.positionAt(map.height - 1, map.width - 1, ctx.table)
      );
    }
  } catch {
    return;
  }
  view.dispatch(state.tr.setSelection(selection).scrollIntoView());
  view.focus();
}

function sortValue(value: string): number | null {
  const normalized = value.replace(/[,\s]/g, '').replace(/%$/, '');
  if (!normalized) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

export function sortTableByColumn(view: EditorView | null, direction: 'asc' | 'desc') {
  if (!view) return;
  const { state } = view;
  const ctx = findTableContext(state);
  if (!ctx) return;
  const table = ctx.table;
  const map = TableMap.get(table);
  const rect = selectedRect(state);
  const column = Math.max(0, Math.min(rect.left, map.width - 1));
  const header = table.content.firstChild;
  if (!header || table.childCount < 2) return;

  const rows = table.content.content.slice(1) as any[];
  const cellText = (row: any) => {
    const index = Math.min(column, Math.max(0, row.childCount - 1));
    return row.child(index).textContent.trim();
  };
  const sorted = [...rows].sort((a, b) => {
    const left = cellText(a);
    const right = cellText(b);
    const leftNumber = sortValue(left);
    const rightNumber = sortValue(right);
    const result = leftNumber !== null && rightNumber !== null
      ? leftNumber - rightNumber
      : left.localeCompare(right);
    return direction === 'asc' ? result : -result;
  });

  const nextTable = table.type.create(table.attrs, [header, ...sorted]);
  const tr = state.tr.replaceWith(ctx.tablePos, ctx.tablePos + table.nodeSize, nextTable);
  try {
    const firstBodyCell = ctx.tablePos + header.nodeSize + 3;
    tr.setSelection(TextSelection.near(tr.doc.resolve(firstBodyCell)));
  } catch {
    // Keep the current selection if the sorted table cannot be focused.
  }
  tr.scrollIntoView();
  view.dispatch(tr);
  view.focus();
}

export function setTableColumnAlign(view: EditorView | null, align: 'left' | 'center' | 'right') {
  if (!view) return;
  const { state } = view;
  const { $from } = state.selection;

  let tableDepth = -1;
  let cellDepth = -1;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const name = $from.node(depth).type.name;
    if (name === 'table_cell' || name === 'table_header') cellDepth = depth;
    if (name === 'table') {
      tableDepth = depth;
      break;
    }
  }
  if (tableDepth < 0 || cellDepth < 0) return;

  const tableNode = $from.node(tableDepth);
  const tablePos = $from.before(tableDepth);
  const columnIndex = $from.index(cellDepth - 1);
  const tr = state.tr;
  let changed = false;

  let rowOffset = 0;
  tableNode.forEach((row) => {
    let cellOffset = 0;
    row.forEach((cell, _offset, cellIndex) => {
      if (cellIndex === columnIndex) {
        const cellPos = tablePos + 1 + rowOffset + 1 + cellOffset;
        if (cell.attrs.align !== align) {
          tr.setNodeMarkup(cellPos, undefined, { ...cell.attrs, align });
          changed = true;
        }
      }
      cellOffset += cell.nodeSize;
    });
    rowOffset += row.nodeSize;
  });

  if (changed) {
    view.dispatch(tr);
    view.focus();
  }
}

export function currentAlign(view: EditorView | null): string {
  if (!view) return 'left';
  const { $from } = view.state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name === 'paragraph' || node.type.name === 'heading') {
      return (node.attrs.textAlign as string) || 'left';
    }
  }
  return 'left';
}

export function insertLink(view: EditorView | null, href: string, text?: string): boolean {
  if (!view) return false;
  const safe = safeHref(href);
  if (!safe) return false;
  const { state } = view;
  const { from, to, empty } = state.selection;
  const mark = schema.marks.link.create({ href: safe });
  if (empty) {
    const content = text || safe;
    const tr = state.tr.insertText(content, from, to);
    tr.addMark(from, from + content.length, mark);
    view.dispatch(tr);
  } else {
    view.dispatch(state.tr.addMark(from, to, mark));
  }
  view.focus();
  return true;
}

export function insertImage(view: EditorView | null, src: string, alt = ''): boolean {
  if (!view) return false;
  const safe = safeImageSrc(src);
  if (!safe) return false;
  const node = schema.nodes.image.create({ src: safe, alt });
  view.dispatch(view.state.tr.replaceSelectionWith(node));
  view.focus();
  return true;
}

export function insertRule(view: EditorView | null) {
  if (!view) return;
  const node = schema.nodes.horizontal_rule.create();
  const pos = blockInsertPosition(view.state);
  view.dispatch(view.state.tr.insert(pos, node));
  view.focus();
}

function blockInsertPosition(state: EditorState): number {
  const { $from } = state.selection;
  let depth = $from.depth;
  while (depth > 0 && !$from.node(depth).isBlock) depth -= 1;
  if (depth > 0) return $from.before(depth) + $from.node(depth).nodeSize;
  return state.selection.to;
}

export function insertMermaid(view: EditorView | null, code: string) {
  if (!view) return;
  const node = schema.nodes.code_block.create(
    { language: 'mermaid' },
    code ? schema.text(code) : null
  );
  const { state } = view;
  const pos = blockInsertPosition(state);
  const tr = state.tr.insert(pos, node);
  try {
    tr.setSelection(TextSelection.near(tr.doc.resolve(pos + 1)));
  } catch {
    // Keep the current selection if the inserted block cannot be focused.
  }
  view.dispatch(tr);
  view.focus();
}

export function insertMathInline(view: EditorView | null, latex: string) {
  if (!view || !latex.trim()) return;
  const node = schema.nodes.math_inline.create({ latex: latex.trim() });
  view.dispatch(view.state.tr.replaceSelectionWith(node));
  view.focus();
}

export function insertMathBlock(view: EditorView | null, latex: string) {
  if (!view || !latex.trim()) return;
  const node = schema.nodes.math_block.create({ latex: latex.trim() });
  const { state } = view;
  const pos = blockInsertPosition(state);
  view.dispatch(state.tr.insert(pos, node));
  view.focus();
}
