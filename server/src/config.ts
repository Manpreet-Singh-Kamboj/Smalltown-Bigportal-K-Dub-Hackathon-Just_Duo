import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.resolve(here, '../..');
export const MODULES_DIR = path.join(ROOT_DIR, 'modules');
export const WEB_DIST_DIR = path.join(ROOT_DIR, 'web/dist');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

/** Read a required env var. Throws a clear error only when something actually needs it. */
export function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

export function optional(name: string, fallback = ''): string {
  return process.env[name] || fallback;
}

export const isProd = () => process.env.NODE_ENV === 'production';
