import React, { useEffect, useRef, useState } from 'react';
import { hydrateMermaid } from './editor/mermaid';
import { PAGE_GAP, buildPageLayouts, pageMetrics, type PageSetup } from './pageSetup';
import { pageNumberLabel, translate, type Language } from './i18n';
import { PageMarginMarks } from './PageMarginMarks';
import { paginateRenderedHtml } from './pagination';

type PageVariant = 'reading' | 'compare' | 'print';

export function PagedDocument({
  html,
  setup,
  variant,
  zoom = 1,
  gapHidden,
  onToggleGap,
  className = '',
  language = 'zh'
}: {
  html: string;
  setup: PageSetup;
  variant: PageVariant;
  zoom?: number;
  gapHidden?: boolean;
  onToggleGap?: () => void;
  className?: string;
  language?: Language;
}) {
  const metrics = pageMetrics(setup);
  const gapToggle = typeof gapHidden === 'boolean' && onToggleGap;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setPages([]);

    const build = async () => {
      try {
        const next = await paginateRenderedHtml({ html, setup, variant });
        if (cancelled) return;
        setPages(next.length ? next : ['']);
        setReady(true);
      } catch {
        if (cancelled) return;
        setPages([html]);
        setReady(true);
      }
    };

    void build();
    return () => {
      cancelled = true;
    };
  }, [html, setup, variant]);

  useEffect(() => {
    if (!pages.length) return;
    const frame = window.requestAnimationFrame(() => {
      void hydrateMermaid(rootRef.current);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pages]);

  const pageClass =
    variant === 'reading'
      ? 'ProseMirror preview-doc reading-doc'
      : variant === 'print'
        ? 'ProseMirror print-doc'
        : 'ProseMirror preview-doc';
  const layouts = pages.length ? buildPageLayouts(metrics, pages.length, Boolean(gapHidden)) : [];
  const gap = gapHidden ? 8 : PAGE_GAP;

  return (
    <div
      ref={rootRef}
      className={`page-stack variant-${variant} ${gapToggle ? 'gap-toggle' : ''} ${gapHidden ? 'gap-hidden' : ''} ${className}`}
      data-ready={ready ? '1' : '0'}
      style={{ zoom, gap: gapToggle ? 0 : undefined } as React.CSSProperties}
    >
      {pages.length ? (
        pages.map((pageHtml, index) => {
          const layout = layouts[index];
          return (
            <React.Fragment key={index}>
              <div
                className={`paper page-card page-card-${variant}`}
                style={{
                  width: `${metrics.widthPx}px`,
                  height: `${layout.height}px`,
                  padding: `${layout.contentTop}px ${metrics.marginRightPx}px ${layout.height - layout.contentBottom}px ${metrics.marginLeftPx}px`
                }}
              >
                <div className={pageClass} dangerouslySetInnerHTML={{ __html: pageHtml }} />
                {variant !== 'print' ? (
                  <PageMarginMarks
                    width={metrics.widthPx}
                    height={layout.height}
                    top={layout.contentTop}
                    right={metrics.marginRightPx}
                    bottom={layout.height - layout.contentBottom}
                    left={metrics.marginLeftPx}
                  />
                ) : null}
                <span className="page-card-label">{pageNumberLabel(language, index + 1)}</span>
              </div>
              {gapToggle && index < pages.length - 1 ? (
                <div
                  className="page-stack-gap"
                  role="button"
                  tabIndex={0}
                  aria-label={translate(language, gapHidden ? '双击展开页间空白' : '双击隐藏页间空白')}
                  title={translate(language, gapHidden ? '双击展开页间空白' : '双击隐藏页间空白')}
                  style={{
                    width: `${metrics.widthPx}px`,
                    alignSelf: 'center',
                    height: gap,
                    marginTop: gapHidden ? '-4px' : undefined,
                    marginBottom: gapHidden ? '-4px' : undefined
                  }}
                  onDoubleClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onToggleGap();
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    onToggleGap();
                  }}
                />
              ) : null}
            </React.Fragment>
          );
        })
      ) : (
        <div className="page-loading" role="status">
          {translate(language, '正在计算分页')}
        </div>
      )}
    </div>
  );
}
