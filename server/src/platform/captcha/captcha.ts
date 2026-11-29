import { provider } from './provider';

/**
 * "Verify you are human" for sign-up. The rest of the app calls only these functions.
 * When no keys are set (local development), the check is switched off and the sign-up page shows no widget.
 */

/** What the browser needs to show the widget, or null when the check is off. */
export function captchaConfig(): { siteKey: string; scriptUrl: string } | null {
  return provider.configured() ? { siteKey: provider.siteKey(), scriptUrl: provider.scriptUrl } : null;
}

export async function verifyHuman(token: string | undefined, ip: string): Promise<boolean> {
  if (!provider.configured()) return true;
  if (!token) return false;
  return provider.verify(token, ip);
}

export function captchaEnabled() {
  return provider.configured();
}
