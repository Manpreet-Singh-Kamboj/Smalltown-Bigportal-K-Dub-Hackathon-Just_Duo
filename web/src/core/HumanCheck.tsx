import { useEffect, useRef, useState } from 'react';
import { api } from '@web-platform';

/**
 * The "verify you are human" box on the sign-up form. The server says whether it is switched on
 * and which script to load, so the vendor is chosen on the server. Renders nothing when it is off.
 *
 * Honest note: the widget's browser API (render / remove) is Cloudflare Turnstile's. Changing vendor
 * means changing server/src/platform/captcha/provider.ts AND the two calls below.
 */
interface Widget {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  remove(id: string): void;
}
declare global {
  interface Window { turnstile?: Widget }
}

let loading: Promise<void> | null = null;
function loadScript(src: string) {
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error('Could not load the check')); };
    document.head.appendChild(s);
  });
  return loading;
}

export function HumanCheck({ onToken }: { onToken: (token: string | undefined) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'off' | 'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let widgetId: string | null = null;
    let gone = false;
    api<{ captcha: { siteKey: string; scriptUrl: string } | null }>('/api/auth/config')
      .then(async ({ captcha }) => {
        if (!captcha) return setState('off');
        await loadScript(captcha.scriptUrl);
        if (gone || !box.current || !window.turnstile) return;
        widgetId = window.turnstile.render(box.current, {
          sitekey: captcha.siteKey,
          theme: 'auto',
          callback: (t: string) => onToken(t),
          'expired-callback': () => onToken(undefined),
          'error-callback': () => onToken(undefined),
        });
        setState('ready');
      })
      .catch(() => !gone && setState('failed'));
    return () => {
      gone = true;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [onToken]);

  if (state === 'off') return null;
  return (
    <div className="human-check">
      <p className="muted">Please confirm you are a person, not a program.</p>
      <div ref={box} />
      {state === 'failed' && <p role="alert" className="error">The check could not load. Check your connection and reload the page.</p>}
    </div>
  );
}
