import React, { useEffect, useState } from 'react';

export function PageGuides({
  targetRef,
  pageHeight,
  enabled = true
}: {
  targetRef: React.RefObject<HTMLElement | null>;
  pageHeight: number;
  enabled?: boolean;
}) {
  const [count, setCount] = useState(1);

  useEffect(() => {
    if (!enabled) {
      setCount(1);
      return;
    }
    const target = targetRef.current;
    if (!target) return;

    let frame = 0;
    const measure = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const height = target.scrollHeight;
        setCount(Math.max(1, Math.ceil((height - 0.5) / pageHeight)));
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(target);
    const timer = window.setTimeout(measure, 120);
    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [enabled, pageHeight, targetRef]);

  if (!enabled) return null;

  return (
    <div className="page-guides" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        const page = index + 1;
        const top = index * pageHeight;
        return (
          <React.Fragment key={page}>
            {page > 1 ? <div className="page-guide-rule" style={{ top }} /> : null}
            <div className="page-guide-label" style={{ top: top + 10 }}>
              第 {page} 页
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
