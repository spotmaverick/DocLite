import React, { useEffect, useMemo, useRef } from 'react';
import { Type } from 'lucide-react';
import {
  highlightMarkdown,
  sourceFontStack,
  SOURCE_FONTS,
  type SourceFontKey
} from './sourceHighlight';
import { translate, type Language } from './i18n';

export function SourceFontPicker({
  value,
  onChange,
  language = 'zh'
}: {
  value: SourceFontKey;
  onChange: (value: SourceFontKey) => void;
  language?: Language;
}) {
  return (
    <label className="source-font-picker" title={translate(language, '选择Markdown源码字体')}>
      <Type size={12} aria-hidden="true" />
      <span className="sr-only">{translate(language, '源码字体')}</span>
      <select
        aria-label={translate(language, '源码字体')}
        value={value}
        onChange={(event) => onChange(event.target.value as SourceFontKey)}
      >
        {SOURCE_FONTS.map((font) => (
          <option key={font.key} value={font.key}>
            {language === 'en' ? font.labelEn : font.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SourceEditor({
  value,
  onChange,
  onScroll,
  textareaRef,
  fontKey,
  fontSize,
  paged,
  pageHeight,
  readOnly = false,
  ariaLabel = 'Markdown 源码',
  language = 'zh'
}: {
  value: string;
  onChange: (value: string) => void;
  onScroll?: () => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  fontKey: SourceFontKey;
  fontSize: number;
  paged: boolean;
  pageHeight: number;
  readOnly?: boolean;
  ariaLabel?: string;
  language?: Language;
}) {
  const backdropRef = useRef<HTMLPreElement | null>(null);
  const highlighted = useMemo(() => highlightMarkdown(value), [value]);

  const syncBackdrop = () => {
    const textarea = textareaRef.current;
    const backdrop = backdropRef.current;
    if (!textarea || !backdrop) return;
    backdrop.scrollTop = textarea.scrollTop;
    backdrop.scrollLeft = textarea.scrollLeft;
  };

  useEffect(() => {
    syncBackdrop();
  }, [value, fontKey, fontSize, paged, pageHeight]);

  const sharedStyle = {
    fontFamily: sourceFontStack(fontKey),
    fontSize: `${fontSize}px`,
    '--source-page-height': `${pageHeight}px`
  } as React.CSSProperties;

  return (
    <div className={`source-code ${paged ? 'paged' : ''}`}>
      <pre
        ref={backdropRef}
        className={`source-backdrop ${paged ? 'paged' : ''}`}
        style={sharedStyle}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: highlighted }}
      />
      <textarea
        ref={textareaRef}
        className={`source-editor ${readOnly ? 'readonly' : ''}`}
        aria-label={ariaLabel === 'Markdown 源码' ? translate(language, 'Markdown源码') : ariaLabel}
        value={value}
        style={sharedStyle}
        readOnly={readOnly}
        onChange={(event) => onChange(event.target.value)}
        onScroll={() => {
          syncBackdrop();
          onScroll?.();
        }}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        wrap="off"
      />
    </div>
  );
}
