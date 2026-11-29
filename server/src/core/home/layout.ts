import { eq } from 'drizzle-orm';
import { registerEntity, type Json } from '../../platform/changelog';
import { getDb } from '../../platform/database';
import { siteSettings } from '../db/schema';

/** The home page sections an admin can move or hide. Order here is the default order. */
export const HOME_SECTIONS = [
  { id: 'hero', label: 'Welcome banner and search' },
  { id: 'categories', label: 'Find what you need (categories)' },
  { id: 'about', label: 'About the town' },
  { id: 'modules', label: 'Sections from switched-on modules (for example this weekend)' },
  { id: 'year', label: "The town's year" },
  { id: 'open', label: 'Open right now' },
  { id: 'photos', label: 'Town in pictures' },
  { id: 'news', label: "What's happening (notices and news)" },
  { id: 'paths', label: 'Visiting, living here, running a business' },
  { id: 'places', label: 'Landmarks and public places' },
  { id: 'hoods', label: 'Neighbourhoods' },
] as const;

export interface HomeLayout {
  sections: { id: string; visible: boolean }[];
}

export const DEFAULT_LAYOUT: HomeLayout = { sections: HOME_SECTIONS.map((s) => ({ id: s.id, visible: true })) };

/** Keeps only known sections, drops repeats, and adds any new section at the end (shown). */
export function cleanLayout(saved: unknown): HomeLayout {
  const known = new Set<string>(HOME_SECTIONS.map((s) => s.id));
  const seen = new Set<string>();
  const out: HomeLayout['sections'] = [];
  const list = (saved as HomeLayout | null)?.sections;
  for (const s of Array.isArray(list) ? list : []) {
    if (s && known.has(s.id) && !seen.has(s.id)) {
      seen.add(s.id);
      out.push({ id: s.id, visible: s.visible !== false });
    }
  }
  for (const s of HOME_SECTIONS) if (!seen.has(s.id)) out.push({ id: s.id, visible: true });
  return { sections: out };
}

export async function readLayout(): Promise<HomeLayout> {
  const [row] = await getDb().select({ data: siteSettings.data }).from(siteSettings).where(eq(siteSettings.key, 'home_layout'));
  return row ? cleanLayout(row.data) : DEFAULT_LAYOUT;
}

/** Teaches the changelog how to load and save the home layout (so it can be rolled back). */
export function registerHomeLayoutEntity() {
  registerEntity('home_layout', {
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
