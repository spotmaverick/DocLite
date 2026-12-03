import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpDown,
  ArrowUpToLine,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  MousePointer2,
  SlidersHorizontal,
  Table2,
  Trash2
} from 'lucide-react';
import type { Language } from '../i18n';
import type { TableStyle } from '../editor/tableStyle';
import { TABLE_STYLES } from '../editor/tableStyle';
import type { TableState, TableSelectionKind } from '../editor/commands';

type Translate = (zh: string, en?: string) => string;

const STYLE_LABELS: Record<TableStyle, [string, string]> = {
  grid: ['网格', 'Grid'],
  'three-line': ['三线', 'Three-line'],
  striped: ['斑马', 'Striped'],
  compact: ['紧凑', 'Compact']
};

export function TableStyleMini({ style }: { style: TableStyle }) {
  return (
    <span className={`table-style-mini mini-${style}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function TableInsertMenu({
  language,
  t,
  onInsert
}: {
  language: Language;
  t: Translate;
  onInsert: (rows: number, cols: number, style: TableStyle) => void;
}) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ left: number; top: number } | null>(null);
  const [hover, setHover] = useState({ rows: 3, cols: 3 });
  const [style, setStyle] = useState<TableStyle>('grid');
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const toggle = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const width = 286;
    setAnchor({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      top: rect.bottom + 6
    });
    setHover({ rows: 3, cols: 3 });
    setOpen((value) => !value);
  };

  const insert = (rows: number, cols: number) => {
    onInsert(rows, cols, style);
    setOpen(false);
  };

  const setSize = (key: 'rows' | 'cols', value: string) => {
    const parsed = Number.parseInt(value, 10);
    const size = Number.isFinite(parsed) ? Math.max(1, Math.min(50, parsed)) : 1;
    setHover((current) => ({ ...current, [key]: size }));
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`rbtn table-insert-ribbon-btn ${open ? 'active' : ''}`}
        title={t('插入表格（可选择行列与样式）', 'Insert table with size and style')}
        aria-label={t('插入表格', 'Insert table')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onMouseDown={(event) => event.preventDefault()}
        onClick={toggle}
      >
        <Table2 size={18} strokeWidth={1.8} />
        <span>{t('表格')}</span>
        <ChevronDown className="rbtn-caret" size={11} strokeWidth={2} />
      </button>
      {open && anchor
        ? createPortal(
            <div
              ref={menuRef}
              className="table-insert-menu"
              style={{ left: anchor.left, top: anchor.top }}
              role="dialog"
              aria-label={t('插入表格', 'Insert table')}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <div className="table-insert-head">
                <strong>{t('插入表格', 'Insert table')}</strong>
                <span>{t('拖动选择行列，单击即可插入', 'Drag to choose rows and columns, then click')}</span>
              </div>

              <div
                className="table-grid"
                onMouseLeave={() => setHover({ rows: 3, cols: 3 })}
                role="grid"
                aria-label={t('表格大小', 'Table size')}
              >
                {Array.from({ length: 8 }).map((_, row) =>
                  Array.from({ length: 10 }).map((__, col) => {
                    const active = row < hover.rows && col < hover.cols;
                    return (
                      <button
                        key={`${row}-${col}`}
                        type="button"
                        role="gridcell"
                        className={`table-grid-cell ${active ? 'active' : ''}`}
                        aria-label={`${row + 1} × ${col + 1}`}
                        onMouseEnter={() => setHover({ rows: row + 1, cols: col + 1 })}
                        onClick={() => insert(row + 1, col + 1)}
                      />
                    );
                  })
                )}
              </div>

              <div className="table-insert-readout">
                <span className="table-insert-size">{hover.rows} × {hover.cols}</span>
                <span>{t('表格', 'table')}</span>
              </div>

              <div className="table-insert-custom">
                <span>{t('自定义', 'Custom')}</span>
                <label>
                  {t('行', 'Rows')}
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={hover.rows}
                    onChange={(event) => setSize('rows', event.currentTarget.value)}
                    aria-label={t('行数', 'Rows')}
                  />
                </label>
                <label>
                  {t('列', 'Cols')}
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={hover.cols}
                    onChange={(event) => setSize('cols', event.currentTarget.value)}
                    aria-label={t('列数', 'Columns')}
                  />
                </label>
              </div>

              <div className="table-insert-style">
                <span className="table-insert-label">{t('样式', 'Style')}</span>
                <div className="table-style-choices">
                  {TABLE_STYLES.map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={`table-style-choice ${style === key ? 'active' : ''}`}
                      title={STYLE_LABELS[key][language === 'en' ? 1 : 0]}
                      aria-label={STYLE_LABELS[key][language === 'en' ? 1 : 0]}
                      onClick={() => setStyle(key)}
                    >
                      <TableStyleMini style={key} />
                      <span>{STYLE_LABELS[key][language === 'en' ? 1 : 0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button className="table-insert-confirm" type="button" onClick={() => insert(hover.rows, hover.cols)}>
                {t('插入', 'Insert')} {hover.rows} × {hover.cols}
              </button>
            </div>,
            document.body
          )
        : null}
    </>
  );
}

export function TableToolbar({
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
    <div className="table-bar table-bar-expanded">
      <span className="table-bar-title"><Table2 size={14} /> {t('表格工具', 'Table tools')}</span>
      <span className="table-bar-size">{state.rows} × {state.cols}</span>

      <span className="group-sep" />
      <button
        className="table-bar-btn"
        title={state.rowIndex === 0
          ? t('首行是表头，请在表头下方插入行', 'First row is the header; insert a row below it')
          : t('在上方插入行', 'Insert row above')}
        disabled={state.rowIndex === 0}
        onClick={onAddRowAbove}
      >
        <ArrowUpToLine size={14} /><span>{t('上方行', 'Above')}</span>
      </button>
      <button className="table-bar-btn" title={t('在下方插入行', 'Insert row below')} onClick={onAddRowBelow}>
        <ArrowDownToLine size={14} /><span>{t('下方行', 'Below')}</span>
      </button>
      <button className="table-bar-btn" title={t('在左侧插入列', 'Insert column left')} onClick={onAddColumnLeft}>
        <ArrowLeftToLine size={14} /><span>{t('左侧列', 'Left')}</span>
      </button>
      <button className="table-bar-btn" title={t('在右侧插入列', 'Insert column right')} onClick={onAddColumnRight}>
        <ArrowRightToLine size={14} /><span>{t('右侧列', 'Right')}</span>
      </button>

      <span className="group-sep" />
      <button className="table-bar-btn" title={t('删除当前行', 'Delete row')} onClick={onDeleteRow}>
        <Trash2 size={14} /><span>{t('删除行', 'Delete row')}</span>
      </button>
      <button className="table-bar-btn" title={t('删除当前列', 'Delete column')} onClick={onDeleteColumn}>
        <Trash2 size={14} /><span>{t('删除列', 'Delete col')}</span>
      </button>

      <span className="group-sep" />
      <span className="table-bar-inline-label">{t('对齐', 'Align')}</span>
      <button className="table-bar-icon" title={t('整列左对齐', 'Align column left')} onClick={() => onAlignColumn('left')}>
        <AlignLeft size={15} />
      </button>
      <button className="table-bar-icon" title={t('整列居中', 'Align column center')} onClick={() => onAlignColumn('center')}>
        <AlignCenter size={15} />
      </button>
      <button className="table-bar-icon" title={t('整列右对齐', 'Align column right')} onClick={() => onAlignColumn('right')}>
        <AlignRight size={15} />
      </button>

      <span className="group-sep" />
      <label className="table-bar-select-wrap" title={t('按当前列排序', 'Sort by current column')}>
        <ArrowUpDown size={13} />
        <select
          className="table-select"
          value=""
          aria-label={t('排序', 'Sort')}
          onChange={(event) => {
            const value = event.currentTarget.value as 'asc' | 'desc';
            if (value) onSort(value);
          }}
        >
          <option value="" disabled>{t('排序', 'Sort')}</option>
          <option value="asc">{t('当前列升序', 'Column ascending')}</option>
          <option value="desc">{t('当前列降序', 'Column descending')}</option>
        </select>
      </label>
      <label className="table-bar-select-wrap" title={t('选择行、列或整个表格', 'Select row, column or table')}>
        <MousePointer2 size={13} />
        <select
          className="table-select"
          value=""
          aria-label={t('选择', 'Select')}
          onChange={(event) => {
            const value = event.currentTarget.value as TableSelectionKind;
            if (value) onSelect(value);
          }}
        >
          <option value="" disabled>{t('选择', 'Select')}</option>
          <option value="row">{t('选择行', 'Select row')}</option>
          <option value="column">{t('选择列', 'Select column')}</option>
          <option value="table">{t('选择表格', 'Select table')}</option>
        </select>
      </label>

      <span className="group-sep" />
      <span className="table-bar-inline-label">{t('样式', 'Style')}</span>
      <div className="table-bar-styles">
        {TABLE_STYLES.map((key) => (
          <button
            key={key}
            className={`table-style-chip ${state.tableStyle === key ? 'active' : ''}`}
            title={`${t('表格样式', 'Table style')} · ${STYLE_LABELS[key][language === 'en' ? 1 : 0]}`}
            aria-label={`${t('表格样式', 'Table style')} ${STYLE_LABELS[key][language === 'en' ? 1 : 0]}`}
            onClick={() => onStyle(key)}
          >
            <TableStyleMini style={key} />
          </button>
        ))}
      </div>

      <button className="table-bar-btn properties" title={t('表格属性', 'Table properties')} onClick={onOpenProperties}>
        <SlidersHorizontal size={14} /><span>{t('属性', 'Properties')}</span>
      </button>
      <button className="table-bar-btn danger" title={t('删除整个表格', 'Delete table')} onClick={onDeleteTable}>
        <Trash2 size={14} /><span>{t('删除表', 'Delete table')}</span>
      </button>
    </div>
  );
}
