// THE ONLY FILE THAT KNOWS THE "ARE YOU HUMAN?" CHECK IS CLOUDFLARE TURNSTILE.
// No SDK: Turnstile is one HTTPS call. Swapping to hCaptcha or reCAPTCHA means changing this file
// (and the script URL the browser loads, which it gets from scriptUrl below).
import { optional } from '../../config';

export const provider = {
  /** Public key the browser widget needs. Empty when the check is not set up. */
  siteKey: () => optional('TURNSTILE_SITE_KEY'),
  /** The script the sign-up page loads to show the widget. */
  scriptUrl: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
  configured: () => !!optional('TURNSTILE_SITE_KEY') && !!optional('TURNSTILE_SECRET_KEY'),

  /** Asks Cloudflare whether the token from the widget is real. Never throws: a failure means "not verified". */
  async verify(token: string, ip: string): Promise<boolean> {
    try {
      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: optional('TURNSTILE_SECRET_KEY'), response: token, remoteip: ip }),
        signal: AbortSignal.timeout(8000),
      });
      const data = (await res.json()) as { success?: boolean };
      return data.success === true;
    } catch {
      return false;
    }
  },
};
