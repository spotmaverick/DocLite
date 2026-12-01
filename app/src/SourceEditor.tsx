import React, { useEffect, useMemo, useRef } from 'react';
import { Type } from 'lucide-react';
import {
  highlightMarkdown,
  sourceFontStack,
  SOURCE_FONTS,
  type SourceFontKey
} from './sourceHighlight';

export function SourceFontPicker({
  value,
  onChange
}: {
  value: SourceFontKey;
  onChange: (value: SourceFontKey) => void;
}) {
  return (
    <label className="source-font-picker" title="选择 Markdown 源码字体">
      <Type size={12} aria-hidden="true" />
      <span className="sr-only">源码字体</span>
      <select
        aria-label="源码字体"
        value={value}
        onChange={(event) => onChange(event.target.value as SourceFontKey)}
      >
        {SOURCE_FONTS.map((font) => (
          <option key={font.key} value={font.key}>
            {font.label}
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
  ariaLabel = 'Markdown 源码'
}: {
  value: string;
  onChange: (value: string) => void;
  onScroll?: () => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  fontKey: SourceFontKey;
  fontSize: number;
  paged: boolean;
  pageHeight: number;
  ariaLabel?: string;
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
        className="source-editor"
        aria-label={ariaLabel}
        value={value}
        style={sharedStyle}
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
