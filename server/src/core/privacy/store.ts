import { eq } from 'drizzle-orm';
import { registerEntity, type Json } from '../../platform/changelog';
import { getDb } from '../../platform/database';
import { siteSettings } from '../db/schema';

/**
 * The privacy policy page text. An admin edits it (Admin, Privacy policy); everyone can read it.
 * Stored as plain text with three simple rules, read by web/src/core/PolicyText.tsx:
 *   "## " starts a heading, "- " starts a bullet point, an empty line starts a new paragraph.
 * Saved through applyChange(), so every edit is in the change history and can be rolled back.
 */
export const PRIVACY_KEY = 'privacy_policy';
export const MAX_PRIVACY_CHARS = 20000;

export interface PrivacyPolicy {
  text: string;
}

export async function readPrivacy(): Promise<{ text: string | null; updatedAt: string | null }> {
  const [row] = await getDb().select({ data: siteSettings.data, updatedAt: siteSettings.updatedAt }).from(siteSettings).where(eq(siteSettings.key, PRIVACY_KEY));
  const text = (row?.data as PrivacyPolicy | undefined)?.text;
  return { text: typeof text === 'string' && text.trim() ? text : null, updatedAt: row ? row.updatedAt.toISOString() : null };
}

export function registerPrivacyEntity() {
  registerEntity('privacy_policy', {
    async load(tx, id) {
      const [row] = await tx.select({ data: siteSettings.data }).from(siteSettings).where(eq(siteSettings.key, id));
      return (row?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      if (value === null) {
        await tx.delete(siteSettings).where(eq(siteSettings.key, id));
        return;
      }
      await tx.insert(siteSettings).values({ key: id, data: value }).onConflictDoUpdate({ target: siteSettings.key, set: { data: value, updatedAt: new Date() } });
    },
  });
}
