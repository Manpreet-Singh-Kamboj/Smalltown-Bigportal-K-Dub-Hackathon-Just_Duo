import { useEffect, useState } from 'react';
import { isNativeApp } from '@web-platform';

/**
 * "Install the app" help in the footer. Fergie is a PWA: the same site, saved to the home screen,
 * opening in its own window. Shows nothing once it is installed.
 *  - Android / desktop Chrome and Edge: a button that opens the browser's own install prompt.
 *  - iPhone and iPad: Safari has no prompt, so we say where the option is.
 */
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// The browser can offer this before React has drawn the page, so listen as soon as the file loads.
let saved: InstallPrompt | null = null;
const waiting = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    saved = e as InstallPrompt;
    waiting.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    saved = null;
    waiting.forEach((f) => f());
  });
}

const installed = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function InstallApp() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((n) => n + 1);
    waiting.add(f);
    return () => { waiting.delete(f); };
  }, []);

  if (installed() || isNativeApp()) return null;

  if (saved) {
    const ask = async () => {
      const p = saved;
      if (!p) return;
      await p.prompt();
      await p.userChoice;
      saved = null; // a prompt can be used only once
      redraw((n) => n + 1);
    };
    return (
      <p className="install-app">
        <button type="button" className="ghost" onClick={() => void ask()}>Add Fergie to your home screen</button>
      </p>
    );
  }

  if (isIos())
    return (
      <p className="install-app muted">
        To keep Fergie on your home screen: tap the Share button in Safari, then <strong>Add to Home Screen</strong>.
      </p>
    );

  return null;
}
