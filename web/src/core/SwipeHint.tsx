import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { cookieQuestionAnswered, isNativeApp, nativePlatform } from '@web-platform';

/**
 * A one-time tip: "swipe from the edge to go back (and forward)".
 *
 * Shown once per browser (or once in the app), the first time someone taps through to an inner page,
 * because only then is there a page to go back to. Only on touch screens that really have the gesture:
 *  - iPhone / iPad (Safari, or our iOS app): left edge = back, right edge = forward
 *  - Android (browser or our app): either edge = back. Android has no forward swipe.
 *  - Not on computers, and not in Fergie saved to the iPhone home screen (iOS gives those no swipe).
 * It waits until the cookie question is answered, so a first visit never gets two pop-ups at once.
 */
const SEEN = 'fergie_swipe_tip_seen';
type Kind = 'ios' | 'android';

function readSeen() {
  try {
    return localStorage.getItem(SEEN) === '1';
  } catch {
    return true; // storage blocked: don't risk showing the tip on every page
  }
}
function markSeen() {
  try {
    localStorage.setItem(SEEN, '1');
  } catch {
    /* private window: the tip may show again next visit, which is fine */
  }
}

/** Which tip fits this device, or null when it has no edge swipe. */
function tipKind(): Kind | null {
  const platform = nativePlatform();
  if (platform === 'ios' || platform === 'android') return platform;
  if (!window.matchMedia('(pointer: coarse)').matches) return null; // mouse or trackpad
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  if (ios) return standalone && !isNativeApp() ? null : 'ios';
  if (/android/i.test(ua)) return 'android';
  return null;
}

export function SwipeHint() {
  const location = useLocation();
  const [kind, setKind] = useState<Kind | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // React Router gives the first page "default" as its key: we only show the tip after a tap inside the site.
    if (kind || location.key === 'default' || location.pathname === '/') return;
    if (readSeen() || !cookieQuestionAnswered()) return;
    const k = tipKind();
    if (k) setKind(k);
  }, [location, kind]);

  useEffect(() => {
    if (!kind) return;
    button.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [kind]);

  function close() {
    markSeen();
    setKind(null);
  }

  if (!kind) return null;

  return (
    <div className="swipe-tip-backdrop" onClick={close}>
      <section className="swipe-tip" role="dialog" aria-modal="true" aria-labelledby="swipe-tip-h" onClick={(e) => e.stopPropagation()}>
        <h2 id="swipe-tip-h">Tip: swipe to move between pages</h2>
        <div className="swipe-tip-demos">
          <figure>
            <Phone from="left" />
            <figcaption>
              <strong>Go back</strong>
              <span>{kind === 'ios' ? 'Swipe in from the left edge' : 'Swipe in from the left or right edge'}</span>
            </figcaption>
          </figure>
          {kind === 'ios' && (
            <figure>
              <Phone from="right" />
              <figcaption>
                <strong>Go forward</strong>
                <span>Swipe in from the right edge</span>
              </figcaption>
            </figure>
          )}
        </div>
        <button ref={button} type="button" onClick={close}>Got it</button>
      </section>
    </div>
  );
}

/** A small phone outline with a finger dot sliding in from one edge. Decorative: the caption says it in words. */
function Phone({ from }: { from: 'left' | 'right' }) {
  return (
    <svg className={`swipe-phone from-${from}`} viewBox="0 0 80 130" aria-hidden="true" focusable="false">
      <rect x="4" y="4" width="72" height="122" rx="12" className="swipe-phone-body" />
      <rect x="14" y="20" width="52" height="8" rx="3" className="swipe-phone-line" />
      <rect x="14" y="36" width="40" height="6" rx="3" className="swipe-phone-line" />
      <rect x="14" y="48" width="46" height="6" rx="3" className="swipe-phone-line" />
      <g className="swipe-finger">
        <path d={from === 'left' ? 'M10 80 H46' : 'M70 80 H34'} className="swipe-trail" />
        <circle cx={from === 'left' ? 46 : 34} cy="80" r="9" className="swipe-dot" />
        <path d={from === 'left' ? 'M43 74 l6 6 -6 6' : 'M37 74 l-6 6 6 6'} className="swipe-arrow" />
      </g>
    </svg>
  );
}
