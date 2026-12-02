import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  PAGE_GAP,
  buildPageLayouts,
  pageContentTop,
  pageMetrics,
  type PageSetup
} from './pageSetup';
import { pageNumberLabel, translate, type Language } from './i18n';
import { PageMarginMarks } from './PageMarginMarks';

/**
 * 渲染模式的分页外观：页面背景、页间空白和可编辑正文。
 *
 * ProseMirror 仍然是一整篇文档；这里用一条动态样式把跨页的顶层块推到
 * 下一页的页首，正文保持可编辑。样式规则挂在页纸作用域内，不会碰到
 * 阅读、对照或打印页卡。
 */
export function RenderPages({
  paperRef,
  hostRef,
  setup,
  enabled,
  gapHidden,
  onToggleGap,
  zoom = 1,
  revision = 0,
  language = 'zh'
}: {
  paperRef: React.RefObject<HTMLElement | null>;
  hostRef: React.RefObject<HTMLElement | null>;
  setup: PageSetup;
  enabled: boolean;
  gapHidden: boolean;
  onToggleGap: () => void;
  zoom?: number;
  revision?: number;
  language?: Language;
}) {
  const [pageCount, setPageCount] = useState(1);
  const [pushCss, setPushCss] = useState('');
  const styleRef = useRef<HTMLStyleElement | null>(null);
  const pushesRef = useRef<{ index: number; extra: number }[]>([]);

  useLayoutEffect(() => {
    const paper = paperRef.current;
    const host = hostRef.current;
    if (!paper || !host) return;
    const prose = host.querySelector<HTMLElement>('.ProseMirror');
    if (!prose) return;

    const previousPushes = pushesRef.current;

    if (!enabled) {
      pushesRef.current = [];
      if (styleRef.current) styleRef.current.textContent = '';
      setPushCss('');
      paper.style.removeProperty('min-height');
      setPageCount(1);
      return;
    }

    const metrics = pageMetrics(setup);
    const scale = zoom > 0 ? zoom : 1;
    const children = Array.from(prose.children) as HTMLElement[];
    const clearTop = prose.getBoundingClientRect().top;
    const contentHeight = metrics.contentHeightPx;

    // The previous page-push rules are still in the stylesheet while we
    // measure. Subtract their known offsets to recover the natural flow.
    const margins = children.map((child, index) => {
      const style = window.getComputedStyle(child);
      const ownPush = previousPushes.find((push) => push.index === index)?.extra ?? 0;
      const cumulativePush = previousPushes
        .filter((push) => push.index <= index)
        .reduce((total, push) => total + push.extra, 0);
      return {
        marginTop: Math.max(0, (Number.parseFloat(style.marginTop) || 0) - ownPush),
        marginBottom: Number.parseFloat(style.marginBottom) || 0,
        top: (child.getBoundingClientRect().top - clearTop) / scale - cumulativePush,
        height: child.getBoundingClientRect().height / scale
      };
    });

    let pageIndex = 0;
    let pageBase = 0;
    let shift = 0;
    const pushes: string[] = [];
    const appliedPushes: { index: number; extra: number }[] = [];

    children.forEach((child, index) => {
      const item = margins[index];
      let top = item.top + shift;
      const bottom = top + item.height;
      const relativeEnd = bottom + item.marginBottom - pageBase;

      if (index > 0 && relativeEnd > contentHeight + 0.5) {
        pageIndex += 1;
        const desiredTop = pageContentTop(metrics, pageIndex, gapHidden);
        const extra = desiredTop - top;
        if (extra > 0) {
          const rule = `.render-paged-paper .ProseMirror > :nth-child(${index + 1}) { margin-top: ${item.marginTop + extra}px !important; }`;
          pushes.push(rule);
          appliedPushes.push({ index, extra });
          shift += extra;
          top = desiredTop;
        }
        pageBase = top;
      }
    });

    const rules = pushes.join('\n');
    pushesRef.current = appliedPushes;
    if (styleRef.current) styleRef.current.textContent = rules;
    setPushCss(rules);
    const layouts = buildPageLayouts(metrics, pageIndex + 1, gapHidden);
    const totalHeight = layouts.reduce((total, layout) => total + layout.height, 0);
    paper.style.minHeight = `${Math.round(totalHeight)}px`;
    setPageCount(pageIndex + 1);

    return () => {
      pushesRef.current = [];
      if (styleRef.current) styleRef.current.textContent = '';
      paper.style.removeProperty('min-height');
    };
  }, [enabled, gapHidden, setup, zoom, revision, paperRef, hostRef]);

  if (!enabled) return null;

  const metrics = pageMetrics(setup);
  const layouts = buildPageLayouts(metrics, pageCount, gapHidden);

  return (
    <>
      <style ref={styleRef} dangerouslySetInnerHTML={{ __html: pushCss }} />
      <div className={`render-pages ${gapHidden ? 'gap-hidden' : ''}`}>
        {layouts.map((layout, index) => (
          <React.Fragment key={index}>
            <div
              className="render-page-bg"
              aria-hidden="true"
              style={{
                top: layout.top,
                height: layout.height,
                width: metrics.widthPx
              }}
            />
            <div
              className="render-page-margin-layer"
              aria-hidden="true"
              style={{ top: layout.top, width: metrics.widthPx, height: layout.height }}
            >
              <PageMarginMarks
                width={metrics.widthPx}
                height={layout.height}
                top={layout.contentTop}
                right={metrics.marginRightPx}
                bottom={layout.height - layout.contentBottom}
                left={metrics.marginLeftPx}
              />
            </div>
            {index < layouts.length - 1 ? (
              <div
                className="render-page-gap"
                role="button"
                tabIndex={0}
                aria-label={translate(language, gapHidden ? '双击展开页间空白' : '双击隐藏页间空白')}
                title={translate(language, gapHidden ? '双击展开页间空白' : '双击隐藏页间空白')}
                style={{
                  top: layout.top + layout.height - (gapHidden ? 4 : 0),
                  height: gapHidden ? 8 : PAGE_GAP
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
        ))}
      </div>
      <div className="render-page-labels" aria-hidden="true">
        {layouts.map((layout, index) => (
          <span
            key={index}
            className="render-page-label"
            style={{ top: layout.top + layout.height - (gapHidden ? 12 : 30) }}
          >
            {pageNumberLabel(language, index + 1)}
          </span>
        ))}
      </div>
    </>
  );
}
