import { provider } from './provider';

/**
 * We never send real email or SMS (out of scope). Messages are shown on screen or logged.
 * Callers use send(); a real sender would only need a new provider.ts.
 */
export interface OutgoingMessage {
  to: string;
  subject: string;
  body: string;
}

export async function send(message: OutgoingMessage) {
  await provider.deliver(message);
}

export function recentMessages() {
  return provider.recent();
}
