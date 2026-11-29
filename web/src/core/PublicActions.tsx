import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, apiUpload, ApiError, useSession, SignInLink } from '@web-platform';
import type { BusinessDetail } from './types';

/** What a signed-in resident can do on a page they don't run: claim it, suggest a change, offer a photo. */
export function PublicActions({ business: b, myClaim, onChanged }: { business: BusinessDetail; myClaim: 'pending' | 'rejected' | null; onChanged: () => void }) {
  const { user } = useSession();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user)
    return (
      <section aria-labelledby="help-h" className="help-box">
        <h2 id="help-h">Is this your business, or is something wrong?</h2>
        <p><SignInLink>Sign in</SignInLink> to claim this business, suggest a change or offer a photo. It's free.</p>
      </section>
    );

  async function send(path: string, body: unknown, done: string, reset?: () => void) {
    setBusy(true);
    setMessage('');
    try {
      await api(path, { method: 'POST', body });
      setMessage(done);
      reset?.();
      onChanged();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function claim(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const details = String(f.get('details') ?? '');
    const registrationId = String(f.get('registrationId') ?? '');
    void send(`/api/businesses/${b.id}/claim`, { details, registrationId }, 'Thank you. An admin will check your claim. The page will say "pending" until then.', () => { form.reset(); window.dispatchEvent(new Event('business-roles-changed')); });
  }

  function suggest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const fields: Record<string, string> = {};
    for (const k of ['phone', 'website', 'booking_url', 'hours_note', 'description']) {
      const v = String(f.get(k) ?? '').trim();
      if (v) fields[k] = v;
    }
    const details = String(f.get('details') ?? '');
    const reset = () => form.reset();
    if (Object.keys(fields).length)
      void send(`/api/businesses/${b.id}/edit`, { fields, details }, 'Thank you. An admin will check your suggestion before it appears.', reset);
    else void send(`/api/businesses/${b.id}/flag`, { details }, 'Thank you. An admin will take a look.', reset);
  }

  return (
    <section aria-labelledby="help-h" className="help-box">
      <h2 id="help-h">Is this your business, or is something wrong?</h2>

      {b.claimStatus !== 'verified' && (
        myClaim === 'pending' ? (
          <p><strong>Your claim is waiting for an admin to check it.</strong> <Link to="/my-business">See my claims</Link></p>
        ) : myClaim === 'rejected' ? (
          <p>Your claim for this page was not approved. <Link to="/my-business">See my claims</Link></p>
        ) : (
          <details>
            <summary>Claim this business</summary>
            <form onSubmit={claim} className="stack">
              <p>Owners can edit their own page and it goes live right away. An admin checks every claim first.</p>
              <label>
                Business registration ID
                <input name="registrationId" required inputMode="text" autoComplete="off" pattern="[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}" maxLength={14} placeholder="0000-0000-0000" aria-describedby="reg-help" />
              </label>
              <p id="reg-help" className="muted">The number on your town business registration. Only an admin sees it, and it is never shown on the page. For this demo, use 0000-0000-0000.</p>
              <label>
                How can we check it is you?
                <textarea name="details" required minLength={3} maxLength={500} rows={3} placeholder="For example: I own it. Call the number on this page." />
              </label>
              <button type="submit" disabled={busy}>Send my claim</button>
            </form>
          </details>
        )
      )}

      <details>
        <summary>Suggest a change or report a mistake</summary>
        <form onSubmit={suggest} className="stack">
          <p>Fill in only what is wrong. Leave the rest empty. An admin checks it before anyone sees it.</p>
          <label>Phone<input name="phone" type="text" maxLength={30} /></label>
          <label>Website<input name="website" type="url" maxLength={200} placeholder="https://" /></label>
          <label>Booking link<input name="booking_url" type="url" maxLength={200} placeholder="https://" /></label>
          <label>Note about hours<input name="hours_note" type="text" maxLength={300} /></label>
          <label>Description<textarea name="description" rows={2} maxLength={600} /></label>
          <label>
            What is wrong, and how do you know?
            <textarea name="details" required minLength={3} maxLength={500} rows={3} />
          </label>
          <button type="submit" disabled={busy}>Send to an admin</button>
        </form>
      </details>

      <details>
        <summary>Offer a photo</summary>
        <p>JPEG, PNG or WebP, up to 5 MB. An admin approves it before it shows.</p>
        <label>
          <span className="sr-only">Choose a photo</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setBusy(true);
              setMessage('');
              apiUpload(`/api/businesses/${b.id}/images`, file, { alt: '' })
                .then(() => setMessage('Thank you. An admin will look at your photo.'))
                .catch((err) => setMessage(err instanceof ApiError ? err.message : 'Upload failed.'))
                .finally(() => setBusy(false));
            }}
          />
        </label>
      </details>

      <p role="status" aria-live="polite">{message}</p>
    </section>
  );
}
