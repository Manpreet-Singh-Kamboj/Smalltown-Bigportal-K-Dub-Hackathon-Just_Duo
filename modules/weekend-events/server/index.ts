import fs from 'node:fs';
import type { FastifyPluginAsync } from 'fastify';
import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
// Modules may import ONLY from '@platform' (never core internals or other modules).
import {
  applyChange,
  businesses,
  getDb,
  readFeed,
  registerMeta,
  registerSitemap,
  registerQueueType,
  requireSignedIn,
  reviewQueue,
  type FeedItem,
  type Json,
} from '@platform';
import { weEvents, weRsvps } from '../db/schema';
import { registerEventEntity } from './entity';
import type { EventRecord } from './types';
import { daysFromNow, localParts, occurrencesBetween, weekendRange, type Occurrence } from './recurrence';

const seedFile = <T>(name: string): T => JSON.parse(fs.readFileSync(new URL(`../../../data/seed/${name}`, import.meta.url), 'utf8')) as T;
const town = seedFile<{ places: { id: string; name: string; address?: { street?: string } }[]; name?: string }>('town.json');
const groups = seedFile<{ id: string; name: string }[]>('groups.json');
const placeName = new Map(town.places.map((p) => [p.id, p]));
const groupName = new Map(groups.map((g) => [g.id, g.name]));

