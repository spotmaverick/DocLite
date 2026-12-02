import React from 'react';

/**
 * L-shaped marks at the four corners of a page's content box.
 *
 * Each mark sits just outside the content rectangle, with its two arms lying
 * in the top/bottom and left/right margins. They never cover body text and
 * must not be printed.
 */
export function PageMarginMarks({
  width,
  height,
  top,
  right,
  bottom,
  left,
  className = ''
}: {
  width: number;
  height: number;
  top: number;
  right: number;
  bottom: number;
  left: number;
  className?: string;
}) {
  const x1 = left;
  const x2 = width - right;
  const y1 = top;
  const y2 = height - bottom;
  const arm = Math.min(12, left, right, top, bottom);
  if (!Number.isFinite(x1) || !Number.isFinite(x2) || !Number.isFinite(y1) || !Number.isFinite(y2)) return null;
  if (x2 <= x1 || y2 <= y1 || arm < 1) return null;

  const marks = [
    { key: 'tl', left: x1 - arm, top: y1 - arm },
    { key: 'tr', left: x2, top: y1 - arm },
    { key: 'bl', left: x1 - arm, top: y2 },
    { key: 'br', left: x2, top: y2 }
  ];

  return (
    <>
      {marks.map((mark) => (
        <span
          key={mark.key}
          className={`page-margin-mark ${mark.key} ${className}`.trim()}
          style={{ left: mark.left, top: mark.top, width: arm, height: arm }}
          aria-hidden="true"
        />
      ))}
    </>
  );
}
