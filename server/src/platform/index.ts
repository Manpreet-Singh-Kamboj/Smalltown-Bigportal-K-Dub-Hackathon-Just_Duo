/**
 * The public face of the platform. Modules import ONLY from here (alias "@platform").
 * Core internals and other modules are off limits.
 */
export { getDb, type Db } from './database';
export { register, login, currentUser, logout, requestPasswordReset, resetPassword } from './auth/auth';
export { AuthError, type AuthedUser } from './auth/types';
export { requireRole, requireSignedIn, SESSION_COOKIE } from './http';
export {
  applyChange,
  rollback,
  history,
  registerEntity,
  ConflictError,
  RollbackError,
  type EntityHandler,
  type Actor,
  type Json,
  type Tx,
} from './changelog';
export { registerQueueType, type QueueItem, type QueueTypeHandler } from './queue';
export { track, countByEntity, eventSchema, MIN_GROUP_SIZE } from './analytics/tracking';
export { send as sendMessage } from './messaging/messaging';
export { saveImage, deleteImage, StorageError } from './storage/storage';
export { registerMeta, registerSitemap, escapeHtml, type PageMeta } from './meta';
export { registerFeedSource, readFeed, type FeedItem, type FeedRange } from './feed';
export { managerRole } from '../core/businesses/access';

// Core tables a module may reference with foreign keys.
export { users, reviewQueue, businesses, businessRoles, activityEvents } from '../core/db/schema';
