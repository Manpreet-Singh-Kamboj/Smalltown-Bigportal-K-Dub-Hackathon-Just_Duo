import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from './api';
import type { SessionUser } from './session';

/**
 * "Sign in, then come back". A sign-in link carries the page the person was on as ?next=...
 * The address is only used if it is a page on this site, so the link cannot send anyone elsewhere.
 */

/** A page on this site, as a path. Rejects other sites ("//evil.com", "https://..."), backslashes and the login page itself. */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 300) return null;
  if (!/^\/(?!\/)[^\\\s]*$/.test(raw)) return null;
  if (raw === '/login' || raw.startsWith('/login?') || raw.startsWith('/login/')) return null;
  return raw;
}

export const loginPath = (next: string) => (safeNext(next) ? `/login?next=${encodeURIComponent(next)}` : '/login');

/** A sign-in link that brings the person back to the current page afterwards. */
export function SignInLink({ children, className }: { children: ReactNode; className?: string }) {
  const { pathname, search } = useLocation();
  return <Link className={className} to={loginPath(pathname + search)}>{children}</Link>;
}

/**
 * Where to go after signing in: the page they wanted if their account can open it, otherwise the home page.
 * These rules only decide where to send people. The server still checks every request.
 */
export async function afterSignIn(next: string | null, user: SessionUser | null): Promise<string> {
  const path = safeNext(next);
  if (!path || !user) return '/';
  const only = path.split('?')[0];

  if (only === '/admin' || only.startsWith('/admin/')) return user.role === 'admin' ? path : '/';
  if (only === '/board/new') return user.residentType === 'visitor' ? '/' : path;
  if (only === '/my-business' || only === '/my-week') {
    try {
      const d = await api<{ businesses: unknown[]; claims?: unknown[] }>('/api/me/businesses');
      const has = only === '/my-week' ? d.businesses.length > 0 : d.businesses.length + (d.claims?.length ?? 0) > 0;
      return has ? path : '/';
    } catch {
      return '/';
    }
  }
  return path;
}
