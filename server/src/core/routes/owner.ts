import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { applyChange, type Json } from '../../platform/changelog';
import { requireSignedIn } from '../../platform/http';
import { saveImage, StorageError } from '../../platform/storage/storage';
import { and, desc, eq, count, inArray } from 'drizzle-orm';
import { getDb } from '../../platform/database';
import { managerRole } from '../businesses/access';
import { applyFields, editSchema, flatten, SOURCE_LABELS } from '../businesses/edit';
import { businessRoles, businesses, reviewQueue } from '../db/schema';

const MAX_GALLERY = 12;
const MAX_FLYERS = 6;

const flyerDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-01').nullable();
export const flyerBody = z
  .object({
    template: z.enum(['menu', 'offer', 'notice']),
    theme: z.enum(['green', 'gold', 'plum', 'river', 'brick']),
    title: z.string().trim().min(1, 'Give the flyer a title').max(60),
    subtitle: z.string().trim().max(120),
    items: z.array(z.object({ name: z.string().trim().min(1).max(60), note: z.string().trim().max(60) })).max(12),
    footer: z.string().trim().max(160),
    starts: flyerDate,
    ends: flyerDate,
  })
  .strict()
  .refine((f) => !f.starts || !f.ends || f.starts <= f.ends, { message: 'The end date must be on or after the start date' });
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
  // "My business": pages this person runs (verified only), and claims still waiting for an admin.
  app.get('/api/me/businesses', { preHandler: requireSignedIn }, async (req) => {
    const db = getDb();
    const mine = await db
      .select({ id: businesses.id, name: businesses.name, category: businesses.category, role: businessRoles.role })
      .from(businessRoles)
      .innerJoin(businesses, eq(businesses.id, businessRoles.businessId))
      .where(and(eq(businessRoles.userId, req.user!.id), inArray(businessRoles.role, ['owner', 'manager']), eq(businesses.claimStatus, 'verified')));
    const waiting = await db
      .select({ id: businesses.id, name: businesses.name, category: businesses.category })
      .from(reviewQueue)
      .innerJoin(businesses, eq(businesses.id, reviewQueue.entityId))
      .where(and(eq(reviewQueue.itemType, 'claim'), eq(reviewQueue.submittedBy, req.user!.id), eq(reviewQueue.status, 'pending')));
    // Every claim this person has made, with where it stands.
    const claims = await db
      .select({ id: reviewQueue.id, businessId: businesses.id, name: businesses.name, status: reviewQueue.status, submittedAt: reviewQueue.createdAt, decidedAt: reviewQueue.decidedAt, note: reviewQueue.decisionNote })
      .from(reviewQueue)
      .innerJoin(businesses, eq(businesses.id, reviewQueue.entityId))
      .where(and(eq(reviewQueue.itemType, 'claim'), eq(reviewQueue.submittedBy, req.user!.id)))
      .orderBy(desc(reviewQueue.createdAt));
    // An approved claim for a page this person no longer runs was given up.
    const runs = new Set(mine.map((m) => m.id));
    const claimsOut = claims.map((c) => ({ ...c, status: c.status === 'approved' && !runs.has(c.businessId) ? 'released' : c.status }));
    return { businesses: mine, pendingClaims: waiting, claims: claimsOut };
  });

  // Does the signed-in person manage this business? The page uses it to show the manage tools.
  app.get('/api/businesses/:id/mine', async (req) => {
    const { id } = idParam.parse(req.params);
    const as = await managerRole(req.user, id);
    let myClaim: 'pending' | 'rejected' | null = null;
    if (req.user) {
      const rows = await getDb()
        .select({ status: reviewQueue.status })
        .from(reviewQueue)
        .where(and(eq(reviewQueue.itemType, 'claim'), eq(reviewQueue.entityId, id), eq(reviewQueue.submittedBy, req.user.id)));
      if (rows.some((r) => r.status === 'pending')) myClaim = 'pending';
      else if (rows.some((r) => r.status === 'rejected')) myClaim = 'rejected';
    }
    let takedownRequested = false;
    if (as) {
      const [w] = await getDb()
        .select({ id: reviewQueue.id })
        .from(reviewQueue)
        .where(and(eq(reviewQueue.itemType, 'takedown_request'), eq(reviewQueue.entityId, id), eq(reviewQueue.status, 'pending')));
      takedownRequested = !!w;
    }
    return { canEdit: as !== null, as, myClaim, takedownRequested };
  });

  /** Puts something in front of an admin. People can have at most 3 waiting items per business. */
  async function submit(req: FastifyRequest, itemType: string, payload: Record<string, unknown>) {
    const { id } = idParam.parse(req.params);
    const db = getDb();
    const [exists] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.id, id));
    if (!exists) throw Object.assign(new Error('Business not found'), { statusCode: 404 });
    const [{ n }] = await db
      .select({ n: count() })
      .from(reviewQueue)
      .where(and(eq(reviewQueue.entityId, id), eq(reviewQueue.submittedBy, req.user!.id), eq(reviewQueue.status, 'pending')));
    if (n >= 3) throw Object.assign(new Error('You already have 3 items waiting for review on this page. Please wait for an admin.'), { statusCode: 429 });
    const [item] = await db
      .insert(reviewQueue)
      .values({
        itemType,
        entityType: 'business',
        entityId: id,
        payload: { kind: itemType, business_id: id, submitted: new Date().toISOString(), status: 'pending', ...payload },
        submittedBy: req.user!.id,
      })
      .returning();
    return item;
  }

  const details = z.object({ details: z.string().trim().min(3, 'Tell us a little more').max(500) });

  // A claim must carry the business registration ID. An admin checks it against the town's records.
  // The ID is kept only in the review item (never on the public page or in the changelog).
  const claimBody = details.extend({
    registrationId: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/, 'Enter your business registration ID like 0000-0000-0000'),
  });

  const MAX_PENDING_CLAIMS = 2;
  const MAX_OWNED = 3;

  // A resident asks to become the owner. The page says "pending" until an admin decides.
  app.post('/api/businesses/:id/claim', { preHandler: requireSignedIn }, async (req) => {
    const { id } = idParam.parse(req.params);
    const { details: why, registrationId } = claimBody.parse(req.body);
    if (await managerRole(req.user, id)) throw Object.assign(new Error('You already manage this page'), { statusCode: 409 });
    const [b] = await getDb().select({ status: businesses.claimStatus }).from(businesses).where(eq(businesses.id, id));
    if (!b) throw Object.assign(new Error('Business not found'), { statusCode: 404 });
    if (b.status === 'verified') throw Object.assign(new Error('This page already has a verified owner'), { statusCode: 409 });
    const [mine] = await getDb()
      .select({ id: reviewQueue.id })
      .from(reviewQueue)
      .where(and(eq(reviewQueue.itemType, 'claim'), eq(reviewQueue.entityId, id), eq(reviewQueue.submittedBy, req.user!.id), eq(reviewQueue.status, 'pending')));
    if (mine) throw Object.assign(new Error('You already asked to claim this page'), { statusCode: 409 });
    const [turnedDown] = await getDb()
      .select({ id: reviewQueue.id })
      .from(reviewQueue)
      .where(and(eq(reviewQueue.itemType, 'claim'), eq(reviewQueue.entityId, id), eq(reviewQueue.submittedBy, req.user!.id), eq(reviewQueue.status, 'rejected')));
    if (turnedDown) throw Object.assign(new Error('Your earlier claim for this page was not approved. Please contact the town office.'), { statusCode: 403 });

    // One account can't claim the whole town: at most MAX_PENDING_CLAIMS waiting, and MAX_OWNED verified pages.
    // An admin can still make someone the owner of more by approving by hand.
    const [{ waiting }] = await getDb()
      .select({ waiting: count() })
      .from(reviewQueue)
      .where(and(eq(reviewQueue.itemType, 'claim'), eq(reviewQueue.submittedBy, req.user!.id), eq(reviewQueue.status, 'pending')));
    if (waiting >= MAX_PENDING_CLAIMS)
      throw Object.assign(new Error(`You already have ${waiting} claims waiting for review. Please wait for an admin to decide those first.`), { statusCode: 429 });
    const [{ owned }] = await getDb()
      .select({ owned: count() })
      .from(businessRoles)
      .innerJoin(businesses, eq(businesses.id, businessRoles.businessId))
      .where(and(eq(businessRoles.userId, req.user!.id), eq(businessRoles.role, 'owner'), eq(businesses.claimStatus, 'verified')));
    if (owned >= MAX_OWNED)
      throw Object.assign(new Error(`One account can own up to ${MAX_OWNED} business pages. Please contact the town office if you run more.`), { statusCode: 403 });

    const item = await submit(req, 'claim', { details: why, registration_id: registrationId });
    await applyChange({
      entityType: 'business',
      entityId: id,
      actor: { id: req.user!.id, role: req.user!.role },
      source: 'claim_submitted',
      queueItemId: item.id,
      reason: 'Someone asked to claim this page',
      change: (before) => {
        const claim = (before?.claim as { status?: string } | undefined) ?? {};
        if (!before || claim.status === 'pending') return before;
        return { ...before, claim: { status: 'pending', owner_user_id: null } };
      },
    });
    return { ok: true };
  });

  // Taking a page off the public site:
  //  - an owner can only ASK. It stays public until an admin approves (review queue).
  //  - nobody takes a page down straight away, admins included: they decide from the queue.
  //  - putting it back is immediate for the owner and for admins.
  // Nothing is ever deleted: the page keeps its data and history.
  const takedownBody = z.object({ takenDown: z.boolean(), details: z.string().trim().max(500).optional() });
  app.post('/api/businesses/:id/takedown', { preHandler: requireSignedIn }, async (req) => {
    const { id } = idParam.parse(req.params);
    const { takenDown, details: why } = takedownBody.parse(req.body);
    const as = await managerRole(req.user, id);
    if (!as) throw Object.assign(new Error('Only the verified owner or an admin can do this'), { statusCode: 403 });

    if (takenDown && as === 'admin') throw Object.assign(new Error('Pages are taken down only when an owner asks and an admin approves it in the review queue'), { statusCode: 403 });
    if (takenDown) {
      const [waiting] = await getDb()
        .select({ id: reviewQueue.id })
        .from(reviewQueue)
        .where(and(eq(reviewQueue.itemType, 'takedown_request'), eq(reviewQueue.entityId, id), eq(reviewQueue.status, 'pending')));
      if (waiting) throw Object.assign(new Error('You already asked to take this page down. An admin will decide.'), { statusCode: 409 });
      await submit(req, 'takedown_request', { details: why || 'The owner asked to take this page off the site.' });
      return { ok: true, queued: true };
    }

    const today = new Date().toISOString().slice(0, 10);
    await applyChange({
      entityType: 'business',
      entityId: id,
      actor: { id: req.user!.id, role: req.user!.role },
      source: as === 'admin' ? 'admin_edit' : 'owner_edit',
      reason: takenDown ? 'Page taken off the public site' : 'Page put back on the public site',
      change: (before) => {
        if (!before) throw Object.assign(new Error('Business not found'), { statusCode: 404 });
        return { ...before, taken_down: takenDown, last_updated: today };
      },
    });
    return { ok: true, takenDown };
  });

  // The owner gives up the page. It goes back to "unclaimed" and anyone can claim it again.
  app.post('/api/businesses/:id/unclaim', { preHandler: requireSignedIn }, async (req) => {
    const { id } = idParam.parse(req.params);
    const db = getDb();
    const [role] = await db
      .select({ role: businessRoles.role })
      .from(businessRoles)
      .where(and(eq(businessRoles.userId, req.user!.id), eq(businessRoles.businessId, id), eq(businessRoles.role, 'owner')));
    if (!role) throw Object.assign(new Error('Only the verified owner can give up this page'), { statusCode: 403 });
    await db.transaction(async (tx) => {
      await applyChange(
        {
          entityType: 'business',
          entityId: id,
          actor: { id: req.user!.id, role: req.user!.role },
          source: 'owner_edit',
          reason: 'Owner gave up the page',
          change: (before) => {
            if (!before) throw Object.assign(new Error('Business not found'), { statusCode: 404 });
            return { ...before, claim: { status: 'unclaimed', owner_user_id: null } };
          },
        },
        tx,
      );
      await tx.delete(businessRoles).where(and(eq(businessRoles.userId, req.user!.id), eq(businessRoles.businessId, id)));
    });
    return { ok: true };
  });

  // Owners and admins: goes live now. Everyone else: goes to the queue as a suggestion.
  const editBody = z.object({ fields: editSchema, details: z.string().trim().max(500).optional() });
  app.post('/api/businesses/:id/edit', { preHandler: requireSignedIn }, async (req) => {
    const { id } = idParam.parse(req.params);
    const { fields, details: why } = editBody.parse(req.body);
    const flat = flatten(fields);
    if (Object.keys(flat).length === 0) throw Object.assign(new Error('Change at least one thing'), { statusCode: 400 });
    const as = await managerRole(req.user, id);

    if (as) {
      await manage(req, 'Details edited', (b) => applyFields(b, flat, as === 'admin' ? SOURCE_LABELS.admin : SOURCE_LABELS.owner));
      return { ok: true, live: true };
    }
    if ('owner_text' in flat) throw Object.assign(new Error('Only the verified owner can write the owner note'), { statusCode: 403 });
    if (!why || why.length < 3) throw Object.assign(new Error('Tell us how you know, so an admin can check it'), { statusCode: 400 });
    await submit(req, 'edit', { details: why, proposed: flat });
    return { ok: true, live: false };
  });

  // "This looks wrong." Anyone signed in can flag; an admin reads it.
  app.post('/api/businesses/:id/flag', { preHandler: requireSignedIn }, async (req) => {
    const { details: why } = details.parse(req.body);
    await submit(req, 'correction_flag', { details: why });
    return { ok: true };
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
    const { data, contentType } = await readUpload(req);
    const { key, url } = await saveImage({ folder: `business-${id}`, data, contentType });
    if (!(await managerRole(req.user, id))) {
      await submit(req, 'business_image', { as: 'logo', url, key, details: 'Offered a logo' });
      return { ok: true, queued: true };
    }
    await manage(req, 'Logo uploaded', (b) => ({ ...b, logo: { url, key }, ...stamp(b, 'logo') }));
    return { ok: true, url };
  });

  app.delete('/api/businesses/:id/logo', { preHandler: requireSignedIn }, async (req) => {
    await manage(req, 'Logo removed', (b) => ({ ...b, logo: null, ...stamp(b, 'logo') }));
    return { ok: true };
  });

  app.post('/api/businesses/:id/images', { preHandler: requireSignedIn }, async (req) => {
    const { id } = idParam.parse(req.params);
    const { data, contentType, alt } = await readUpload(req);
    const { key, url } = await saveImage({ folder: `business-${id}`, data, contentType });
    if (!(await managerRole(req.user, id))) {
      await submit(req, 'business_image', { as: 'gallery', url, key, alt, details: 'Offered a photo' });
      return { ok: true, queued: true };
    }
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

  // Flyers: a menu, offer or notice the owner builds from a template. Shown to visitors under "See deals".
  // Stored on the business record, so every change goes through the changelog like any other page edit.
  const flyers = (b: Record<string, unknown>) => ((b.flyers as { id: string }[] | undefined) ?? []).slice();

  app.post('/api/businesses/:id/flyers', { preHandler: requireSignedIn }, async (req) => {
    const flyer = flyerBody.parse(req.body);
    const newId = `fl_${randomUUID().slice(0, 8)}`;
    await manage(req, 'Flyer added', (b) => {
      if (flyers(b).length >= MAX_FLYERS) throw Object.assign(new Error(`A page can have up to ${MAX_FLYERS} flyers. Remove one first.`), { statusCode: 400 });
      return { ...b, flyers: [...flyers(b), { id: newId, ...flyer }], ...stamp(b, 'flyers') };
    });
    return { ok: true, id: newId };
  });

  app.put('/api/businesses/:id/flyers/:flyerId', { preHandler: requireSignedIn }, async (req) => {
    const { flyerId } = z.object({ flyerId: z.string().max(50) }).parse(req.params);
    const flyer = flyerBody.parse(req.body);
    await manage(req, 'Flyer edited', (b) => {
      if (!flyers(b).some((f) => f.id === flyerId)) throw Object.assign(new Error('Flyer not found'), { statusCode: 404 });
      return { ...b, flyers: flyers(b).map((f) => (f.id === flyerId ? { id: flyerId, ...flyer } : f)), ...stamp(b, 'flyers') };
    });
    return { ok: true };
  });

  app.delete('/api/businesses/:id/flyers/:flyerId', { preHandler: requireSignedIn }, async (req) => {
    const { flyerId } = z.object({ flyerId: z.string().max(50) }).parse(req.params);
    await manage(req, 'Flyer removed', (b) => ({ ...b, flyers: flyers(b).filter((f) => f.id !== flyerId), ...stamp(b, 'flyers') }));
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
