import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Scales fixed-size content (e.g. a 794px-wide A4 receipt) down to fit the
 * available width while preserving layout, for live previews.
 */
export function ScaledPreview({ contentWidth, children, maxScale = 1 }: { contentWidth: number; children: ReactNode; maxScale?: number }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | undefined>();

  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const update = () => {
      const s = Math.min(maxScale, o.clientWidth / contentWidth);
      setScale(s);
      setHeight(i.scrollHeight * s);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, [contentWidth, maxScale]);

  return (
    <div ref={outer} dir="ltr" className="w-full overflow-hidden" style={{ height }}>
      <div
        ref={inner}
        style={{
          width: contentWidth,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          marginInline: scale >= maxScale ? 'auto' : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}
