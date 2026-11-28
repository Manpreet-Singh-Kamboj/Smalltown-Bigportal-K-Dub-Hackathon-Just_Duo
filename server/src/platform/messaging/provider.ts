// "Delivery" today = print to the server log and keep the last messages in memory.
import type { OutgoingMessage } from './messaging';

const sent: (OutgoingMessage & { at: string })[] = [];

export const provider = {
  async deliver(message: OutgoingMessage) {
    sent.unshift({ ...message, at: new Date().toISOString() });
    sent.length = Math.min(sent.length, 100);
    console.log(`[message] to=${message.to} subject="${message.subject}"`);
  },
  recent() {
    return sent;
  },
};
