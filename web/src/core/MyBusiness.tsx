import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, useSession, SignInLink } from '@web-platform';
import { categoryLook, prettyDate } from './components';

interface Mine {
  businesses: { id: string; name: string; category: string; role: string }[];
  pendingClaims: { id: string; name: string; category: string }[];
  claims: { id: string; businessId: string; name: string; status: 'pending' | 'approved' | 'rejected' | 'released'; submittedAt: string; decidedAt: string | null; note: string | null }[];
}

/** Where an owner lands: their verified pages, and any claims still waiting for an admin. */
export function MyBusiness() {
  const { user } = useSession();
  const navigate = useNavigate();
  const [mine, setMine] = useState<Mine | null>(null);

  useEffect(() => {
    document.title = 'My business | Fergie';
    if (!user) return;
    api<Mine>('/api/me/businesses').then((m) => {
      setMine(m);
      // One page and nothing waiting: go straight to the edit tools.
      if (m.businesses.length === 1 && m.claims.length === 0) navigate(`/business/${m.businesses[0].id}#manage`, { replace: true });
    });
  }, [user, navigate]);

  if (!user)
    return (
      <main>
        <h1>My business</h1>
        <p><SignInLink>Sign in</SignInLink> to manage your business page.</p>
      </main>
    );
  if (!mine) return <main aria-busy="true"><p>Loading...</p></main>;

  return (
    <main>
      <h1>My business</h1>

      {mine.businesses.length > 0 ? (
        <ul className="my-list">
          {mine.businesses.map((b) => (
            <li key={b.id} className="card my-card">
              <div className="card-banner" style={categoryLook(b.category)} aria-hidden="true" />
              <h2>{b.name}</h2>
              <p className="muted">You are the verified {b.role}.</p>
              <p><Link className="button" to={`/business/${b.id}#manage`}>Edit this page</Link></p>
            </li>
          ))}
        </ul>
      ) : (
        <p>You don't run a business page yet. Find your business in the <Link to="/directory">directory</Link> and choose "Claim this business". An admin will check and approve it.</p>
      )}

      {mine.claims.length > 0 && (
        <section aria-labelledby="claims-h">
          <h2 id="claims-h">My claims</h2>
          <ul className="my-claims">
            {mine.claims.map((c) => (
              <li key={c.id} className="card">
                <p><Link to={`/business/${c.businessId}`}><strong>{c.name}</strong></Link></p>
                <p>
                  {c.status === 'pending' && 'Waiting for an admin to check it.'}
                  {c.status === 'approved' && 'Approved. You are the verified owner.'}
                  {c.status === 'rejected' && 'Not approved.'}
                  {c.status === 'released' && 'You gave up this page.'}
                </p>
                <p className="muted">
                  Sent {prettyDate(c.submittedAt.slice(0, 10))}
                  {c.decidedAt ? `, decided ${prettyDate(c.decidedAt.slice(0, 10))}` : ''}
                  {c.note ? `. Note from the admin: ${c.note}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
