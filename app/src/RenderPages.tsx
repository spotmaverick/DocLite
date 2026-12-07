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
export interface CodeBreakRequest {
  node: Text;
  offset: number;
  extra: number;
  key: string;
}

export function RenderPages({
  paperRef,
  hostRef,
  setup,
  enabled,
  gapHidden,
  onToggleGap,
  onCodeBreaks,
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
  onCodeBreaks?: (breaks: CodeBreakRequest[]) => void;
  zoom?: number;
  revision?: number;
  language?: Language;
}) {
  const [pageCount, setPageCount] = useState(1);
  const [pushCss, setPushCss] = useState('');
  const [tableHeaders, setTableHeaders] = useState<
    { top: number; left: number; width: number; html: string }[]
  >([]);
  const styleRef = useRef<HTMLStyleElement | null>(null);
  const pushesRef = useRef<{ key: string; extra: number }[]>([]);
  const codePushesRef = useRef<{ childIndex: number; extra: number }[]>([]);

  useLayoutEffect(() => {
    const paper = paperRef.current;
    const host = hostRef.current;
    if (!paper || !host) return;
    const prose = host.querySelector<HTMLElement>('.ProseMirror');
    if (!prose) return;

    const previousPushes = pushesRef.current;

    if (!enabled) {
      pushesRef.current = [];
      codePushesRef.current = [];
      if (styleRef.current) styleRef.current.textContent = '';
      setPushCss('');
      setTableHeaders([]);
      onCodeBreaks?.([]);
      paper.style.removeProperty('min-height');
      setPageCount(1);
      return;
    }

    const metrics = pageMetrics(setup);
    const scale = zoom > 0 ? zoom : 1;
    const clearTop = prose.getBoundingClientRect().top;
    const contentHeight = metrics.contentHeightPx;
    const roots = Array.from(prose.children) as HTMLElement[];
    const paperRect = paper.getBoundingClientRect();
    const tableHeaderMeta = new Map<
      HTMLTableElement,
      { height: number; left: number; width: number; html: string }
    >();
    const previousCodeByChild = new Map<number, number>();
    codePushesRef.current.forEach((item) => {
      previousCodeByChild.set(item.childIndex, (previousCodeByChild.get(item.childIndex) || 0) + item.extra);
    });

    roots.forEach((root) => {
      if (root.tagName !== 'TABLE') return;
      const table = root as HTMLTableElement;
      const head = table.tHead;
      const implicitHead =
        !head && table.rows[0]?.cells[0]?.tagName === 'TH' ? table.rows[0] : null;
      const headerRow = head?.rows[0] || implicitHead;
      if (!headerRow) return;
      const tableRect = table.getBoundingClientRect();
      const headRect = headerRow.getBoundingClientRect();
      const clone = table.cloneNode(false) as HTMLTableElement;
      clone.removeAttribute('id');
      clone.style.width = `${tableRect.width}px`;
      clone.style.tableLayout = 'fixed';
      clone.style.margin = '0';
      clone.style.position = 'static';
      const colgroup = Array.from(table.children).find((child) => child.tagName === 'COLGROUP');
      if (colgroup) clone.appendChild(colgroup.cloneNode(true));
      const headClone = headerRow.cloneNode(true) as HTMLTableRowElement;
      const bodyClone = document.createElement('tbody');
      bodyClone.appendChild(headClone);
      clone.appendChild(bodyClone);
      const sourceCells = headerRow.cells;
      const cloneCells = headClone.cells;
      Array.from(sourceCells).forEach((cell, index) => {
        const target = cloneCells[index] as HTMLElement | undefined;
        if (target) target.style.width = `${cell.getBoundingClientRect().width / scale}px`;
      });
      tableHeaderMeta.set(table, {
        height: headRect.height / scale,
        left: (tableRect.left - paperRect.left) / scale,
        width: tableRect.width / scale,
        html: clone.outerHTML
      });
    });

    type CodeMeta = {
      pre: HTMLElement;
      lineCount: number;
      lineHeight: number;
      firstLineOffset: number;
      lineOffsets: number[];
    };
    type Unit = {
      kind: 'block' | 'list-item' | 'table-row' | 'code-block';
      childIndex: number;
      element: HTMLElement;
      key: string;
      selector: string;
      top: number;
      height: number;
      marginTop: number;
      marginBottom: number;
      borderTop?: number;
      table?: HTMLTableElement;
      code?: CodeMeta;
      heightCap?: number;
    };
    const units: Unit[] = [];

    // Break inside lists at their direct items and inside tables at body rows.
    // The ProseMirror document stays a single editable flow; only margins and
    // row borders are injected to move a unit to the next page.
    roots.forEach((child, childIndex) => {
      const childSelector = `.render-paged-paper .ProseMirror > :nth-child(${childIndex + 1})`;
      if (child.classList.contains('code-block-view') && !child.classList.contains('mermaid-code-view')) {
        const pre = child.querySelector<HTMLElement>('pre.code-block-pre');
        const text = pre?.textContent || '';
        const lines = text.split('\n');
        if (pre && lines.length > 1) {
          const style = window.getComputedStyle(pre);
          const fontSize = Number.parseFloat(style.fontSize) || 12.5;
          const lineHeight = Number.parseFloat(style.lineHeight) || fontSize * 1.6;
          const rootRect = child.getBoundingClientRect();
          const preRect = pre.getBoundingClientRect();
          const paddingTop = Number.parseFloat(style.paddingTop) || 0;
          const borderTop = Number.parseFloat(style.borderTopWidth) || 0;
          const lineOffsets: number[] = [];
          let offset = 0;
          for (let index = 0; index < lines.length - 1; index += 1) {
            offset += lines[index].length + 1;
            lineOffsets.push(offset);
          }
          units.push({
            kind: 'code-block',
            childIndex,
            element: child,
            key: `code:${childIndex}`,
            selector: childSelector,
            top: 0,
            height: 0,
            marginTop: 0,
            marginBottom: 0,
            code: {
              pre,
              lineCount: lines.length,
              lineHeight,
              firstLineOffset: (preRect.top - rootRect.top) / scale + paddingTop + borderTop,
              lineOffsets
            }
          });
          return;
        }
      }
      if (child.tagName === 'UL' || child.tagName === 'OL') {
        const directItems = Array.from(child.children).filter((item) => item.tagName === 'LI');
        const hasNested = directItems.some((item) =>
          Array.from(item.children).some((node) => node.tagName === 'UL' || node.tagName === 'OL')
        );
        if (directItems.length > 1 || hasNested) {
          const addListItem = (item: HTMLElement, path: string, keyPath: string) => {
            const nestedLists = Array.from(item.children).filter(
              (node) => node.tagName === 'UL' || node.tagName === 'OL'
            ) as HTMLElement[];
            const firstNested = nestedLists[0];
            const rect = item.getBoundingClientRect();
            const cap = firstNested
              ? Math.max(0, (firstNested.getBoundingClientRect().top - rect.top) / scale)
              : undefined;
            if (!cap || cap > 1) {
              units.push({
                kind: 'list-item',
                childIndex,
                element: item,
                key: `li:${keyPath}`,
                selector: `${childSelector}${path}`,
                top: 0,
                height: 0,
                marginTop: 0,
                marginBottom: 0,
                heightCap: cap
              });
            }
            nestedLists.forEach((list) => {
              const listTag = list.tagName.toLowerCase();
              const sameTagLists = Array.from(item.children).filter(
                (node) => node.tagName === list.tagName
              );
              const listIndex = sameTagLists.indexOf(list) + 1;
              const nestedItems = Array.from(list.children).filter(
                (node) => node.tagName === 'LI'
              ) as HTMLElement[];
              nestedItems.forEach((nestedItem, nestedIndex) => {
                addListItem(
                  nestedItem,
                  `${path} > ${listTag}:nth-of-type(${listIndex}) > li:nth-child(${nestedIndex + 1})`,
                  `${keyPath}:${listTag}${listIndex}:${nestedIndex + 1}`
                );
              });
            });
          };
          directItems.forEach((item, itemIndex) => {
            addListItem(item as HTMLElement, ` > li:nth-child(${itemIndex + 1})`, `${childIndex}:${itemIndex + 1}`);
          });
          return;
        }
      }
      if (child.tagName === 'TABLE') {
        const rows = Array.from(child.querySelectorAll<HTMLTableRowElement>('tbody tr, tfoot tr'));
        if (rows.length > 1) {
          rows.forEach((row) => {
            const section = row.parentElement;
            if (!section || !section.parentElement) return;
            const sameTagSections = Array.from(section.parentElement.children).filter(
              (node) => node.tagName === section.tagName
            );
            const sectionIndex = sameTagSections.indexOf(section) + 1;
            const sectionRows = Array.from(section.children).filter((node) => node.tagName === 'TR');
            const rowIndex = sectionRows.indexOf(row) + 1;
            if (rowIndex < 1) return;
            const rowSelector = `${childSelector} > ${section.tagName.toLowerCase()}:nth-of-type(${sectionIndex}) > tr:nth-child(${rowIndex})`;
            const firstCell = row.cells[0];
            const borderTop = firstCell
              ? Number.parseFloat(window.getComputedStyle(firstCell).borderTopWidth) || 0
              : 0;
            units.push({
              kind: 'table-row',
              childIndex,
              element: row,
              key: `tr:${childIndex}:${sectionIndex}:${rowIndex}`,
              selector: rowSelector,
              top: 0,
              height: 0,
              marginTop: 0,
              marginBottom: 0,
              borderTop,
              table: child as HTMLTableElement
            });
          });
          return;
        }
      }
      units.push({
        kind: 'block',
        childIndex,
        element: child,
        key: `block:${childIndex}`,
        selector: childSelector,
        top: 0,
        height: 0,
        marginTop: 0,
        marginBottom: 0
      });
    });

    // The previous page-push rules are still in the stylesheet while we
    // measure. Subtract their known offsets to recover the natural flow.
    // Code page breaks live inside a code block, so their height is still in
    // the DOM; subtract the total for every unit after that block.
    let cumulativePush = 0;
    let cumulativeCodePush = 0;
    let lastChildIndex = -1;
    const measured = units.map((unit, index) => {
      if (unit.childIndex !== lastChildIndex) {
        if (lastChildIndex >= 0) {
          cumulativeCodePush += previousCodeByChild.get(lastChildIndex) || 0;
        }
        lastChildIndex = unit.childIndex;
      }
      const ownPush = previousPushes.find((push) => push.key === unit.key)?.extra ?? 0;
      const style = window.getComputedStyle(unit.element);
      const rect = unit.element.getBoundingClientRect();
      const top = (rect.top - clearTop) / scale - cumulativePush - ownPush - cumulativeCodePush;
      const height =
        unit.kind === 'code-block' && unit.code
          ? unit.code.firstLineOffset +
            unit.code.lineHeight * Math.min(unit.code.lineCount, 6)
          : Math.min(
              rect.height / scale - (unit.kind === 'table-row' ? ownPush : 0),
              unit.heightCap ?? Number.POSITIVE_INFINITY
            );
      cumulativePush += ownPush;
      return {
        unit,
        index,
        top,
        height,
        marginTop:
          unit.kind === 'table-row' || unit.kind === 'code-block'
            ? 0
            : Math.max(0, (Number.parseFloat(style.marginTop) || 0) - ownPush),
        marginBottom:
          unit.kind === 'table-row' || unit.kind === 'code-block'
            ? 0
            : Number.parseFloat(style.marginBottom) || 0,
        borderTop:
          unit.kind === 'table-row' ? Math.max(0, (unit.borderTop || 0) - ownPush) : 0
      };
    });

    let pageIndex = 0;
    let pageBase = 0;
    let shift = 0;
    const rules: string[] = [];
    const appliedPushes: { key: string; extra: number }[] = [];
    const codeRequests: CodeBreakRequest[] = [];
    const tableBreaks: { pageIndex: number; header: { height: number; left: number; width: number; html: string } }[] = [];

    const textNodeAt = (pre: HTMLElement, offset: number) => {
      const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
      let consumed = 0;
      let node = walker.nextNode();
      while (node) {
        const text = node as Text;
        const length = text.data.length;
        if (offset <= consumed + length) {
          return { node: text, offset: offset - consumed };
        }
        consumed += length;
        node = walker.nextNode();
      }
      return null;
    };

    measured.forEach((item) => {
      let top = item.top + shift;
      const bottom = top + item.height;
      const relativeEnd = bottom + item.marginBottom - pageBase;

      if (item.index > 0 && relativeEnd > contentHeight + 0.5) {
        pageIndex += 1;
        const desiredTop = pageContentTop(metrics, pageIndex, gapHidden);
        const header =
          item.unit.kind === 'table-row' && item.unit.table
            ? tableHeaderMeta.get(item.unit.table)
            : undefined;
        const headerExtra = header ? header.height + 8 : 0;
        const extra = desiredTop - top + headerExtra;
        if (extra > 0) {
          if (item.unit.kind === 'table-row') {
            rules.push(
              `${item.unit.selector} > td, ${item.unit.selector} > th { border-top: ${item.borderTop + extra}px solid transparent !important; }`
            );
            if (header) tableBreaks.push({ pageIndex, header });
          } else {
            rules.push(
              `${item.unit.selector} { margin-top: ${item.marginTop + extra}px !important; }`
            );
          }
          appliedPushes.push({ key: item.unit.key, extra });
          shift += extra;
          top = desiredTop + headerExtra;
        }
        pageBase = desiredTop;
      }

      if (item.unit.kind === 'code-block' && item.unit.code) {
        const code = item.unit.code;
        let added = 0;
        for (let line = 1; line < code.lineCount; line += 1) {
          const lineTop = top + code.firstLineOffset + line * code.lineHeight + added;
          if (lineTop + code.lineHeight <= pageBase + contentHeight + 0.5) continue;
          pageIndex += 1;
          const desiredContent = pageContentTop(metrics, pageIndex, gapHidden);
          const extra = desiredContent + code.firstLineOffset - lineTop;
          if (extra <= 0) continue;
          const target = textNodeAt(code.pre, code.lineOffsets[line - 1]);
          if (target) {
            codeRequests.push({
              node: target.node,
              offset: target.offset,
              extra,
              key: `code:${item.unit.childIndex}:${line}`
            });
          }
          added += extra;
          shift += extra;
          pageBase = desiredContent;
        }
      }
    });

    const css = rules.join('\n');
    pushesRef.current = appliedPushes;
    codePushesRef.current = codeRequests.map((request) => ({
      childIndex: Number(request.key.split(':')[1]) || 0,
      extra: request.extra
    }));
    if (styleRef.current) styleRef.current.textContent = css;
    setPushCss(css);
    const layouts = buildPageLayouts(metrics, pageIndex + 1, gapHidden);
    const totalHeight = layouts.reduce((total, layout) => total + layout.height, 0);
    paper.style.minHeight = `${Math.round(totalHeight)}px`;
    setPageCount(pageIndex + 1);
    const notifyCodeBreaks = onCodeBreaks;
    if (notifyCodeBreaks) {
      queueMicrotask(() => notifyCodeBreaks(codeRequests));
    }
    setTableHeaders(
      tableBreaks
        .map(({ pageIndex: breakPage, header }) => {
          const layout = layouts[breakPage];
          if (!layout) return null;
          return {
            top: layout.top + layout.contentTop,
            left: header.left,
            width: header.width,
            html: header.html
          };
        })
        .filter((header): header is { top: number; left: number; width: number; html: string } => !!header)
    );

    return () => {
      pushesRef.current = [];
      if (styleRef.current) styleRef.current.textContent = '';
      paper.style.removeProperty('min-height');
    };
  }, [enabled, gapHidden, setup, zoom, revision, paperRef, hostRef, onCodeBreaks]);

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
      <div className="render-table-header-layer" aria-hidden="true">
        {tableHeaders.map((header, index) => (
          <div
            key={`table-header-${index}`}
            className="render-table-header-overlay"
            style={{
              top: header.top,
              left: header.left,
              width: header.width
            }}
          >
            <div
              className="ProseMirror render-table-header-doc"
              dangerouslySetInnerHTML={{ __html: header.html }}
            />
          </div>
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
