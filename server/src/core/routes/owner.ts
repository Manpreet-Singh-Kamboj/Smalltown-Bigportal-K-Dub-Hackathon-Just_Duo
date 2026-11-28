import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { applyChange, type Json } from '../../platform/changelog';
import { requireSignedIn } from '../../platform/http';
import { saveImage, StorageError } from '../../platform/storage/storage';
import { managerRole } from '../businesses/access';

const MAX_GALLERY = 12;
const idParam = z.object({ id: z.string().max(100) });

interface GalleryImage {
  id: string;
  url: string;
  key: string;
  alt: string;
}

/** Records who supplied a field and when, so the page's "where this comes from" stays honest. */
function stamp(before: Record<string, unknown>, field: string) {
  const today = new Date().toISOString().slice(0, 10);
  const sources = ((before.sources as { fields: string[]; source: string; as_of: string }[]) ?? []).filter(
    (s) => !(s.fields.length === 1 && s.fields[0] === field),
  );
  sources.push({ fields: [field], source: 'Uploaded by the business', as_of: today });
  return { sources, last_updated: today };
}

/** Reads one uploaded file plus an optional text description (alt) sent before the file. */
async function readUpload(req: FastifyRequest) {
  const file = await req.file();
  if (!file) throw new StorageError('Choose an image to upload');
  const altField = file.fields.alt as { value?: unknown } | undefined;
  const alt = z.string().trim().max(200).catch('').parse(altField?.value ?? '');
  const data = await file.toBuffer();
  return { data, contentType: file.mimetype, alt };
}

/** Owners and admins manage the logo and the photo gallery of a business page. */
export async function ownerRoutes(app: FastifyInstance) {
  // Does the signed-in person manage this business? The page uses it to show the manage tools.
  app.get('/api/businesses/:id/mine', async (req) => {
    const { id } = idParam.parse(req.params);
    const as = await managerRole(req.user, id);
    return { canEdit: as !== null, as };
  });

  /** Shared by every route below: check the role, then change the record through applyChange. */
  async function manage(req: FastifyRequest, reason: string, change: (before: Record<string, unknown>) => Record<string, unknown>) {
    const { id } = idParam.parse(req.params);
    const as = await managerRole(req.user, id);
    if (!as) throw Object.assign(new Error('Only a verified owner or an admin can do that'), { statusCode: 403 });
    const entry = await applyChange({
      entityType: 'business',
      entityId: id,
      actor: { id: req.user!.id, role: as },
      source: as === 'admin' ? 'admin_edit' : 'owner_edit',
      reason,
      change: (before) => {
        if (!before) throw Object.assign(new Error('Business not found'), { statusCode: 404 });
        return change(before) as Json;
      },
    });
    return entry;
  }

  const gallery = (b: Record<string, unknown>) => ((b.gallery as GalleryImage[] | undefined) ?? []).slice();

  app.post('/api/businesses/:id/logo', { preHandler: requireSignedIn }, async (req) => {
    const { id } = idParam.parse(req.params);
    if (!(await managerRole(req.user, id)))
      throw Object.assign(new Error('Only a verified owner or an admin can do that'), { statusCode: 403 });
    const { data, contentType } = await readUpload(req);
    const { key, url } = await saveImage({ folder: `business-${id}`, data, contentType });
    await manage(req, 'Logo uploaded', (b) => ({ ...b, logo: { url, key }, ...stamp(b, 'logo') }));
    return { ok: true, url };
  });

  app.delete('/api/businesses/:id/logo', { preHandler: requireSignedIn }, async (req) => {
    await manage(req, 'Logo removed', (b) => ({ ...b, logo: null, ...stamp(b, 'logo') }));
    return { ok: true };
  });

  app.post('/api/businesses/:id/images', { preHandler: requireSignedIn }, async (req) => {
    const { id } = idParam.parse(req.params);
    if (!(await managerRole(req.user, id)))
      throw Object.assign(new Error('Only a verified owner or an admin can do that'), { statusCode: 403 });
    const { data, contentType, alt } = await readUpload(req);
    const { key, url } = await saveImage({ folder: `business-${id}`, data, contentType });
    const image: GalleryImage = { id: randomUUID(), url, key, alt };
    await manage(req, 'Photo added', (b) => {
      const list = gallery(b);
      if (list.length >= MAX_GALLERY) throw new StorageError(`A page can show up to ${MAX_GALLERY} photos`);
      return { ...b, gallery: [...list, image], ...stamp(b, 'gallery') };
    });
    return { ok: true, image };
  });

  // Removing a photo only takes it off the page. The file stays in storage so a rollback can bring it back.
  app.delete('/api/businesses/:id/images/:imageId', { preHandler: requireSignedIn }, async (req) => {
    const { imageId } = z.object({ imageId: z.string().max(100) }).parse(req.params);
    await manage(req, 'Photo removed', (b) => ({ ...b, gallery: gallery(b).filter((g) => g.id !== imageId), ...stamp(b, 'gallery') }));
    return { ok: true };
  });

  app.put('/api/businesses/:id/gallery', { preHandler: requireSignedIn }, async (req) => {
    const { order } = z.object({ order: z.array(z.string().max(100)).max(MAX_GALLERY) }).parse(req.body);
    await manage(req, 'Photos rearranged', (b) => {
      const byId = new Map(gallery(b).map((g) => [g.id, g]));
      const sorted = order.flatMap((i) => (byId.has(i) ? [byId.get(i)!] : []));
      const rest = gallery(b).filter((g) => !order.includes(g.id));
      return { ...b, gallery: [...sorted, ...rest], ...stamp(b, 'gallery') };
    });
    return { ok: true };
  });

  // Update alt text of one photo.
  app.patch('/api/businesses/:id/images/:imageId', { preHandler: requireSignedIn }, async (req) => {
    const { imageId } = z.object({ imageId: z.string().max(100) }).parse(req.params);
    const { alt } = z.object({ alt: z.string().trim().max(200) }).parse(req.body);
    await manage(req, 'Photo description changed', (b) => ({
      ...b,
      gallery: gallery(b).map((g) => (g.id === imageId ? { ...g, alt } : g)),
      ...stamp(b, 'gallery'),
    }));
    return { ok: true };
  });
}
