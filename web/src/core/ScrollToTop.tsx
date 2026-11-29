import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * Opening a page from a link (header, footer, a card...) starts at the top of that page.
 *  - Going back or forward (Back button, swipe) is left alone, so you return to where you were.
 *  - Filters that only change the ?query on the same page don't jump.
 *  - A link to #a-section on the page is left to the browser.
 *  - Tapping a header or footer link for the exact page you're already on goes back to the top.
 */
export function ScrollToTop() {
  const location = useLocation();
  const type = useNavigationType();
  const last = useRef(location);

  useEffect(() => {
    const before = last.current;
    last.current = location;
    if (before.key === location.key || type === 'POP' || location.hash) return;
    const newPage = before.pathname !== location.pathname;
    const samePageAgain = before.search === location.search; // e.g. tapping "Community board" while on it
    if (newPage || samePageAgain) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location, type]);

  return null;
}
