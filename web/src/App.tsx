import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api, CookieBanner, useModules, useModulesReady, useSession, SignInLink, ThemeScope, SkeletonPage } from '@web-platform';
import { BusinessPage } from './core/BusinessPage';
import { Directory } from './core/Directory';
import { Home } from './core/Home';
import { Login } from './core/Login';
import { MyBusiness } from './core/MyBusiness';
import { Groups } from './core/Community';
import { ProfilePage } from './core/Profile';
import { BoardFlyer, BusinessPoster } from './core/Print';
import { ForgotPassword, ResetPassword } from './core/PasswordReset';
import { Privacy } from './core/Privacy';
import { InstallApp } from './core/InstallApp';
import { SwipeHint } from './core/SwipeHint';
import { ScrollToTop } from './core/ScrollToTop';
// Rarely used pages load only when visited, so the first page stays small on a slow connection.
const Admin = lazy(() => import('./core/Admin').then((m) => ({ default: m.Admin })));
const AiHelp = lazy(() => import('./core/AiHelp').then((m) => ({ default: m.AiHelp })));
const FlyerPrint = lazy(() => import('./core/Flyers').then((m) => ({ default: m.FlyerPrint })));
import { Board, BoardNew, BoardPost, MembersOnly } from './core/Board';

function OfflineBanner() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  if (online) return null;
  return <p className="offline-banner" role="status">You are offline. Pages you already opened may still work, and anything new will load when you are back online.</p>;
}

export function App() {
  const modules = useModules();
  const modulesReady = useModulesReady();
  const { user, logout } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  // Phone menu: a tap anywhere outside the header closes it, and so does Escape (focus goes back to the Menu button).
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (header.current && !header.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      header.current?.querySelector<HTMLButtonElement>('.menu-toggle')?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);
  const location = useLocation();
  const navigate = useNavigate();
  // If the email link lands on any other page (the mail provider falls back to the site's home address),
  // pass the reset token on to the page that handles it.
  useEffect(() => {
    const hash = window.location.hash;
    if (location.pathname !== '/reset-password' && /[#&]access_token=/.test(hash) && /[#&]type=recovery(&|$)/.test(hash)) navigate(`/reset-password${hash}`, { replace: true });
  }, [location.pathname, navigate]);
  // Show "My business" only to people who run a page or are waiting on a claim (not for claims that were given up or turned down).
  const [runsBusiness, setRunsBusiness] = useState(false);
  const [rolesVersion, setRolesVersion] = useState(0);
  useEffect(() => {
    // Claiming or giving up a page announces itself here, so the tab appears or goes away at once.
    const bump = () => setRolesVersion((v) => v + 1);
    window.addEventListener('business-roles-changed', bump);
    return () => window.removeEventListener('business-roles-changed', bump);
  }, []);
  useEffect(() => {
    if (!user) return setRunsBusiness(false);
    api<{ businesses: unknown[]; pendingClaims: unknown[] }>('/api/me/businesses')
      .then((m) => setRunsBusiness(m.businesses.length + m.pendingClaims.length > 0))
      .catch(() => setRunsBusiness(false));
  }, [user, location.pathname, rolesVersion]);
  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <OfflineBanner />
      <header className="site-header" ref={header}>
        <Link to="/" className="brand"><span className="brand-mark" aria-hidden="true" />Fergie</Link>
        <button type="button" className="menu-toggle" aria-expanded={menuOpen} aria-controls="site-menu" onClick={() => setMenuOpen((o) => !o)}>
          {menuOpen ? 'Close' : 'Menu'}
        </button>
        <div id="site-menu" className={`site-menu${menuOpen ? ' open' : ''}`}>
          <nav aria-label="Main">
            <NavLink to="/directory">Shops and services</NavLink>
            <NavLink to="/board">Community board</NavLink>
            <NavLink to="/groups">Groups</NavLink>
            {modules.flatMap((m) => m.nav).map((n) => (
              <NavLink key={n.to} to={n.to}>{n.label}</NavLink>
            ))}
            {runsBusiness && <NavLink to="/my-business">My business</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
          </nav>
          <div className="account">
            {user ? (
              <>
                <Link className="who" to="/profile">{user.displayName}</Link>
                <button className="ghost" onClick={() => void logout()}>Sign out</button>
              </>
            ) : (
              <SignInLink className="button small">Sign in</SignInLink>
            )}
          </div>
        </div>
      </header>
      <div id="main">
        <Suspense fallback={<SkeletonPage />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/directory" element={<Directory />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/business/:id" element={<BusinessPage />} />
          <Route path="/my-business" element={<MyBusiness />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/groups" element={<Groups />} />
          <Route path="/ai" element={<AiHelp />} />
          <Route path="/makers" element={<Navigate to="/directory?view=makers" replace />} />
          <Route path="/board" element={<Board />} />
          <Route path="/board/new" element={<MembersOnly><BoardNew /></MembersOnly>} />
          <Route path="/board/:id" element={<BoardPost />} />
          <Route path="/board/:id/flyer" element={<BoardFlyer />} />
          <Route path="/business/:id/flyers/:flyerId/print" element={<FlyerPrint />} />
          <Route path="/business/:id/poster" element={<BusinessPoster />} />
          {modules.flatMap((m) => m.routes.map((r) => ({ ...r, m }))).map((r) => (
            <Route key={r.path} path={r.path} element={<ThemeScope module={r.m.id}>{r.element}</ThemeScope>} />
          ))}
          <Route path="*" element={modulesReady ? <main><h1>Page not found</h1><Link to="/">Back to the home page</Link></main> : <SkeletonPage />} />
        </Routes>
        </Suspense>
      </div>
      <footer className="site-footer">
        <nav aria-label="Footer" className="footer-links">
          <Link to="/directory">Shops and services</Link>
          <Link to="/board">Community board</Link>
          <Link to="/groups">Groups</Link>
          {modules.flatMap((m) => m.nav).map((n) => <Link key={n.to} to={n.to}>{n.label}</Link>)}
          {user ? <Link to="/profile">My profile</Link> : <SignInLink>Sign in</SignInLink>}
          <Link to="/ai">Use Fergie with AI tools</Link>
          <Link to="/privacy">Privacy policy</Link>
        </nav>
        <InstallApp />
        <p>Fergie is a fictional town. This portal runs on its own domain and sends people to local businesses, not away from them.</p>
      </footer>
      <CookieBanner />
      <SwipeHint />
      <ScrollToTop />
    </>
  );
}
