import { and, eq, max } from 'drizzle-orm';
import { getDb, type Db } from './database';
import { changeLog } from '../core/db/schema';

/**
 * Every change to user-visible data goes through applyChange(). It saves the record and
 * writes an append-only change_log row in ONE transaction, so nothing changes unlogged.
 * rollback() restores an older snapshot by writing a NEW entry; history is never deleted.
 */

export type Json = Record<string, unknown> | null;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type LogEntry = typeof changeLog.$inferSelect;

/** Tells the changelog how to read and write one kind of entity (a business, a post, ...). */
export interface EntityHandler {
  load(tx: Tx, id: string): Promise<Json>;
  /** value === null means "remove it" (soft delete). */
  save(tx: Tx, id: string, value: Json): Promise<void>;
}

export interface Actor {
  id: string | null;
  role: string;
}

const handlers = new Map<string, EntityHandler>();

export function registerEntity(entityType: string, handler: EntityHandler) {
  handlers.set(entityType, handler);
}

function handlerFor(entityType: string) {
  const handler = handlers.get(entityType);
  if (!handler) throw new Error(`No changelog handler registered for "${entityType}"`);
  return handler;
}

export class ConflictError extends Error {
  status = 409;
  constructor(
    message: string,
    public details: { entry: LogEntry; currentVersion: number; current: Json },
  ) {
    super(message);
  }
}

export class RollbackError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function changedFields(before: Json, after: Json): string[] {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys].filter((k) => !same(before?.[k], after?.[k]));
}

async function latestVersion(tx: Tx, entityType: string, entityId: string) {
  const [row] = await tx
    .select({ v: max(changeLog.version) })
    .from(changeLog)
    .where(and(eq(changeLog.entityType, entityType), eq(changeLog.entityId, entityId)));
  return row?.v ?? 0;
}

interface WriteArgs {
  entityType: string;
  entityId: string;
  actor: Actor;
  source: string;
  reason?: string;
  queueItemId?: string;
  revertsId?: string;
}

async function write(tx: Tx, args: WriteArgs, change: (before: Json) => Json) {
  const handler = handlerFor(args.entityType);
  const before = await handler.load(tx, args.entityId);
  const after = change(before);
  if (same(before, after)) return null; // nothing changed, nothing to log

  await handler.save(tx, args.entityId, after);
  const version = (await latestVersion(tx, args.entityType, args.entityId)) + 1;
  const [entry] = await tx
    .insert(changeLog)
    .values({
      entityType: args.entityType,
      entityId: args.entityId,
      version,
      before,
      after,
      fieldsChanged: changedFields(before, after),
      actorId: args.actor.id,
      actorRole: args.actor.role,
      source: args.source,
      queueItemId: args.queueItemId,
      revertsId: args.revertsId,
      reason: args.reason,
    })
    .returning();
  return entry;
}

/** Make a change and log it. `change` receives the current record and returns the new one. */
export async function applyChange(
  args: Omit<WriteArgs, 'revertsId'> & { change: (before: Json) => Json },
  tx?: Tx,
) {
  const run = (t: Tx) => write(t, args, args.change);
  return tx ? run(tx) : getDb().transaction(run);
}

/** Undo one log entry (admin only). Restores the entry's "before" snapshot as a new version. */
export async function rollback(args: {
  entryId: string;
  actor: Actor;
  reason: string;
  /** Proceed even though the record changed after this entry. */
  force?: boolean;
}) {
  if (args.actor.role !== 'admin') throw new RollbackError('Only admins can roll back', 403);
  if (!args.reason.trim()) throw new RollbackError('A reason is required');

  return getDb().transaction(async (tx) => {
    const [entry] = await tx.select().from(changeLog).where(eq(changeLog.id, args.entryId));
    if (!entry) throw new RollbackError('Log entry not found', 404);
    if (entry.revertsId) throw new RollbackError('That entry is itself a rollback; roll back the original change instead');

    const [already] = await tx.select().from(changeLog).where(eq(changeLog.revertsId, entry.id));
    if (already) throw new RollbackError('That change was already rolled back', 409);

    const currentVersion = await latestVersion(tx, entry.entityType, entry.entityId);
    if (currentVersion !== entry.version && !args.force) {
      const current = await handlerFor(entry.entityType).load(tx, entry.entityId);
      throw new ConflictError('This record changed after that entry', { entry, currentVersion, current });
    }

    return write(
      tx,
      {
        entityType: entry.entityType,
        entityId: entry.entityId,
        actor: args.actor,
        source: 'rollback',
        reason: args.reason,
        revertsId: entry.id,
      },
      () => entry.before as Json,
    );
  });
}

/** History for one entity, newest first. */
export async function history(entityType: string, entityId: string) {
  return getDb()
    .select()
    .from(changeLog)
    .where(and(eq(changeLog.entityType, entityType), eq(changeLog.entityId, entityId)))
    .orderBy(changeLog.version);
}
