import { eq } from 'drizzle-orm';
import { registerEntity, type Json } from '../../platform/changelog';
import { getDb } from '../../platform/database';
import { siteSettings } from '../db/schema';
import { DEFAULT_SELECTION, cleanSelection, themeCss, type ThemeSelection } from './tokens';

const KEY = 'site_theme';

// The theme is read on every page the server builds, so keep it for a short while. A save clears it.
let cache: { sel: ThemeSelection; css: string; at: number } | null = null;
export const clearThemeCache = () => { cache = null; };

export async function readTheme(): Promise<{ sel: ThemeSelection; css: string }> {
  if (cache && Date.now() - cache.at < 30_000) return cache;
  let sel = DEFAULT_SELECTION;
  try {
    const [row] = await getDb().select({ data: siteSettings.data }).from(siteSettings).where(eq(siteSettings.key, KEY));
    if (row) sel = cleanSelection(row.data);
  } catch {
    // If the database is slow or down, the page still draws with the default look.
  }
  cache = { sel, css: themeCss(sel), at: Date.now() };
  return cache;
}

/** Teaches the changelog how to load and save the site design, so a change can be rolled back. */
export function registerThemeEntity() {
  registerEntity('site_theme', {
    async load(tx, id) {
      const [row] = await tx.select({ data: siteSettings.data }).from(siteSettings).where(eq(siteSettings.key, id));
      return (row?.data as Json) ?? null;
    },
    async save(tx, id, value) {
      clearThemeCache();
      if (value === null) {
        await tx.delete(siteSettings).where(eq(siteSettings.key, id));
        return;
      }
      await tx.insert(siteSettings).values({ key: id, data: value }).onConflictDoUpdate({ target: siteSettings.key, set: { data: value, updatedAt: new Date() } });
    },
  });
}

export const THEME_KEY = KEY;
