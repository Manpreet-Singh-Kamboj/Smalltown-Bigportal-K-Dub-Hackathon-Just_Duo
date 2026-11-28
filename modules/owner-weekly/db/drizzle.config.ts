import { defineConfig } from 'drizzle-kit';

// This module's own migration history. Generate with:
//   npx drizzle-kit generate --config modules/owner-weekly/db/drizzle.config.ts
export default defineConfig({
  dialect: 'postgresql',
  schema: './schema.ts',
  out: './migrations',
  tablesFilter: ['ow_*'],
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
