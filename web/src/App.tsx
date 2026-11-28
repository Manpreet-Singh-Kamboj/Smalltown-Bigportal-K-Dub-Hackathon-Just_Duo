import { Link, Route, Routes } from 'react-router-dom';
import { CookieBanner, useModules, useSession } from '@web-platform';
import { BusinessPage } from './core/BusinessPage';
import { Home } from './core/Home';
import { Login } from './core/Login';

export function App() {
  const modules = useModules();
  const { user, logout } = useSession();

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <Link to="/" className="brand">Fergie</Link>
        <nav aria-label="Main">
          {modules.flatMap((m) => m.nav).map((n) => (
            <Link key={n.to} to={n.to}>{n.label}</Link>
          ))}
        </nav>
        <div className="account">
          {user ? (
            <>
              <span>{user.displayName}</span>
              <button onClick={() => void logout()}>Sign out</button>
            </>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
        </div>
      </header>
      <div id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/business/:id" element={<BusinessPage />} />
          {modules.flatMap((m) => m.routes).map((r) => (
            <Route key={r.path} path={r.path} element={r.element} />
          ))}
          <Route path="*" element={<main><h1>Page not found</h1><Link to="/">Back to the home page</Link></main>} />
        </Routes>
      </div>
      <CookieBanner />
    </>
  );
}
