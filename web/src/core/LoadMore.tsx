import { useEffect, useRef, useState } from 'react';

/**
 * Put this under a list. When it scrolls into view it calls onLoad to fetch the next page,
 * so nobody has to press "Show more". Render it only while there is more to load.
 * The button stays as a fallback for people who cannot scroll the usual way.
 */
export function LoadMore({ onLoad, label = 'Show more' }: { onLoad: () => Promise<unknown>; label?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const latest = useRef(onLoad);
  latest.current = onLoad;
  const [round, setRound] = useState(0); // bumps after each page so we look again

  async function next() {
    if (busy.current) return;
    busy.current = true;
    try {
      await latest.current();
    } finally {
      busy.current = false;
      setRound((r) => r + 1);
    }
  }

  useEffect(() => {
    const el = box.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) void next();
    }, { rootMargin: '400px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, [round]);

  return (
    <div ref={box} className="load-more">
      <button type="button" className="quiet" onClick={() => void next()}>{label}</button>
    </div>
  );
}
