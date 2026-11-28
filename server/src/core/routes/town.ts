import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { ROOT_DIR, optional } from '../../config';

/**
 * The town's profile, notices and local news. Any town can run the portal by pointing
 * TOWN_DATA_DIR at a folder with its own town.json, notices.json and news.json.
 */
const dir = () => path.resolve(ROOT_DIR, optional('TOWN_DATA_DIR', 'data/seed'));

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir(), file), 'utf8')) as T;
  } catch {
    return fallback;
  }
}

interface Notice { id: string; kind: string; issued: string; text: string; street?: string | null; neighbourhood?: string | null; resolved?: string | null; source?: string }
interface Story { id: string; outlet_id: string; published: string; section: string; headline: string; summary: string; url: string }

export async function townRoutes(app: FastifyInstance) {
  app.get('/api/town', async () => {
    const town = readJson<Record<string, unknown>>('town.json', {});
    const notices = readJson<Notice[]>('notices.json', [])
      .sort((a, b) => b.issued.localeCompare(a.issued))
      .slice(0, 8);
    const news = readJson<{ outlets: { id: string; name: string; website: string }[]; stories: Story[] }>('news.json', { outlets: [], stories: [] });
    const outlets = new Map(news.outlets.map((o) => [o.id, o]));
    const stories = news.stories
      .sort((a, b) => b.published.localeCompare(a.published))
      .slice(0, 6)
      .map((s) => ({ ...s, outlet: outlets.get(s.outlet_id)?.name ?? '' }));
    // Stand-in photos (real, openly licensed, credited). A town can ship its own photos.json.
    const own = path.join(dir(), 'photos.json');
    const photosFile = fs.existsSync(own) ? own : path.resolve(ROOT_DIR, 'data/team/town_photos/photos.json');
    let photos: unknown[] = [];
    try { photos = (JSON.parse(fs.readFileSync(photosFile, 'utf8')) as { photos: unknown[] }).photos; } catch { /* no photos */ }
    return { town, notices, stories, photos };
  });
}
