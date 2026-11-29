import { useEffect, useState } from 'react';
import { api } from './api';

/**
 * Visit tracking, only after the visitor says yes. The choice is remembered for six months.
 * With "no thanks" nothing is sent and no tracking id is stored.
 */
const KEY = 'fergie_consent';
const SIX_MONTHS = 1000 * 60 * 60 * 24 * 182;

type Choice = 'accepted' | 'declined';

function readChoice(): Choice | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { choice: Choice; at: number } | null;
    if (!saved || Date.now() - saved.at > SIX_MONTHS) return null;
    return saved.choice;
  } catch {
    return null;
  }
}

function sessionId() {
  let id = sessionStorage.getItem('fergie_sid');
  if (!id) {
    id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem('fergie_sid', id);
  }
  return id;
}

export function track(event: {
  eventType: 'page_view' | 'search' | 'click_out' | 'share' | 'rsvp';
  path?: string;
  entityType?: string;
  entityId?: string;
  meta?: Record<string, unknown>;
}) {
  if (readChoice() !== 'accepted') return;
  // Fire and forget; tracking must never break the page.
  void api('/api/track', { method: 'POST', body: { sessionId: sessionId(), path: location.pathname, ...event } }).catch(() => {});
}

/** True once the person has answered the cookie question (so other one-time tips can wait until then). */
export const cookieQuestionAnswered = () => readChoice() !== null;

export function CookieBanner() {
  const [choice, setChoice] = useState<Choice | null | 'loading'>('loading');
  useEffect(() => setChoice(readChoice()), []);
  if (choice !== null) return null;

  function save(c: Choice) {
    localStorage.setItem(KEY, JSON.stringify({ choice: c, at: Date.now() }));
    setChoice(c);
  }

  return (
    <aside className="consent" aria-label="Cookies and visit counts">
      <p>
        Fergie counts visits to see what people look for and can't find. The counts are grouped, and businesses never
        see who you are. Is that okay?
      </p>
      <div className="row">
        <button onClick={() => save('accepted')}>Yes, that's fine</button>
        <button className="quiet" onClick={() => save('declined')}>No thanks</button>
      </div>
    </aside>
  );
}
