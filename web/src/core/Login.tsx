import { useState, type FormEvent } from 'react';
import { HumanCheck } from './HumanCheck';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { afterSignIn, api, useSession, type SessionUser } from '@web-platform';
import { RESIDENT_TYPES } from './Profile';

type Mode = 'login' | 'register';

export function Login() {
  const { refresh } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<Mode>('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | undefined>();
  // Bumped after a failed sign-up: a human-check token works only once, so the widget needs a fresh one.
  const [captchaRound, setCaptchaRound] = useState(0);

  async function run(path: string, body: unknown) {
    setBusy(true);
    setError('');
    try {
      await api(path, { method: 'POST', body });
      await refresh();
      // Go back to the page they wanted, if their account can open it. Otherwise the home page.
      const me = await api<{ user: SessionUser | null }>('/api/auth/session');
      navigate(await afterSignIn(params.get('next'), me.user), { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      if (path === '/api/auth/register') { setCaptchaToken(undefined); setCaptchaRound((n) => n + 1); }
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = mode === 'register' ? { ...Object.fromEntries(f), captchaToken } : Object.fromEntries(f);
    void run(mode === 'login' ? '/api/auth/login' : '/api/auth/register', body);
  }

  return (
    <main>
      <h1>{mode === 'login' ? 'Sign in' : 'Create an account'}</h1>

      <form onSubmit={submit} className="stack">
        {mode === 'register' && (
          <label>Your name <input name="displayName" required maxLength={80} autoComplete="name" /></label>
        )}
        {mode === 'register' && (
          <fieldset>
            <legend>Do you live in Fergie?</legend>
            {Object.entries(RESIDENT_TYPES).map(([k, v], i) => (
              <label key={k} className="check"><input type="radio" name="residentType" value={k} required defaultChecked={i === 0} /> {v}</label>
            ))}
          </fieldset>
        )}
        <label>Email <input name="email" type="email" required autoComplete="email" /></label>
        <label>
          Password
          <input name="password" type="password" required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
        </label>
        {mode === 'register' && (
          <label className="check">
            <input type="checkbox" name="acceptPrivacy" required /> I accept the <Link to="/privacy" target="_blank" rel="noopener">privacy policy</Link>
          </label>
        )}
        {mode === 'register' && <HumanCheck key={captchaRound} onToken={setCaptchaToken} />}
        <button disabled={busy}>{mode === 'login' ? 'Sign in' : 'Sign up'}</button>
      </form>
      {mode === 'login' && <p><Link to="/forgot-password">Forgot your password?</Link></p>}
      <button className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}
      </button>

      {error && <p role="alert" className="error">{error}</p>}

      <section aria-labelledby="demo-heading" className="demo">
        <h2 id="demo-heading">Demo logins</h2>
        <p>One click, no typing.</p>
        <div className="row">
          <button disabled={busy} onClick={() => void run('/api/auth/demo', { role: 'admin' })}>Demo admin</button>
          <button disabled={busy} onClick={() => void run('/api/auth/demo', { role: 'resident' })}>Demo resident</button>
          <button disabled={busy} onClick={() => void run('/api/auth/demo', { role: 'owner' })}>Demo business owner</button>
        </div>
      </section>
    </main>
  );
}
