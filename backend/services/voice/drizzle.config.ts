import type { Config } from 'drizzle-kit';

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  driver: 'better-sqlite',
  dbCredentials: {
    url: '../../../databases/voice-profile/voice-profile.db',
  },
} satisfies Config;

// Made with Bob
