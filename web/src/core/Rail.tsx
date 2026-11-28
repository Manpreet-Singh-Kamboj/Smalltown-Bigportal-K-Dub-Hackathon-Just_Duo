import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A horizontal scroller that snaps to its items. Works with touch, trackpad, keyboard
 * (focus the strip and use the arrow keys) and the two arrow buttons. Children must be <li>.
 */
export function Rail({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }, []);

  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [update, children]);

  function go(dir: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: calm ? 'auto' : 'smooth' });
  }

  return (
    <div className={`rail-wrap ${className}`}>
      <ul ref={ref} className="rail" tabIndex={0} aria-label={`${label}. Scroll sideways to see more.`} onScroll={update}>
        {children}
      </ul>
      {!edge.start && <button type="button" className="rail-btn prev" aria-label={`${label}: earlier`} onClick={() => go(-1)}>&#8592;</button>}
      {!edge.end && <button type="button" className="rail-btn next" aria-label={`${label}: more`} onClick={() => go(1)}>&#8594;</button>}
    </div>
  );
}
