import type { CSSProperties } from 'react';
import type { Language } from './i18n';

export type PageSizeKey = 'A4' | 'A5' | 'Letter';

export interface PageSetup {
  size: PageSizeKey;
  landscape: boolean;
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
}

export interface PageMetrics {
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  marginTopPx: number;
  marginRightPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  contentWidthPx: number;
  contentHeightPx: number;
}

export const PAGE_SETUP_KEY = 'doclite.pageSetup';
export const PAGINATION_KEY = 'doclite.pagination';
const MM_TO_PX = 96 / 25.4;

const PAGE_SIZES_MM: Record<PageSizeKey, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
  Letter: { width: 215.9, height: 279.4 }
};

export const DEFAULT_PAGE_SETUP: PageSetup = {
  size: 'A4',
  landscape: false,
  marginTop: 25.4,
  marginRight: 25.4,
  marginBottom: 25.4,
  marginLeft: 25.4
};

function clampMargin(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, Math.min(60, Math.round(parsed * 10) / 10));
}

function isPageSize(value: unknown): value is PageSizeKey {
  return value === 'A4' || value === 'A5' || value === 'Letter';
}

export function readPageSetup(): PageSetup {
  try {
    const parsed = JSON.parse(localStorage.getItem(PAGE_SETUP_KEY) || '{}');
    return {
      size: isPageSize(parsed?.size) ? parsed.size : DEFAULT_PAGE_SETUP.size,
      landscape: Boolean(parsed?.landscape),
      marginTop: clampMargin(parsed?.marginTop, DEFAULT_PAGE_SETUP.marginTop),
      marginRight: clampMargin(parsed?.marginRight, DEFAULT_PAGE_SETUP.marginRight),
      marginBottom: clampMargin(parsed?.marginBottom, DEFAULT_PAGE_SETUP.marginBottom),
      marginLeft: clampMargin(parsed?.marginLeft, DEFAULT_PAGE_SETUP.marginLeft)
    };
  } catch {
    return { ...DEFAULT_PAGE_SETUP };
  }
}

export function normalizePageSetup(value: PageSetup): PageSetup {
  return {
    size: isPageSize(value.size) ? value.size : DEFAULT_PAGE_SETUP.size,
    landscape: Boolean(value.landscape),
    marginTop: clampMargin(value.marginTop, DEFAULT_PAGE_SETUP.marginTop),
    marginRight: clampMargin(value.marginRight, DEFAULT_PAGE_SETUP.marginRight),
    marginBottom: clampMargin(value.marginBottom, DEFAULT_PAGE_SETUP.marginBottom),
    marginLeft: clampMargin(value.marginLeft, DEFAULT_PAGE_SETUP.marginLeft)
  };
}

export function pageMetrics(setup: PageSetup): PageMetrics {
  const base = PAGE_SIZES_MM[setup.size] || PAGE_SIZES_MM.A4;
  const widthMm = setup.landscape ? base.height : base.width;
  const heightMm = setup.landscape ? base.width : base.height;
  const marginTopPx = setup.marginTop * MM_TO_PX;
  const marginRightPx = setup.marginRight * MM_TO_PX;
  const marginBottomPx = setup.marginBottom * MM_TO_PX;
  const marginLeftPx = setup.marginLeft * MM_TO_PX;
  const widthPx = widthMm * MM_TO_PX;
  const heightPx = heightMm * MM_TO_PX;

  return {
    widthMm,
    heightMm,
    widthPx,
    heightPx,
    marginTopPx,
    marginRightPx,
    marginBottomPx,
    marginLeftPx,
    contentWidthPx: widthPx - marginLeftPx - marginRightPx,
    contentHeightPx: heightPx - marginTopPx - marginBottomPx
  };
}

export function pageSetupLabel(setup: PageSetup, language: Language = 'zh'): string {
  const orientation = language === 'en' ? (setup.landscape ? 'Landscape' : 'Portrait') : setup.landscape ? '横向' : '纵向';
  return `${setup.size} ${orientation}`;
}

export function pageSetupPayload(setup: PageSetup) {
  return {
    pageSize: setup.size,
    landscape: setup.landscape,
    margins: {
      top: setup.marginTop,
      right: setup.marginRight,
      bottom: setup.marginBottom,
      left: setup.marginLeft
    }
  };
}

export function pagePaperStyle(setup: PageSetup): CSSProperties {
  const metrics = pageMetrics(setup);
  return {
    width: `${metrics.widthPx}px`,
    minHeight: `${metrics.heightPx}px`,
    padding: `${metrics.marginTopPx}px ${metrics.marginRightPx}px ${metrics.marginBottomPx}px ${metrics.marginLeftPx}px`
  };
}
