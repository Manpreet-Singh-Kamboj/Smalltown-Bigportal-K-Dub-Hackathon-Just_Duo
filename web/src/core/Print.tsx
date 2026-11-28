import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '@web-platform';
import { prettyDate, prettyPlace } from './components';

/** Print pages for the paper side of town. Plain black on white so any printer will do. */

const qr = (path: string) => `/api/qr.svg?path=${encodeURIComponent(path)}`;

function PrintBar({ back }: { back: string }) {
  return (
    <p className="no-print print-bar">
      <button type="button" onClick={() => window.print()}>Print this page</button> <Link to={back}>Back</Link>
    </p>
  );
}

/** A sign for a shop window: scan to see hours, deals and how to get in touch. */
export function BusinessPoster() {
  const { id } = useParams();
  const [b, setB] = useState<{ name: string; description?: string | null; address?: { street?: string; town?: string } } | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    api<{ business: NonNullable<typeof b> }>(`/api/businesses/${id}`).then((d) => { setB(d.business); document.title = `Poster: ${d.business.name}`; }).catch(() => setMissing(true));
  }, [id]);
  if (missing) return <main><h1>We could not find that business</h1></main>;
  if (!b) return <main aria-busy="true"><p>Loading...</p></main>;
  return (
    <main className="print-page poster">
      <PrintBar back={`/business/${id}`} />
      <p className="print-kicker">Find us on the Fergie town portal</p>
      <h1>{b.name}</h1>
      {b.address?.street && <p className="print-line">{b.address.street}, {b.address.town}</p>}
      <img className="print-qr" src={qr(`/business/${id}`)} alt={`QR code for the ${b.name} page`} width={360} height={360} />
      <p className="print-big">Scan for today's hours, deals and directions</p>
      <p className="print-small">Point your phone camera at the square. No app needed.</p>
    </main>
  );
}

/** A flyer for the physical corkboard: one approved board post, with a code that opens it online. */
export function BoardFlyer() {
  const { id } = useParams();
  const [p, setP] = useState<{ kind: string; title: string; body: string; neighbourhood: string | null; created: string; status: string } | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    api<{ post: NonNullable<typeof p> }>(`/api/board/${id}`).then((d) => { if (d.post.status !== 'approved') setMissing(true); else { setP(d.post); document.title = `Flyer: ${d.post.title}`; } }).catch(() => setMissing(true));
  }, [id]);
  if (missing) return <main><h1>This post is not available as a flyer</h1><p>Only posts an admin has approved can be printed.</p><p><Link to="/board">Back to the board</Link></p></main>;
  if (!p) return <main aria-busy="true"><p>Loading...</p></main>;
  return (
    <main className="print-page flyer">
      <PrintBar back={`/board/${id}`} />
      <p className="print-kicker">Fergie community board{p.neighbourhood ? `, ${prettyPlace(p.neighbourhood)}` : ''}</p>
      <h1>{p.title}</h1>
      <p className="print-body">{p.body}</p>
      <div className="print-foot">
        <img className="print-qr" src={qr(`/board/${id}`)} alt="QR code that opens this post online" width={220} height={220} />
        <p className="print-small">Posted {prettyDate(p.created.slice(0, 10))}. Scan to read replies and see updates. Take it down when it is no longer needed.</p>
      </div>
    </main>
  );
}
