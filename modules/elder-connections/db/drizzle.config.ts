import { defineConfig } from 'drizzle-kit';

// This module's own migration history. Generate with:
//   npx drizzle-kit generate --config modules/elder-connections/db/drizzle.config.ts
export default defineConfig({
  dialect: 'postgresql',
  schema: './schema.ts',
  out: './migrations',
  tablesFilter: ['ec_*'],
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
