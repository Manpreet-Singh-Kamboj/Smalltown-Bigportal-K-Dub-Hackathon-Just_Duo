import { useEffect, useState } from 'react';
import { api, SkeletonLines } from '@web-platform';
import { DEFAULT_PRIVACY_TEXT, PolicyText } from './PolicyText';

/** The privacy policy. An admin writes it in Admin, Privacy policy; until then a short placeholder shows. */
export function Privacy() {
  const [data, setData] = useState<{ text: string | null; updatedAt: string | null } | null>(null);

  useEffect(() => {
    document.title = 'Privacy policy | Fergie';
    api<{ text: string | null; updatedAt: string | null }>('/api/privacy')
      .then(setData)
      .catch(() => setData({ text: null, updatedAt: null }));
  }, []);

  return (
    <main>
      <h1>Privacy policy</h1>
      {!data ? (
        <SkeletonLines count={5} />
      ) : (
        <>
          <PolicyText text={data.text ?? DEFAULT_PRIVACY_TEXT} />
          {data.text && data.updatedAt && (
            <p className="muted">Last updated {new Date(data.updatedAt).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' })}.</p>
          )}
        </>
      )}
    </main>
  );
}
