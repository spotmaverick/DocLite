export type TableStyle = 'grid' | 'three-line' | 'striped' | 'compact';
export type TableAlign = 'left' | 'center' | 'right';
export type TableWidth = 'full' | 'auto';

export interface TableAttrs {
  tableStyle: TableStyle;
  tableAlign: TableAlign;
  tableWidth: TableWidth;
}

export const TABLE_STYLES: TableStyle[] = ['grid', 'three-line', 'striped', 'compact'];
export const TABLE_ALIGNS: TableAlign[] = ['left', 'center', 'right'];
export const TABLE_WIDTHS: TableWidth[] = ['full', 'auto'];

export const DEFAULT_TABLE_ATTRS: TableAttrs = {
  tableStyle: 'grid',
  tableAlign: 'left',
  tableWidth: 'full'
};

const TABLE_META_RE = /^<!--\s*doclite-table\s*:\s*(.*?)\s*-->$/i;

function isTableStyle(value: unknown): value is TableStyle {
  return typeof value === 'string' && (TABLE_STYLES as string[]).includes(value);
}

function isTableAlign(value: unknown): value is TableAlign {
  return typeof value === 'string' && (TABLE_ALIGNS as string[]).includes(value);
}

function isTableWidth(value: unknown): value is TableWidth {
  return typeof value === 'string' && (TABLE_WIDTHS as string[]).includes(value);
}

export function normalizeTableAttrs(attrs: Record<string, unknown> | null | undefined): TableAttrs {
  const value = attrs || {};
  return {
    tableStyle: isTableStyle(value.tableStyle) ? value.tableStyle : DEFAULT_TABLE_ATTRS.tableStyle,
    tableAlign: isTableAlign(value.tableAlign) ? value.tableAlign : DEFAULT_TABLE_ATTRS.tableAlign,
    tableWidth: isTableWidth(value.tableWidth) ? value.tableWidth : DEFAULT_TABLE_ATTRS.tableWidth
  };
}

export function tableClasses(attrs: Record<string, unknown> | null | undefined): string {
  const value = normalizeTableAttrs(attrs);
  return [
    'doc-table',
    `table-style-${value.tableStyle}`,
    `table-align-${value.tableAlign}`,
    `table-width-${value.tableWidth}`
  ].join(' ');
}

export function parseTableMetaComment(content: string): TableAttrs | null {
  const match = content.trim().match(TABLE_META_RE);
  if (!match) return null;
  const attrs: Record<string, string> = {};
  for (const part of match[1].split(/[;,]/)) {
    const [rawKey, rawValue] = part.split('=').map((item) => item.trim());
    if (!rawKey || !rawValue) continue;
    const key = rawKey.toLowerCase().replace(/-/g, '');
    if (key === 'style' || key === 'tablestyle') attrs.tableStyle = rawValue.toLowerCase();
    if (key === 'align' || key === 'tablealign') attrs.tableAlign = rawValue.toLowerCase();
    if (key === 'width' || key === 'tablewidth') attrs.tableWidth = rawValue.toLowerCase();
  }
  return normalizeTableAttrs(attrs);
}

export function tableMetaComment(attrs: Record<string, unknown> | null | undefined): string {
  const value = normalizeTableAttrs(attrs);
  const parts: string[] = [];
  if (value.tableStyle !== DEFAULT_TABLE_ATTRS.tableStyle) parts.push(`style=${value.tableStyle}`);
  if (value.tableAlign !== DEFAULT_TABLE_ATTRS.tableAlign) parts.push(`align=${value.tableAlign}`);
  if (value.tableWidth !== DEFAULT_TABLE_ATTRS.tableWidth) parts.push(`width=${value.tableWidth}`);
  return parts.length ? `<!-- doclite-table: ${parts.join('; ')} -->\n` : '';
}

export function isDefaultTableAttrs(attrs: Record<string, unknown> | null | undefined): boolean {
  return tableMetaComment(attrs) === '';
}
