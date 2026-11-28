import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { ROOT_DIR, optional } from '../../config';
import { getDb } from '../../platform/database';
import { MIN_GROUP_SIZE } from '../../platform';
import { businesses } from '../db/schema';

/**
 * Groups and clubs, makers and their work, and the small signals around a business (owner updates,
 * neighbours' shoutouts, followers). These come from the town's data files, so another town can
 * point TOWN_DATA_DIR at its own. Everything is read-only, and people are shown as first name and
 * last initial only. Counts below the minimum group size are hidden.
 */
const dir = () => path.resolve(ROOT_DIR, optional('TOWN_DATA_DIR', 'data/seed'));
const cache = new Map<string, unknown>();
function read<T>(file: string, fallback: T): T {
  if (!cache.has(file)) {
    try { cache.set(file, JSON.parse(fs.readFileSync(path.join(dir(), file), 'utf8'))); } catch { cache.set(file, fallback); }
  }
  return cache.get(file) as T;
}

interface SeedUser { id: string; display_name: string; account_status: string }
interface Group { id: string; name: string; description: string; kind: string; verification: string; membership_policy: string; meets: { schedule: string; venue: { kind: string; id: string } | null } | null; website: string | null }
interface Work { id: string; title: string; medium: string; series: string | null; year: number | null; depicts_place_id: string | null; ownership: string }
interface Creator { id: string; name: string; discipline: string; bio: string; website: string | null; works: Work[] }
interface Update { id: string; business_id: string; kind: string; created: string; expires: string | null; text: string; url: string | null }
interface Shoutout { id: string; author_user_id: string; business_id: string; status: string; text: string; created: string }
interface Reaction { target_kind: string; target_id: string; kind: string }

const safe = (n: number) => (n >= MIN_GROUP_SIZE ? n : null);
function publicName(userId: string) {
  const u = read<SeedUser[]>('users.json', []).find((x) => x.id === userId);
  if (!u || u.account_status !== 'active') return 'A neighbour';
  const parts = u.display_name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}

export async function communityRoutes(app: FastifyInstance) {
  const db = getDb();

  app.get('/api/groups', async () => {
    const town = read<{ places: { id: string; name: string }[] }>('town.json', { places: [] });
    const members = read<{ group_id: string; status: string }[]>('memberships.json', []);
    const follows = read<{ target_kind: string; target_id: string }[]>('follows.json', []);
    const bizRows = await db.select({ id: businesses.id, name: businesses.name }).from(businesses);
    const bizName = new Map(bizRows.map((b) => [b.id, b.name]));
    const places = new Map(town.places.map((p) => [p.id, p.name]));
    const groups = read<Group[]>('groups.json', [])
      .filter((g) => g.kind !== 'online')
      .map((g) => ({
        id: g.id,
        name: g.name,
        description: g.description,
        kind: g.kind,
        verified: g.verification === 'verified',
        joinBy: g.membership_policy,
        schedule: g.meets?.schedule ?? null,
        venue: g.meets?.venue ? { name: g.meets.venue.kind === 'business' ? bizName.get(g.meets.venue.id) ?? null : places.get(g.meets.venue.id) ?? null, businessId: g.meets.venue.kind === 'business' ? g.meets.venue.id : null } : null,
        website: g.website,
        members: safe(members.filter((m) => m.group_id === g.id && m.status === 'active').length),
        followers: safe(follows.filter((f) => f.target_kind === 'group' && f.target_id === g.id).length),
      }));
    return { groups };
  });

  app.get('/api/makers', async () => {
    const follows = read<{ target_kind: string; target_id: string }[]>('follows.json', []);
    const makers = read<Creator[]>('creators.json', []).map((c) => ({
      id: c.id,
      name: c.name,
      discipline: c.discipline,
      bio: c.bio,
      website: c.website,
      works: c.works.filter((w) => w.ownership === 'confirmed').map((w) => ({ id: w.id, title: w.title, medium: w.medium, series: w.series, year: w.year, placeId: w.depicts_place_id })),
      followers: safe(follows.filter((f) => f.target_kind === 'creator' && f.target_id === c.id).length),
    }));
    // Real public-domain artworks, shown only as examples of the kind of work we hope to host here.
    const met = read<{ works: { id: string; title: string; maker: string | null; date: string | null; medium: string | null; museum_credit_line: string | null; image_small_url: string | null; object_url: string; license: string }[] }>('../open/met_works.json', { works: [] });
    return { makers, examples: met.works.slice(0, 10).map((w) => ({ id: w.id, title: w.title, maker: w.maker, date: w.date, medium: w.medium, credit: w.museum_credit_line, image: w.image_small_url, url: w.object_url, license: w.license })) };
  });

  app.get('/api/businesses/:id/community', async (req) => {
    const { id } = z.object({ id: z.string().max(100) }).parse(req.params);
    const today = new Date().toISOString().slice(0, 10);
    const reactions = read<Reaction[]>('reactions.json', []);
    const thanks = (kind: string, targetId: string) => safe(reactions.filter((r) => r.target_kind === kind && r.target_id === targetId).length);
    const updates = read<Update[]>('business_updates.json', [])
      .filter((u) => u.business_id === id && (!u.expires || u.expires >= today))
      .sort((a, b) => b.created.localeCompare(a.created))
      .slice(0, 4)
      .map((u) => ({ id: u.id, kind: u.kind, created: u.created, text: u.text, url: u.url, reactions: thanks('business_update', u.id) }));
    const shoutouts = read<Shoutout[]>('shoutouts.json', [])
      .filter((s) => s.business_id === id && s.status === 'approved')
      .sort((a, b) => b.created.localeCompare(a.created));
    const followers = read<{ target_kind: string; target_id: string }[]>('follows.json', []).filter((f) => f.target_kind === 'business' && f.target_id === id).length;
    return {
      updates,
      shoutouts: { total: shoutouts.length, items: shoutouts.slice(0, 5).map((s) => ({ id: s.id, name: publicName(s.author_user_id), text: s.text, created: s.created, reactions: thanks('shoutout', s.id) })) },
      followers: safe(followers),
    };
  });
}
