/**
 * The only way the web app talks to the back end. It never imports an auth/storage vendor SDK;
 * swapping providers happens on the server and nothing here changes.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: unknown,
  ) {
    super(message);
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * One request to our own server. On a weak connection it gives up after 15 seconds instead of hanging,
 * and a read (GET) is tried up to three times before we show an error. Writes are never repeated,
 * so a slow "Post" can't be sent twice.
 */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = init.method ?? (init.body ? 'POST' : 'GET');
  const tries = method === 'GET' ? 3 : 1;
  // Dev only: run localStorage.slowApi = 2000 in the console to see the loading skeletons.
  if (import.meta.env.DEV) await wait(Number(localStorage.getItem('slowApi')) || 0);
  for (let attempt = 1; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(path, {
        method,
        headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
        body: init.body ? JSON.stringify(init.body) : undefined,
        credentials: 'same-origin',
        signal: controller.signal,
      });
      const text = await res.text();
      let data: { error?: string } | null = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        // A proxy or a half-loaded answer. Treat it like a bad connection, not a crash.
        if (res.ok || res.status >= 500) throw new TypeError('The answer was cut off');
      }
      // A server hiccup on a read is worth another try.
      if (res.status >= 502 && res.status <= 504 && attempt < tries) throw new TypeError('The server is busy');
      // For a form the server turned down, show its specific message (like "Enter the full web address") instead of "Invalid input".
      const detail = (data as { issues?: { message?: string }[] } | null)?.issues?.[0]?.message;
      if (!res.ok) throw new ApiError(detail ?? data?.error ?? `Request failed (${res.status})`, res.status, data);
      return data as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if (attempt >= tries) {
        throw new ApiError(navigator.onLine === false ? 'You are offline. Check your connection and try again.' : 'The connection is slow or dropped. Please try again.', 0);
      }
      await wait(600 * attempt);
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Sends one file (and optional text fields, which must come first) to the server. */
export async function apiUpload<T = unknown>(path: string, file: File, fields: Record<string, string> = {}, method = 'POST'): Promise<T> {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append('file', file);
  const res = await fetch(path, { method, body: form, credentials: 'same-origin' });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(data?.error ?? `Upload failed (${res.status})`, res.status, data);
  return data as T;
}