const publicBase = () => (process.env.PUBLIC_BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
const fail = (message: string, statusCode: number) => Object.assign(new Error(message), { statusCode });

const TYPES = ['meeting', 'festival', 'market', 'music', 'sport', 'kids', 'class', 'fundraiser', 'theatre', 'tour'] as const;

const plugin: FastifyPluginAsync = async (app) => {
  const db = getDb();

  registerEventEntity();

  // Someone suggests an event. It waits for an admin like everything else a stranger adds.
  registerQueueType('event', {
    label: 'Event',
    async onApprove(tx, item, admin) {
      const event = (item.payload as { event?: EventRecord }).event;
      if (!event) throw fail('This submission has no event details to publish. Please reject it and ask them to use the event form.', 409);
      await applyChange(
        { entityType: 'we_event', entityId: event.id, actor: admin, source: 'queue_approval', queueItemId: item.id, reason: 'Event approved', change: () => ({ ...event, moderation_status: 'approved' }) as unknown as Json },
        tx,
      );
    },
  });

  /** Names for venue and organiser, using only public information. */
  async function labels(events: EventRecord[]) {
    const bizIds = [...new Set(events.flatMap((e) => [e.venue?.kind === 'business' ? e.venue.id : null, e.organizer?.kind === 'business' ? e.organizer.id ?? null : null]).filter((x): x is string => !!x))];
    const rows = bizIds.length ? await db.select({ id: businesses.id, name: businesses.name }).from(businesses).where(inArray(businesses.id, bizIds)) : [];
    const biz = new Map(rows.map((r) => [r.id, r.name]));
    return (e: EventRecord) => ({
      venue: e.venue?.kind === 'place' ? placeName.get(e.venue.id)?.name ?? null : e.venue?.kind === 'business' ? biz.get(e.venue.id) ?? null : null,
      venueBusinessId: e.venue?.kind === 'business' ? e.venue.id : null,
      organizer: e.organizer?.kind === 'group' ? groupName.get(e.organizer.id ?? '') ?? null : e.organizer?.kind === 'business' ? biz.get(e.organizer.id ?? '') ?? null : e.organizer?.kind === 'town' ? 'Town of Fergie' : null,
      organizerBusinessId: e.organizer?.kind === 'business' ? e.organizer.id ?? null : null,
    });
  }

  async function goingCounts(eventIds: string[]) {
    if (!eventIds.length) return new Map<string, number>();
    const rows = await db.select({ id: weRsvps.eventId, occurrence: weRsvps.occurrence, n: count() }).from(weRsvps).where(and(inArray(weRsvps.eventId, eventIds), eq(weRsvps.status, 'going'))).groupBy(weRsvps.eventId, weRsvps.occurrence);
    return new Map(rows.map((r) => [`${r.id}|${r.occurrence}`, r.n]));
  }

  // RSVPs with no date (the seed has these for repeating events) count toward every date.
  const goingFor = (counts: Map<string, number>, id: string, key: string) => (counts.get(`${id}|${key}`) ?? 0) + (key ? counts.get(`${id}|`) ?? 0 : 0);

  async function approvedEvents() {
    const rows = await db.select({ data: weEvents.data }).from(weEvents).where(and(eq(weEvents.status, 'approved'), isNull(weEvents.deletedAt)));
    return rows.map((r) => r.data as EventRecord);
  }

  const shape = (e: EventRecord, o: Occurrence, name: ReturnType<Awaited<ReturnType<typeof labels>>>, going: number) => ({
    id: e.id,
    occurrence: e.recurrence ? o.date : '',
    title: e.title,
    type: e.type,
    startsAt: o.startsAt.toISOString(),
    endsAt: o.endsAt?.toISOString() ?? null,
    where: name.venue ?? e.location_text ?? 'Fergie',
    locationNote: e.location_text,
    venueBusinessId: name.venueBusinessId,
    organizer: name.organizer,
    summary: e.description,
    free: e.is_free,
    eventStatus: e.event_status,
    repeats: !!e.recurrence,
    going,
  });

  // The hub list: this weekend, or the next few weeks. Also folds in anything other modules
  // put in the "weekend" feed (for example Community Connections experiences).
  app.get('/events', async (req) => {
    const q = z.object({ scope: z.enum(['weekend', 'upcoming']).default('weekend'), type: z.enum(TYPES).optional(), free: z.enum(['1']).optional(), limit: z.coerce.number().int().min(1).max(100).default(60) }).parse(req.query);
    const now = new Date();
    const range = q.scope === 'weekend' ? weekendRange(now) : daysFromNow(45, now);
    const from = new Date(Math.min(range.from.getTime(), now.getTime()) - 2 * 3600 * 1000); // still on if it started a moment ago

    const events = await approvedEvents();
    const name = await labels(events);
    const counts = await goingCounts(events.map((e) => e.id));
    const items = events
      .filter((e) => (!q.type || e.type === q.type) && (!q.free || e.is_free))
      .flatMap((e) => occurrencesBetween(e, from, range.to).filter((o) => (o.endsAt ?? o.startsAt) >= now || localParts(o.startsAt).date >= localParts(now).date).map((o) => shape(e, o, name(e), goingFor(counts, e.id, e.recurrence ? o.date : ''))))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

    const feed = q.type ? [] : await readFeed('weekend', { from, to: range.to });
    const fromFeed = feed.filter((f) => !q.free || f.free).map((f) => ({ ...f, id: f.id, occurrence: '', type: f.kind, startsAt: f.startsAt, endsAt: f.endsAt, where: f.where, locationNote: null, venueBusinessId: null, organizer: null, summary: f.summary, free: f.free, eventStatus: 'scheduled', repeats: false, going: 0, link: f.url, source: f.source }));

    return { range: { from: range.from.toISOString(), to: range.to.toISOString() }, events: items.slice(0, q.limit), elsewhere: fromFeed as (FeedItem & Record<string, unknown>)[] };
  });

  async function findEvent(id: string, includeUnapproved = false) {
    const [row] = await db.select({ data: weEvents.data, status: weEvents.status }).from(weEvents).where(and(eq(weEvents.id, id), isNull(weEvents.deletedAt)));
    if (!row || (!includeUnapproved && row.status !== 'approved')) return null;
    return row.data as EventRecord;
  }

  app.get('/events/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string().max(100) }).parse(req.params);
    const { occurrence } = z.object({ occurrence: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).parse(req.query);
    const e = await findEvent(id);
    if (!e) return reply.code(404).send({ error: 'Event not found' });
    const name = (await labels([e]))(e);

    const now = new Date();
    const upcoming = occurrencesBetween(e, new Date(now.getTime() - 3 * 3600 * 1000), new Date(now.getTime() + 120 * 86400000)).slice(0, 8);
    const base = localParts(new Date(e.starts)).date;
    const chosenDate = occurrence ?? (e.recurrence ? upcoming[0]?.date : base);
    const day = (d: string, shift: number) => new Date(Date.parse(`${d}T12:00:00Z`) + shift * 86400000);
    const chosen = e.recurrence
      ? occurrencesBetween(e, day(chosenDate ?? base, -2), day(chosenDate ?? base, 2)).find((o) => o.date === chosenDate)
      : occurrencesBetween(e, new Date(0), new Date('2100-01-01'))[0];
    if (!chosen) return reply.code(404).send({ error: 'That date is not one of this event\'s dates' });

    const key = e.recurrence ? chosen.date : '';
    const counts = await goingCounts([id]);
    let mine: { status: string; showMyName: boolean } | null = null;
    if (req.user) {
      const [r] = await db.select({ status: weRsvps.status, showMyName: weRsvps.showMyName }).from(weRsvps).where(and(eq(weRsvps.userId, req.user.id), eq(weRsvps.eventId, id), eq(weRsvps.occurrence, key)));
      mine = r ?? null;
    }
    const going = goingFor(counts, id, key);
    return {
      event: {
        ...shape(e, chosen, name, going),
        description: e.description,
        tickets: e.tickets,
        capacity: e.capacity,
        full: e.capacity !== null && going >= e.capacity,
        ageRange: e.age_range,
        attendanceMode: e.attendance_mode,
        onlineUrl: e.online_url,
        rsvpUrl: e.rsvp_url,
        previousStarts: e.previous_starts,
        performers: e.performers.map((p) => (p.kind === 'group' ? groupName.get(p.id) : null)).filter(Boolean),
        organizerBusinessId: name.organizerBusinessId,
        recurrenceText: e.recurrence ? (e.recurrence.freq === 'weekly' ? `Every ${e.recurrence.by_day?.join(', ')}` : `Monthly, ${e.recurrence.by_month_week}`) : null,
      },
      dates: upcoming.map((o) => ({ date: o.date, startsAt: o.startsAt.toISOString() })),
      mine,
    };
  });

  // Add to calendar. A small standard .ics file, so any calendar app can read it.
  app.get('/events/:id/calendar.ics', async (req, reply) => {
    const { id } = z.object({ id: z.string().max(100) }).parse(req.params);
    const { occurrence } = z.object({ occurrence: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).parse(req.query);
    const e = await findEvent(id);
    if (!e) return reply.code(404).send({ error: 'Event not found' });
    const all = occurrencesBetween(e, new Date(Date.now() - 86400000), new Date(Date.now() + 400 * 86400000));
    const o = e.recurrence ? (all.find((x) => x.date === occurrence) ?? all[0]) : occurrencesBetween(e, new Date(0), new Date('2100-01-01'))[0];
    if (!o) return reply.code(404).send({ error: 'No upcoming date' });
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
    const name = (await labels([e]))(e);
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fergie//Weekend//EN', 'BEGIN:VEVENT', `UID:${e.id}-${o.date}@fergie`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(o.startsAt)}`, `DTEND:${fmt(o.endsAt ?? new Date(o.startsAt.getTime() + 3600000))}`, `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(name.venue ?? e.location_text ?? 'Fergie')}`, `DESCRIPTION:${esc(e.description)}`, `URL:${publicBase()}/events/${e.id}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    return reply.header('content-type', 'text/calendar; charset=utf-8').header('content-disposition', `attachment; filename="${e.id}.ics"`).send(body);
  });

  // Going, interested, or changed my mind. Counts only: other people see numbers, never names.
  app.post('/rsvp', { preHandler: requireSignedIn }, async (req) => {
    const { eventId, occurrence, status, showMyName } = z
      .object({ eventId: z.string().max(100), occurrence: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(''), status: z.enum(['going', 'interested', 'cancelled']), showMyName: z.boolean().default(false) })
      .parse(req.body);
    const e = await findEvent(eventId);
    if (!e) throw fail('Event not found', 404);
    if (e.event_status === 'cancelled') throw fail('This event was cancelled', 409);
    if (e.rsvp_url) throw fail('This event takes bookings on another site', 409);
    if (status === 'going' && e.capacity !== null) {
      const going = (await goingCounts([eventId])).get(`${eventId}|${occurrence}`) ?? 0;
      const [mine] = await db.select({ s: weRsvps.status }).from(weRsvps).where(and(eq(weRsvps.userId, req.user!.id), eq(weRsvps.eventId, eventId), eq(weRsvps.occurrence, occurrence)));
      if (going >= e.capacity && mine?.s !== 'going') throw fail('This event is full', 409);
    }
    const row = { userId: req.user!.id, eventId, occurrence, status, showMyName };
    await db.insert(weRsvps).values(row).onConflictDoUpdate({ target: [weRsvps.userId, weRsvps.eventId, weRsvps.occurrence], set: { status, showMyName } });
    return { ok: true };
  });

  // My plans: what I said I'm going to or interested in.
  app.get('/mine', { preHandler: requireSignedIn }, async (req) => {
    const rows = await db.select().from(weRsvps).where(and(eq(weRsvps.userId, req.user!.id), inArray(weRsvps.status, ['going', 'interested'])));
    const events = await approvedEvents();
    const byId = new Map(events.map((e) => [e.id, e]));
    const now = new Date();
    const plans = rows.flatMap((r) => {
      const e = byId.get(r.eventId);
      if (!e) return [];
      const o = occurrencesBetween(e, new Date(now.getTime() - 3 * 3600 * 1000), new Date(now.getTime() + 400 * 86400000)).find((x) => !e.recurrence || x.date === r.occurrence);
      return o ? [{ id: e.id, occurrence: r.occurrence, title: e.title, startsAt: o.startsAt.toISOString(), status: r.status }] : [];
    });
    return { plans: plans.sort((a, b) => a.startsAt.localeCompare(b.startsAt)) };
  });

  // For the business page: what is happening here, or run by this business.
  app.get('/business/:businessId', async (req) => {
    const { businessId } = z.object({ businessId: z.string().max(100) }).parse(req.params);
    const events = (await approvedEvents()).filter((e) => (e.venue?.kind === 'business' && e.venue.id === businessId) || (e.organizer?.kind === 'business' && e.organizer.id === businessId));
    const name = await labels(events);
    const counts = await goingCounts(events.map((e) => e.id));
    const now = new Date();
    const items = events
      .flatMap((e) => occurrencesBetween(e, now, new Date(now.getTime() + 60 * 86400000)).slice(0, 2).map((o) => shape(e, o, name(e), goingFor(counts, e.id, e.recurrence ? o.date : ''))))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, 5);
    return { events: items };
  });

  // Suggest an event. Goes to the review queue; only an admin can publish it.
  const submitSchema = z.object({
    title: z.string().trim().min(3).max(120),
    type: z.enum(TYPES),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().or(z.literal('')),
    locationText: z.string().trim().min(2).max(160),
    description: z.string().trim().min(5).max(1000),
    isFree: z.boolean(),
  });
  app.post('/events', { preHandler: requireSignedIn }, async (req) => {
    const input = submitSchema.parse(req.body);
    const [{ n }] = await db.select({ n: count() }).from(reviewQueue).where(and(eq(reviewQueue.itemType, 'event'), eq(reviewQueue.submittedBy, req.user!.id), eq(reviewQueue.status, 'pending')));
    if (n >= 3) throw fail('You already have 3 events waiting for review.', 429);
    const { localToInstant } = await import('./recurrence');
    const starts = localToInstant(input.date, input.startTime);
    if (starts.getTime() < Date.now()) throw fail('Pick a date in the future', 400);
    const ends = input.endTime ? localToInstant(input.date, input.endTime) : null;
    const id = `evt_${crypto.randomUUID().slice(0, 8)}`;
    const event: EventRecord = {
      id, title: input.title, type: input.type, starts: starts.toISOString(), ends: ends && ends > starts ? ends.toISOString() : null,
      venue: null, location_text: input.locationText, organizer: null, performers: [], description: input.description, tickets: [],
      is_free: input.isFree, capacity: null, age_range: null, attendance_mode: 'in_person', online_url: null, recurrence: null,
      parent_event_id: null, rsvp_url: null, event_status: 'scheduled', previous_starts: [], moderation_status: 'pending', source: 'resident suggestion', created_by: req.user!.id,
    };
    // An admin's event is published straight away: admins are the ones who approve events, so it skips the queue.
    // It is still logged in the change history and can be rolled back.
    if (req.user!.role === 'admin') {
      await applyChange({
        entityType: 'we_event', entityId: id, actor: { id: req.user!.id, role: 'admin' }, source: 'admin_post', reason: 'Added by an admin',
        change: () => ({ ...event, moderation_status: 'approved', source: 'town admin' }) as unknown as Json,
      });
      return { ok: true, published: true, id };
    }
    await db.insert(reviewQueue).values({
      itemType: 'event', entityType: 'we_event', entityId: id, submittedBy: req.user!.id,
      payload: { kind: 'event', details: `${input.title}, ${input.date} ${input.startTime}, ${input.locationText}. ${input.description}`, event, status: 'pending' },
    });
    return { ok: true };
  });

  // The events I suggested, and what happened to each: waiting, published or not accepted (with the admin's note).
  app.get('/my-suggestions', { preHandler: requireSignedIn }, async (req) => {
    const rows = await db
      .select({ id: reviewQueue.id, entityId: reviewQueue.entityId, status: reviewQueue.status, note: reviewQueue.decisionNote, payload: reviewQueue.payload, createdAt: reviewQueue.createdAt })
      .from(reviewQueue)
      .where(and(eq(reviewQueue.itemType, 'event'), eq(reviewQueue.submittedBy, req.user!.id)))
      .orderBy(desc(reviewQueue.createdAt))
      .limit(20);
    return {
      suggestions: rows.map((r) => {
        const e = (r.payload as { event?: EventRecord }).event;
        return { id: r.id, eventId: r.entityId, title: e?.title ?? 'Event', startsAt: e?.starts ?? null, where: e?.location_text ?? null, status: r.status, note: r.status === 'rejected' ? r.note : null, sentAt: r.createdAt };
      }),
    };
  });

  registerSitemap(async () => {
    const rows = await db.select({ id: weEvents.id }).from(weEvents).where(eq(weEvents.status, 'approved'));
    return rows.map((r) => `/events/${r.id}`);
  });

  // Link previews and structured data (schema.org Event) for each event page.
  registerMeta('/events/:id', async ({ id }) => {
    const e = await findEvent(id);
    if (!e) return null;
    const name = (await labels([e]))(e);
    const next = e.recurrence ? occurrencesBetween(e, new Date(), new Date(Date.now() + 400 * 86400000))[0] : occurrencesBetween(e, new Date(0), new Date('2100-01-01'))[0];
    const startsAt = next?.startsAt ?? new Date(e.starts);
    const url = `${publicBase()}/events/${e.id}`;
    const status: Record<string, string> = { scheduled: 'EventScheduled', cancelled: 'EventCancelled', postponed: 'EventPostponed', rescheduled: 'EventRescheduled', moved_online: 'EventMovedOnline' };
    const mode: Record<string, string> = { in_person: 'OfflineEventAttendanceMode', online: 'OnlineEventAttendanceMode', mixed: 'MixedEventAttendanceMode' };
    return {
      title: `${e.title} | Fergie`,
      description: `${localParts(startsAt).date} at ${name.venue ?? e.location_text ?? 'Fergie'}. ${e.description}`.slice(0, 220),
      canonicalUrl: url,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Event',
        '@id': url,
        name: e.title,
        description: e.description,
        startDate: startsAt.toISOString(),
        endDate: next?.endsAt?.toISOString(),
        eventStatus: `https://schema.org/${status[e.event_status] ?? 'EventScheduled'}`,
        eventAttendanceMode: `https://schema.org/${mode[e.attendance_mode] ?? 'OfflineEventAttendanceMode'}`,
        isAccessibleForFree: e.is_free,
        location: { '@type': 'Place', name: name.venue ?? e.location_text ?? 'Fergie', address: { '@type': 'PostalAddress', addressLocality: 'Fergie', addressRegion: 'ON', addressCountry: 'CA' } },
        organizer: name.organizer ? { '@type': 'Organization', name: name.organizer } : undefined,
        url,
      },
    };
  });
};

export default plugin;
