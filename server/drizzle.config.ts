import { defineConfig } from 'drizzle-kit';

// Core migrations only. Each module has its own drizzle config in modules/<name>/db/.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/core/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
