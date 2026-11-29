import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '@web-platform';

/** Step 1: ask for a link. The answer is the same whether or not the email has an account. */
export function ForgotPassword() {
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.title = 'Forgot your password? | Fergie'; }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await api<{ message: string }>('/api/auth/forgot', { method: 'POST', body: { email: String(new FormData(e.currentTarget).get('email')) } });
      setSent(r.message);
    } catch (x) {
      setError(x instanceof ApiError ? x.message : 'Something went wrong. Try again.');
    } finally { setBusy(false); }
  }

  return (
    <main>
      <h1>Forgot your password?</h1>
      {sent ? (
        <>
          <p role="status" className="help-box">{sent}</p>
          <p><Link to="/login">Back to sign in</Link></p>
        </>
      ) : (
        <>
          <p>Enter the email you signed up with. We will email you a link to choose a new password.</p>
          <form onSubmit={submit} className="stack">
            <label>Email <input name="email" type="email" required autoComplete="email" /></label>
            <button disabled={busy}>{busy ? 'Sending...' : 'Email me a link'}</button>
          </form>
          {error && <p role="alert" className="error">{error}</p>}
          <p className="muted">The one-click demo accounts cannot be reset. Use their buttons on the sign-in page.</p>
          <p><Link to="/login">Back to sign in</Link></p>
        </>
      )}
    </main>
  );
}

/** Step 2: the emailed link brings people here with a one-time token in the address. */
export function ResetPassword() {
  // The reset token arrives after the "#". Read it while the page is first drawn, then take it out of the address bar.
  const [{ token, problem }] = useState(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const t = params.get('access_token');
    if (params.get('error') || !t) return { token: null, problem: params.get('error_description')?.replace(/\+/g, ' ') || 'This page needs the link from your email.' };
    return { token: t, problem: '' };
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.title = 'Choose a new password | Fergie';
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get('password'));
    if (password !== String(f.get('again'))) { setError('The two passwords are not the same.'); return; }
    setBusy(true); setError('');
    try {
      await api('/api/auth/reset', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (x) {
      setError(x instanceof ApiError ? x.message : 'Something went wrong. Try again.');
    } finally { setBusy(false); }
  }

  if (done) {
    return (
      <main>
        <h1>Password changed</h1>
        <p role="status">You can now sign in with your new password.</p>
        <p><Link className="button" to="/login">Sign in</Link></p>
      </main>
    );
  }
  if (problem || !token) {
    return (
      <main>
        <h1>This link did not work</h1>
        <p role="alert">{problem || 'This page needs the link from your email.'}</p>
        <p><Link className="button" to="/forgot-password">Ask for a new link</Link></p>
      </main>
    );
  }
  return (
    <main>
      <h1>Choose a new password</h1>
      <form onSubmit={submit} className="stack">
        <label>New password (at least 8 characters) <input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
        <label>Type it again <input name="again" type="password" required minLength={8} autoComplete="new-password" /></label>
        <button disabled={busy}>{busy ? 'Saving...' : 'Save new password'}</button>
      </form>
      {error && <p role="alert" className="error">{error}</p>}
    </main>
  );
}
