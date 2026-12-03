import type { ReactNode } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUp,
  ArrowUpToLine,
  MousePointer2,
  SlidersHorizontal,
  Table2,
  Trash2,
  type LucideIcon
} from 'lucide-react';
import type { Language } from '../i18n';
import type { TableStyle } from '../editor/tableStyle';
import { TABLE_STYLES } from '../editor/tableStyle';
import type { TableState, TableSelectionKind } from '../editor/commands';
import { TableStyleMini } from './TableMenu';

type Translate = (zh: string, en?: string) => string;

const STYLE_LABELS: Record<TableStyle, [string, string]> = {
  grid: ['网格', 'Grid'],
  'three-line': ['三线表', 'Three-line'],
  striped: ['斑马纹', 'Striped'],
  compact: ['紧凑', 'Compact']
};

function RibbonGroup({
  label,
  children,
  className = ''
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rgroup ${className}`}>
      <div className="rgroup-items">{children}</div>
      <div className="rgroup-label">{label}</div>
    </div>
  );
}

function RibbonButton({
  icon: Icon,
  label,
  title,
  onClick,
  disabled,
  danger
}: {
  icon: LucideIcon;
  label: string;
  title: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      className={`rbtn table-ribbon-btn ${danger ? 'danger' : ''}`}
      title={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <Icon size={18} strokeWidth={1.8} />
      <span>{label}</span>
    </button>
  );
}

export function TableRibbon({
  state,
  language,
  t,
  onAddRowAbove,
  onAddRowBelow,
  onAddColumnLeft,
  onAddColumnRight,
  onDeleteRow,
  onDeleteColumn,
  onDeleteTable,
  onAlignColumn,
  onSort,
  onSelect,
  onStyle,
  onOpenProperties
}: {
  state: TableState;
  language: Language;
  t: Translate;
  onAddRowAbove: () => void;
  onAddRowBelow: () => void;
  onAddColumnLeft: () => void;
  onAddColumnRight: () => void;
  onDeleteRow: () => void;
  onDeleteColumn: () => void;
  onDeleteTable: () => void;
  onAlignColumn: (align: 'left' | 'center' | 'right') => void;
  onSort: (direction: 'asc' | 'desc') => void;
  onSelect: (kind: TableSelectionKind) => void;
  onStyle: (style: TableStyle) => void;
  onOpenProperties: () => void;
}) {
  return (
    <>
      <RibbonGroup label={t('表格', 'Table')} className="table-ribbon-meta">
        <div className="table-ribbon-size-card">
          <span className="table-ribbon-size-icon"><Table2 size={19} strokeWidth={1.7} /></span>
          <strong>{state.rows} × {state.cols}</strong>
          <span>{t('当前表格', 'Current table')}</span>
        </div>
        <RibbonButton
          icon={SlidersHorizontal}
          label={t('表格属性', 'Table properties')}
          title={t('打开表格属性', 'Open table properties')}
          onClick={onOpenProperties}
        />
        <RibbonButton
          icon={Trash2}
          label={t('删除表格', 'Delete table')}
          title={t('删除整个表格', 'Delete the whole table')}
          onClick={onDeleteTable}
          danger
        />
      </RibbonGroup>

      <RibbonGroup label={t('行和列', 'Rows & columns')} className="table-ribbon-actions">
        <RibbonButton
          icon={ArrowUpToLine}
          label={t('上方行', 'Row above')}
          title={state.rowIndex === 0
            ? t('首行是表头，请在表头下方插入行', 'The first row is the header; insert below it')
            : t('在上方插入行', 'Insert row above')}
          disabled={state.rowIndex === 0}
          onClick={onAddRowAbove}
        />
        <RibbonButton
          icon={ArrowDownToLine}
          label={t('下方行', 'Row below')}
          title={t('在下方插入行', 'Insert row below')}
          onClick={onAddRowBelow}
        />
        <RibbonButton
          icon={Trash2}
          label={t('删除行', 'Delete row')}
          title={t('删除当前行', 'Delete current row')}
          onClick={onDeleteRow}
        />
        <RibbonButton
          icon={ArrowLeftToLine}
          label={t('左侧列', 'Column left')}
          title={t('在左侧插入列', 'Insert column left')}
          onClick={onAddColumnLeft}
        />
        <RibbonButton
          icon={ArrowRightToLine}
          label={t('右侧列', 'Column right')}
          title={t('在右侧插入列', 'Insert column right')}
          onClick={onAddColumnRight}
        />
        <RibbonButton
          icon={Trash2}
          label={t('删除列', 'Delete column')}
          title={t('删除当前列', 'Delete current column')}
          onClick={onDeleteColumn}
        />
      </RibbonGroup>

      <RibbonGroup label={t('对齐方式', 'Alignment')} className="table-ribbon-compact">
        <RibbonButton
          icon={AlignLeft}
          label={t('左对齐', 'Align left')}
          title={t('整列左对齐', 'Align column left')}
          onClick={() => onAlignColumn('left')}
        />
        <RibbonButton
          icon={AlignCenter}
          label={t('居中', 'Center')}
          title={t('整列居中', 'Align column center')}
          onClick={() => onAlignColumn('center')}
        />
        <RibbonButton
          icon={AlignRight}
          label={t('右对齐', 'Align right')}
          title={t('整列右对齐', 'Align column right')}
          onClick={() => onAlignColumn('right')}
        />
      </RibbonGroup>

      <RibbonGroup label={t('数据', 'Data')} className="table-ribbon-compact">
        <RibbonButton
          icon={ArrowUp}
          label={t('升序', 'Ascending')}
          title={t('按当前列升序排列', 'Sort current column ascending')}
          onClick={() => onSort('asc')}
        />
        <RibbonButton
          icon={ArrowDown}
          label={t('降序', 'Descending')}
          title={t('按当前列降序排列', 'Sort current column descending')}
          onClick={() => onSort('desc')}
        />
      </RibbonGroup>

      <RibbonGroup label={t('选择', 'Select')} className="table-ribbon-compact">
        <RibbonButton
          icon={MousePointer2}
          label={t('选择行', 'Select row')}
          title={t('选择当前行', 'Select current row')}
          onClick={() => onSelect('row')}
        />
        <RibbonButton
          icon={MousePointer2}
          label={t('选择列', 'Select column')}
          title={t('选择当前列', 'Select current column')}
          onClick={() => onSelect('column')}
        />
        <RibbonButton
          icon={MousePointer2}
          label={t('整张表格', 'Whole table')}
          title={t('选择整张表格', 'Select the whole table')}
          onClick={() => onSelect('table')}
        />
      </RibbonGroup>

      <RibbonGroup label={t('表格样式', 'Table styles')} className="table-ribbon-styles-group">
        {TABLE_STYLES.map((key) => {
          const label = STYLE_LABELS[key][language === 'en' ? 1 : 0];
          const active = state.tableStyle === key;
          return (
            <button
              key={key}
              type="button"
              className={`table-ribbon-style ${active ? 'active' : ''}`}
              title={`${t('表格样式', 'Table style')} · ${label}`}
              aria-label={`${t('表格样式', 'Table style')} ${label}`}
              aria-pressed={active}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onStyle(key)}
            >
              <TableStyleMini style={key} />
              <span>{label}</span>
            </button>
          );
        })}
      </RibbonGroup>
    </>
  );
}
