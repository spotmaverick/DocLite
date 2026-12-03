import React, { useEffect, useRef } from 'react';
import { PagedDocument } from './PagedDocument';
import { hydrateMermaid, resetMermaidCache } from './editor/mermaid';
import type { PageSetup } from './pageSetup';
import type { Language } from './i18n';

export type ReadOnlyVariant = 'reading' | 'compare' | 'mirror';

export function ReadOnlyPreview({
  html,
  setup,
  variant = 'mirror',
  zoom = 1,
  pagination,
  gapHidden,
  onToggleGap,
  className = '',
  language = 'zh'
}: {
  html: string;
  setup: PageSetup;
  variant?: ReadOnlyVariant;
  zoom?: number;
  pagination: boolean;
  gapHidden?: boolean;
  onToggleGap?: () => void;
  className?: string;
  language?: Language;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (pagination) return;
    const timer = window.setTimeout(() => {
      resetMermaidCache(rootRef.current || document);
      void hydrateMermaid(rootRef.current);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [html, pagination, variant]);

  if (pagination) {
    return (
      <PagedDocument
        html={html}
        setup={setup}
        variant={variant === 'compare' ? 'compare' : 'reading'}
        zoom={zoom}
        gapHidden={gapHidden}
        onToggleGap={onToggleGap}
        className={`${variant === 'compare' ? 'compare-paged' : 'split-mirror-paged'} ${className}`.trim()}
        language={language}
      />
    );
  }

  return (
    <div
      ref={rootRef}
      className={`paper preview-paper ${variant === 'compare' ? 'compare-paper' : 'split-mirror-paper'} ${className}`.trim()}
      style={{ zoom } as React.CSSProperties}
    >
      <div
        className={`ProseMirror preview-doc ${variant === 'reading' ? 'reading-doc' : ''}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
