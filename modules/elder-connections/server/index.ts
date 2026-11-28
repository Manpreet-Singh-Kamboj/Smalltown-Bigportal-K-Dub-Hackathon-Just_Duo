import type { FastifyPluginAsync } from 'fastify';
import { and, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
// Modules may import ONLY from '@platform' (never core internals or other modules).
import {
  applyChange,
  businesses,
  getDb,
  managerRole,
  MIN_GROUP_SIZE,
  registerFeedSource,
  registerMeta, registerSitemap,
  registerQueueType,
  requireSignedIn,
  reviewQueue,
  sendMessage,
  users,
  type Json,
} from '@platform';
import { ecExperiences, ecHosts, ecIntros, ecOffers, ecRsvps } from '../db/schema';
import { registerElderEntities } from './entity';
import { CATEGORIES, MEET_NOTE, type ExperienceRecord, type HostRecord, type OfferRecord } from './types';

const fail = (message: string, statusCode: number) => Object.assign(new Error(message), { statusCode });
const publicBase = () => (process.env.PUBLIC_BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
const firstAndInitial = (name: string) => {
  const p = name.trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0];
};
const categoryKeys = Object.keys(CATEGORIES) as [keyof typeof CATEGORIES, ...(keyof typeof CATEGORIES)[]];

const plugin: FastifyPluginAsync = async (app) => {
  const db = getDb();
  registerElderEntities();

  // ---- what an admin can approve
  const approveInto = (entityType: string, key: 'host' | 'experience' | 'offer') =>
    async (tx: Parameters<Parameters<typeof registerQueueType>[1]['onApprove']>[0], item: { id: string; payload: unknown }, admin: { id: string; role: string }) => {
      const record = (item.payload as Record<string, { id: string }>)[key];
      if (!record) throw fail('This submission has no details to publish. Please reject it.', 409);
      await applyChange({ entityType, entityId: record.id, actor: admin, source: 'queue_approval', queueItemId: item.id, reason: 'Approved', change: () => ({ ...record, status: 'approved' }) as unknown as Json }, tx);
    };
  registerQueueType('ec_host', { label: 'Host application', onApprove: approveInto('ec_host', 'host') as never });
  registerQueueType('ec_experience', { label: 'New experience', onApprove: approveInto('ec_experience', 'experience') as never });
  registerQueueType('ec_offer', { label: 'Mentoring profile', onApprove: approveInto('ec_offer', 'offer') as never });

  // ---- reading helpers
  const approvedHosts = async () => (await db.select({ data: ecHosts.data }).from(ecHosts).where(and(eq(ecHosts.status, 'approved'), isNull(ecHosts.deletedAt)))).map((r) => r.data as HostRecord);
  const approvedExperiences = async () => (await db.select({ data: ecExperiences.data }).from(ecExperiences).where(and(eq(ecExperiences.status, 'approved'), isNull(ecExperiences.deletedAt)))).map((r) => r.data as ExperienceRecord);
  const publicHost = (h: HostRecord) => ({ id: h.id, kind: h.kind, name: h.name, about: h.about, neighbourhood: h.neighbourhood, businessId: h.kind === 'business' ? h.ref_id : null });

  /** People going, per session (party sizes added up). */
  async function goingBySession(experienceIds: string[]) {
    if (!experienceIds.length) return new Map<string, number>();
    const rows = await db
      .select({ s: ecRsvps.sessionId, n: sql<number>`coalesce(sum(${ecRsvps.partySize}), 0)::int` })
      .from(ecRsvps)
      .where(and(inArray(ecRsvps.experienceId, experienceIds), eq(ecRsvps.status, 'going')))
      .groupBy(ecRsvps.sessionId);
    return new Map(rows.map((r) => [r.s, r.n]));
  }

  const upcoming = (e: ExperienceRecord, now = new Date()) => e.sessions.filter((s) => new Date(s.starts).getTime() > now.getTime() - 2 * 3600 * 1000);

  // ---- the weekend hub reads our sessions through the shared "weekend" feed
  registerFeedSource('weekend', 'elder-connections', async (range) => {
    const [exps, hosts] = await Promise.all([approvedExperiences(), approvedHosts()]);
    const hostName = new Map(hosts.map((h) => [h.id, h.name]));
    return exps.flatMap((e) =>
      hostName.has(e.host_id)
        ? e.sessions
            .filter((s) => new Date(s.starts) >= range.from && new Date(s.starts) <= range.to)
            .map((s) => ({
              id: `${e.id}:${s.id}`,
              source: 'elder-connections',
              kind: 'experience',
              title: e.title,
              summary: e.summary,
              startsAt: s.starts,
              endsAt: new Date(new Date(s.starts).getTime() + e.duration_minutes * 60000).toISOString(),
              where: hostName.get(e.host_id) ?? 'Fergie',
              url: `/community-connections/experiences/${e.id}`,
              free: e.free,
            }))
        : [],
    );
  });

  // ---- experiences
  app.get('/experiences', async (req) => {
    const q = z.object({ category: z.enum(categoryKeys).optional() }).parse(req.query);
    const [exps, hosts] = await Promise.all([approvedExperiences(), approvedHosts()]);
    const hostById = new Map(hosts.map((h) => [h.id, h]));
    const going = await goingBySession(exps.map((e) => e.id));
    const items = exps
      .filter((e) => hostById.has(e.host_id) && (!q.category || e.category === q.category) && upcoming(e).length)
      .map((e) => {
        const next = upcoming(e).sort((a, b) => a.starts.localeCompare(b.starts))[0];
        return { id: e.id, title: e.title, category: e.category, summary: e.summary, durationMinutes: e.duration_minutes, free: e.free, minAge: e.min_age, host: publicHost(hostById.get(e.host_id)!), nextStarts: next.starts, nextSpotsLeft: Math.max(0, e.capacity - (going.get(next.id) ?? 0)) };
      })
      .sort((a, b) => a.nextStarts.localeCompare(b.nextStarts));
    return { categories: CATEGORIES, experiences: items };
  });

  app.get('/experiences/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string().max(120) }).parse(req.params);
    const [row] = await db.select({ data: ecExperiences.data }).from(ecExperiences).where(and(eq(ecExperiences.id, id), eq(ecExperiences.status, 'approved'), isNull(ecExperiences.deletedAt)));
    const e = row?.data as ExperienceRecord | undefined;
    if (!e) return reply.code(404).send({ error: 'Experience not found' });
    const [host] = (await approvedHosts()).filter((h) => h.id === e.host_id);
    if (!host) return reply.code(404).send({ error: 'Experience not found' });
    const going = await goingBySession([id]);
    const mine = req.user ? await db.select({ s: ecRsvps.sessionId, party: ecRsvps.partySize }).from(ecRsvps).where(and(eq(ecRsvps.userId, req.user.id), eq(ecRsvps.experienceId, id), eq(ecRsvps.status, 'going'))) : [];
    return {
      experience: {
        id: e.id, title: e.title, category: e.category, summary: e.summary, description: e.description, durationMinutes: e.duration_minutes,
        capacity: e.capacity, accessibility: e.accessibility, bring: e.bring, minAge: e.min_age, free: e.free,
        sessions: upcoming(e).map((s) => ({ id: s.id, starts: s.starts, spotsLeft: Math.max(0, e.capacity - (going.get(s.id) ?? 0)), mine: mine.find((m) => m.s === s.id)?.party ?? 0 })),
      },
      host: publicHost(host),
      meetNote: MEET_NOTE,
    };
  });

  app.post('/rsvp', { preHandler: requireSignedIn }, async (req) => {
    const b = z.object({ experienceId: z.string().max(120), sessionId: z.string().max(140), status: z.enum(['going', 'cancelled']), partySize: z.number().int().min(1).max(4).default(1) }).parse(req.body);
    const [row] = await db.select({ data: ecExperiences.data }).from(ecExperiences).where(and(eq(ecExperiences.id, b.experienceId), eq(ecExperiences.status, 'approved'), isNull(ecExperiences.deletedAt)));
    const e = row?.data as ExperienceRecord | undefined;
    const session = e?.sessions.find((s) => s.id === b.sessionId);
    if (!e || !session) throw fail('Session not found', 404);
    if (new Date(session.starts) < new Date()) throw fail('That session has already happened', 409);
    if (b.status === 'going') {
      const going = (await goingBySession([e.id])).get(session.id) ?? 0;
      const [mine] = await db.select({ p: ecRsvps.partySize, s: ecRsvps.status }).from(ecRsvps).where(and(eq(ecRsvps.userId, req.user!.id), eq(ecRsvps.experienceId, e.id), eq(ecRsvps.sessionId, session.id)));
      const already = mine?.s === 'going' ? mine.p : 0;
      if (going - already + b.partySize > e.capacity) throw fail(`Only ${Math.max(0, e.capacity - (going - already))} places are left.`, 409);
    }
    await db.insert(ecRsvps).values({ userId: req.user!.id, experienceId: e.id, sessionId: session.id, status: b.status, partySize: b.partySize }).onConflictDoUpdate({ target: [ecRsvps.userId, ecRsvps.experienceId, ecRsvps.sessionId], set: { status: b.status, partySize: b.partySize } });
    return { ok: true };
  });

  // ---- hosts
  app.get('/hosts', async () => {
    const [hosts, exps] = await Promise.all([approvedHosts(), approvedExperiences()]);
    return { hosts: hosts.map((h) => ({ ...publicHost(h), experiences: exps.filter((e) => e.host_id === h.id && upcoming(e).length).length })) };
  });

  app.get('/hosts/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string().max(120) }).parse(req.params);
    const host = (await approvedHosts()).find((h) => h.id === id);
    if (!host) return reply.code(404).send({ error: 'Host not found' });
    const exps = (await approvedExperiences()).filter((e) => e.host_id === id && upcoming(e).length);
    return { host: publicHost(host), experiences: exps.map((e) => ({ id: e.id, title: e.title, summary: e.summary, category: e.category, nextStarts: upcoming(e).sort((a, b) => a.starts.localeCompare(b.starts))[0].starts })) };
  });

  const hostSchema = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('business'), businessId: z.string().max(100), about: z.string().trim().min(10).max(500) }),
    z.object({ kind: z.literal('group'), name: z.string().trim().min(3).max(100), about: z.string().trim().min(10).max(500) }),
    z.object({ kind: z.literal('elder'), about: z.string().trim().min(10).max(500) }),
  ]);
  async function pendingCount(userId: string, itemType: string) {
    const [{ n }] = await db.select({ n: count() }).from(reviewQueue).where(and(eq(reviewQueue.itemType, itemType), eq(reviewQueue.submittedBy, userId), eq(reviewQueue.status, 'pending')));
    return n;
  }

  app.post('/hosts', { preHandler: requireSignedIn }, async (req) => {
    const b = hostSchema.parse(req.body);
    if ((await pendingCount(req.user!.id, 'ec_host')) >= 2) throw fail('You already have applications waiting for review.', 429);
    let name: string;
    let refId: string | null = null;
    if (b.kind === 'business') {
      if (!(await managerRole(req.user, b.businessId)) || req.user!.role === 'admin') throw fail('Only the verified owner of a business can apply as that business.', 403);
      const [biz] = await db.select({ name: businesses.name }).from(businesses).where(eq(businesses.id, b.businessId));
      if (!biz) throw fail('Business not found', 404);
      name = biz.name;
      refId = b.businessId;
    } else if (b.kind === 'group') name = b.name;
    else name = firstAndInitial(req.user!.displayName);

    const host: HostRecord = { id: `host_${crypto.randomUUID().slice(0, 8)}`, kind: b.kind, ref_id: refId, name, about: b.about, neighbourhood: null, status: 'pending', rep_user_id: req.user!.id, source: 'resident application' };
    await db.insert(reviewQueue).values({ itemType: 'ec_host', entityType: 'ec_host', entityId: host.id, submittedBy: req.user!.id, payload: { kind: 'ec_host', details: `${name} (${b.kind}): ${b.about}`, host } });
    return { ok: true };
  });

  const experienceSchema = z.object({
    hostId: z.string().max(120),
    title: z.string().trim().min(5).max(120),
    category: z.enum(categoryKeys),
    summary: z.string().trim().min(10).max(200),
    description: z.string().trim().min(20).max(1000),
    durationMinutes: z.number().int().min(15).max(480),
    capacity: z.number().int().min(1).max(50),
    accessibility: z.string().trim().min(3).max(200),
    bring: z.string().trim().max(200).default('Nothing needed'),
    minAge: z.number().int().min(5).max(18).nullable().default(null),
    sessions: z.array(z.string().datetime()).min(1).max(8),
  });
  app.post('/experiences', { preHandler: requireSignedIn }, async (req) => {
    const b = experienceSchema.parse(req.body);
    const [h] = await db.select({ data: ecHosts.data }).from(ecHosts).where(and(eq(ecHosts.id, b.hostId), eq(ecHosts.status, 'approved'), isNull(ecHosts.deletedAt)));
    const host = h?.data as HostRecord | undefined;
    if (!host || host.rep_user_id !== req.user!.id) throw fail('You can only add experiences for an approved host you speak for.', 403);
    if ((await pendingCount(req.user!.id, 'ec_experience')) >= 3) throw fail('You already have 3 experiences waiting for review.', 429);
    if (b.sessions.some((s) => new Date(s) < new Date())) throw fail('Sessions must be in the future.', 400);
    const id = `exp_${crypto.randomUUID().slice(0, 8)}`;
    const experience: ExperienceRecord = { id, host_id: b.hostId, title: b.title, category: b.category, summary: b.summary, description: b.description, duration_minutes: b.durationMinutes, capacity: b.capacity, accessibility: b.accessibility, bring: b.bring, min_age: b.minAge, free: true, sessions: b.sessions.map((starts, i) => ({ id: `${id}-s${i + 1}`, starts })), status: 'pending', source: 'host submission' };
    await db.insert(reviewQueue).values({ itemType: 'ec_experience', entityType: 'ec_experience', entityId: id, submittedBy: req.user!.id, payload: { kind: 'ec_experience', details: `${b.title} (${host.name}), ${b.sessions.length} session(s)`, experience } });
    return { ok: true };
  });

  // What a host sees about their sessions: counts only, and only once the group is big enough.
  app.get('/hosts/:id/summary', { preHandler: requireSignedIn }, async (req) => {
    const { id } = z.object({ id: z.string().max(120) }).parse(req.params);
    const [h] = await db.select({ data: ecHosts.data }).from(ecHosts).where(and(eq(ecHosts.id, id), isNull(ecHosts.deletedAt)));
    const host = h?.data as HostRecord | undefined;
    if (!host || (host.rep_user_id !== req.user!.id && req.user!.role !== 'admin')) throw fail('Not allowed', 403);
    const exps = await db.select({ data: ecExperiences.data }).from(ecExperiences).where(and(eq(ecExperiences.hostId, id), isNull(ecExperiences.deletedAt)));
    const going = await goingBySession(exps.map((e) => (e.data as ExperienceRecord).id));
    return {
      minGroup: MIN_GROUP_SIZE,
      experiences: exps.map((r) => {
        const e = r.data as ExperienceRecord;
        return { id: e.id, title: e.title, status: e.status, sessions: upcoming(e).map((s) => ({ id: s.id, starts: s.starts, capacity: e.capacity, going: (going.get(s.id) ?? 0) >= MIN_GROUP_SIZE ? going.get(s.id)! : null })) };
      }),
    };
  });

  // ---- "what I can offer": mentoring profiles
  app.get('/offers', async () => {
    const rows = await db.select({ data: ecOffers.data }).from(ecOffers).where(and(eq(ecOffers.status, 'approved'), isNull(ecOffers.deletedAt)));
    return { offers: rows.map((r) => publicOffer(r.data as OfferRecord)) };
  });
  const publicOffer = (o: OfferRecord) => ({ id: o.id, name: o.name, neighbourhood: o.neighbourhood, headline: o.headline, topics: o.topics, about: o.about, availability: o.availability, meet: o.meet, yearsInTown: o.years_in_town });

  app.get('/offers/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string().max(120) }).parse(req.params);
    const [row] = await db.select({ data: ecOffers.data }).from(ecOffers).where(and(eq(ecOffers.id, id), eq(ecOffers.status, 'approved'), isNull(ecOffers.deletedAt)));
    if (!row) return reply.code(404).send({ error: 'Profile not found' });
    const o = row.data as OfferRecord;
    const [intro] = req.user ? await db.select({ status: ecIntros.status }).from(ecIntros).where(and(eq(ecIntros.offerId, id), eq(ecIntros.fromUserId, req.user.id))) : [];
    return { offer: publicOffer(o), isMine: req.user?.id === o.user_id, myIntro: intro?.status ?? null };
  });

  const offerSchema = z.object({
    headline: z.string().trim().min(10).max(100),
    about: z.string().trim().min(20).max(600),
    topics: z.array(z.string().trim().min(2).max(40)).min(1).max(5),
    availability: z.string().trim().min(3).max(100),
    neighbourhood: z.string().max(40).nullable().default(null),
  });
  app.post('/offers', { preHandler: requireSignedIn }, async (req) => {
    const b = offerSchema.parse(req.body);
    if ((await pendingCount(req.user!.id, 'ec_offer')) >= 1) throw fail('Your profile is already waiting for review.', 429);
    const [existing] = await db.select({ id: ecOffers.id }).from(ecOffers).where(eq(ecOffers.userId, req.user!.id));
    const offer: OfferRecord = { id: existing?.id ?? `offer_${crypto.randomUUID().slice(0, 8)}`, user_id: req.user!.id, name: firstAndInitial(req.user!.displayName), neighbourhood: b.neighbourhood, headline: b.headline, topics: b.topics, about: b.about, availability: b.availability, meet: MEET_NOTE, years_in_town: null, status: 'pending', source: 'resident submission' };
    await db.insert(reviewQueue).values({ itemType: 'ec_offer', entityType: 'ec_offer', entityId: offer.id, submittedBy: req.user!.id, payload: { kind: 'ec_offer', details: `${offer.name}: ${b.headline}. ${b.about}`, offer } });
    return { ok: true };
  });

  // ---- introductions: a young person asks, the elder decides
  app.post('/offers/:id/intro', { preHandler: requireSignedIn }, async (req) => {
    const { id } = z.object({ id: z.string().max(120) }).parse(req.params);
    const { message } = z.object({ message: z.string().trim().min(10).max(400) }).parse(req.body);
    const [row] = await db.select({ data: ecOffers.data, userId: ecOffers.userId }).from(ecOffers).where(and(eq(ecOffers.id, id), eq(ecOffers.status, 'approved'), isNull(ecOffers.deletedAt)));
    if (!row) throw fail('Profile not found', 404);
    if (row.userId === req.user!.id) throw fail('That is your own profile.', 400);
    const [{ n }] = await db.select({ n: count() }).from(ecIntros).where(and(eq(ecIntros.fromUserId, req.user!.id), eq(ecIntros.status, 'pending')));
    if (n >= 5) throw fail('You have 5 requests waiting. Wait for replies before asking more.', 429);
    const inserted = await db.insert(ecIntros).values({ offerId: id, fromUserId: req.user!.id, message }).onConflictDoNothing().returning({ id: ecIntros.id });
    if (!inserted.length) throw fail('You have already asked this person.', 409);
    const [elder] = await db.select({ email: users.email }).from(users).where(eq(users.id, row.userId));
    if (elder?.email) await sendMessage({ to: elder.email, subject: 'Someone would like to talk', body: 'A neighbour asked about your mentoring profile. Sign in to Fergie to read it and reply. No contact details are shared.' });
    return { ok: true };
  });

  app.post('/intros/:id/decide', { preHandler: requireSignedIn }, async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const { decision } = z.object({ decision: z.enum(['accepted', 'declined']) }).parse(req.body);
    const [r] = await db.select({ status: ecIntros.status, owner: ecOffers.userId }).from(ecIntros).innerJoin(ecOffers, eq(ecOffers.id, ecIntros.offerId)).where(eq(ecIntros.id, id));
    if (!r || r.owner !== req.user!.id) throw fail('Not allowed', 403);
    if (r.status !== 'pending') throw fail('You already answered this.', 409);
    await db.update(ecIntros).set({ status: decision, decidedAt: new Date() }).where(eq(ecIntros.id, id));
    return { ok: true };
  });

  // ---- my page: my plans, my host and offer, requests to me and from me
  app.get('/mine', { preHandler: requireSignedIn }, async (req) => {
    const me = req.user!.id;
    const rsvps = await db.select().from(ecRsvps).where(and(eq(ecRsvps.userId, me), eq(ecRsvps.status, 'going')));
    const exps = rsvps.length ? await db.select({ data: ecExperiences.data }).from(ecExperiences).where(inArray(ecExperiences.id, rsvps.map((r) => r.experienceId))) : [];
    const byId = new Map(exps.map((e) => [(e.data as ExperienceRecord).id, e.data as ExperienceRecord]));
    const plans = rsvps.flatMap((r) => {
      const e = byId.get(r.experienceId);
      const s = e?.sessions.find((x) => x.id === r.sessionId);
      return e && s && new Date(s.starts) > new Date() ? [{ experienceId: e.id, title: e.title, starts: s.starts, partySize: r.partySize }] : [];
    });
    const hosts = await db.select({ data: ecHosts.data }).from(ecHosts).where(and(eq(ecHosts.repUserId, me), isNull(ecHosts.deletedAt)));
    const [offer] = await db.select({ data: ecOffers.data }).from(ecOffers).where(and(eq(ecOffers.userId, me), isNull(ecOffers.deletedAt)));
    const incoming = offer
      ? await db.select({ id: ecIntros.id, message: ecIntros.message, status: ecIntros.status, createdAt: ecIntros.createdAt }).from(ecIntros).where(eq(ecIntros.offerId, (offer.data as OfferRecord).id))
      : [];
    const sent = await db.select({ offerId: ecIntros.offerId, status: ecIntros.status }).from(ecIntros).where(eq(ecIntros.fromUserId, me));
    const sentOffers = sent.length ? await db.select({ id: ecOffers.id, data: ecOffers.data }).from(ecOffers).where(inArray(ecOffers.id, sent.map((s) => s.offerId))) : [];
    return {
      plans: plans.sort((a, b) => a.starts.localeCompare(b.starts)),
      hosts: hosts.map((h) => ({ id: (h.data as HostRecord).id, name: (h.data as HostRecord).name, status: (h.data as HostRecord).status })),
      offer: offer ? { id: (offer.data as OfferRecord).id, headline: (offer.data as OfferRecord).headline, status: (offer.data as OfferRecord).status } : null,
      incoming, // the person asking is never named
      sent: sent.map((s) => ({ status: s.status, to: publicOffer(sentOffers.find((o) => o.id === s.offerId)?.data as OfferRecord)?.name ?? 'someone' })),
    };
  });

  registerSitemap(async () => {
    const rows = await db.select({ id: ecExperiences.id }).from(ecExperiences).where(and(eq(ecExperiences.status, 'approved'), isNull(ecExperiences.deletedAt)));
    return rows.map((r) => `/community-connections/experiences/${r.id}`);
  });

  // ---- link previews for sharing an experience
  registerMeta('/community-connections/experiences/:id', async ({ id }) => {
    const [row] = await db.select({ data: ecExperiences.data }).from(ecExperiences).where(and(eq(ecExperiences.id, id), eq(ecExperiences.status, 'approved'), isNull(ecExperiences.deletedAt)));
    const e = row?.data as ExperienceRecord | undefined;
    if (!e) return null;
    const host = (await approvedHosts()).find((h) => h.id === e.host_id);
    const next = upcoming(e)[0];
    const url = `${publicBase()}/community-connections/experiences/${e.id}`;
    return {
      title: `${e.title} | Community Connections, Fergie`,
      description: `${e.summary} Hosted by ${host?.name ?? 'a Fergie neighbour'}. Free.`.slice(0, 220),
      canonicalUrl: url,
      jsonLd: next
        ? {
            '@context': 'https://schema.org', '@type': 'Event', name: e.title, description: e.description, startDate: next.starts,
            endDate: new Date(new Date(next.starts).getTime() + e.duration_minutes * 60000).toISOString(),
            eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled', isAccessibleForFree: true,
            location: { '@type': 'Place', name: host?.name ?? 'Fergie', address: { '@type': 'PostalAddress', addressLocality: 'Fergie', addressRegion: 'ON', addressCountry: 'CA' } },
            organizer: host ? { '@type': 'Organization', name: host.name } : undefined, url,
          }
        : undefined,
    };
  });
};

export default plugin;
