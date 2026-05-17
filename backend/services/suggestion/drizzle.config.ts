import type { Config } from 'drizzle-kit';

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  driver: 'better-sqlite',
  dbCredentials: {
    url: process.env.DB_PHRASES_PATH || '../../../databases/phrases/phrases.db',
  },
  verbose: true,
  strict: true,
} satisfies Config;

// Made with Bob
