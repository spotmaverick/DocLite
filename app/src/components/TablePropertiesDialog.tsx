import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Language } from '../i18n';
import type { TableAttrs, TableAlign, TableStyle, TableWidth } from '../editor/tableStyle';
import { TABLE_STYLES, normalizeTableAttrs } from '../editor/tableStyle';
import { TableStyleMini } from './TableMenu';

type Translate = (zh: string, en?: string) => string;

const STYLE_LABELS: Record<TableStyle, [string, string]> = {
  grid: ['网格', 'Grid'],
  'three-line': ['三线表', 'Three-line'],
  striped: ['斑马纹', 'Striped'],
  compact: ['紧凑', 'Compact']
};

const STYLE_DESCRIPTIONS: Record<TableStyle, [string, string]> = {
  grid: ['完整边框，适合常规数据', 'Full borders for regular data'],
  'three-line': ['顶部和底部强调线，适合报告', 'Strong top and bottom rules for reports'],
  striped: ['隔行浅色底纹，便于横向阅读', 'Alternating rows for easier scanning'],
  compact: ['更小的单元格留白，适合密集数据', 'Tighter padding for dense data']
};

export function TablePropertiesDialog({
  attrs,
  language,
  t,
  onClose,
  onApply
}: {
  attrs: TableAttrs;
  language: Language;
  t: Translate;
  onClose: () => void;
  onApply: (attrs: TableAttrs) => void;
}) {
  const [draft, setDraft] = useState<TableAttrs>(() => normalizeTableAttrs(attrs));

  useEffect(() => {
    setDraft(normalizeTableAttrs(attrs));
  }, [attrs]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const setAlign = (align: TableAlign) => {
    setDraft((value) => ({
      ...value,
      tableAlign: align,
      tableWidth: align === 'left' ? value.tableWidth : 'auto'
    }));
  };

  return (
    <div className="modal-mask" onMouseDown={onClose}>
      <div
        className="modal table-props-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t('表格属性', 'Table properties')}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="table-props-head">
          <div>
            <h3>{t('表格属性', 'Table properties')}</h3>
            <p>{t('调整表格样式、宽度和页面中的水平位置。', 'Adjust table style, width and horizontal placement on the page.')}</p>
          </div>
          <button className="table-props-close" type="button" onClick={onClose} aria-label={t('关闭', 'Close')}>
            <X size={16} />
          </button>
        </div>

        <div className="table-props-section">
          <span className="table-props-label">{t('表格样式', 'Table style')}</span>
          <div className="table-props-style-grid">
            {TABLE_STYLES.map((key) => (
              <button
                key={key}
                type="button"
                className={`table-props-style-card ${draft.tableStyle === key ? 'active' : ''}`}
                onClick={() => setDraft((value) => ({ ...value, tableStyle: key }))}
              >
                <span className="table-props-style-preview">
                  <TableStyleMini style={key} />
                </span>
                <span className="table-props-style-text">
                  <strong>{STYLE_LABELS[key][language === 'en' ? 1 : 0]}</strong>
                  <em>{STYLE_DESCRIPTIONS[key][language === 'en' ? 1 : 0]}</em>
                </span>
                {draft.tableStyle === key ? <Check className="table-props-check" size={14} /> : null}
              </button>
            ))}
          </div>
        </div>

        <div className="table-props-row">
          <div className="table-props-section compact-section">
            <span className="table-props-label">{t('宽度', 'Width')}</span>
            <div className="table-props-segment">
              {([
                ['full', t('铺满页宽', 'Full width')],
                ['auto', t('按内容自适应', 'Fit content')]
              ] as [TableWidth, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={draft.tableWidth === value ? 'active' : ''}
                  onClick={() => setDraft((current) => ({ ...current, tableWidth: value }))}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="table-props-section compact-section">
            <span className="table-props-label">{t('水平位置', 'Horizontal position')}</span>
            <div className="table-props-segment">
              {([
                ['left', t('左', 'Left')],
                ['center', t('居中', 'Center')],
                ['right', t('右', 'Right')]
              ] as [TableAlign, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={draft.tableAlign === value ? 'active' : ''}
                  onClick={() => setAlign(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="table-props-hint">
          {t(
            '表格位置仅在“按内容自适应”时最明显；选择居中或右对齐会自动切换为自适应宽度。',
            'Placement is most visible with Fit content; choosing Center or Right switches to fit-content width automatically.'
          )}
        </p>

        <div className="modal-actions">
          <button type="button" onClick={onClose}>{t('取消', 'Cancel')}</button>
          <button type="button" className="primary" onClick={() => onApply(draft)}>{t('应用', 'Apply')}</button>
        </div>
      </div>
    </div>
  );
}
