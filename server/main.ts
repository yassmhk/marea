import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { createApp } from './app';
import { connect, createSchema } from './db';

const env = z
  .object({
    DATABASE_URL: z.string(),
    PORT: z.coerce.number().default(3000),
    HOST: z.string().default('127.0.0.1'),
    TRUSTED_PROXIES: z.string().optional(),
    BOOKINGS_PER_MINUTE: z.coerce.number().int().positive().default(10),
  })
  .parse(process.env);

const db = connect(env.DATABASE_URL);
await createSchema(db);

// During development Vite serves the page, and this folder may not exist.
const webDir = fileURLToPath(new URL('../dist', import.meta.url));
const app = await createApp({
  db,
  log: true,
  trustedProxies: env.TRUSTED_PROXIES || undefined,
  bookingsPerMinute: env.BOOKINGS_PER_MINUTE,
  webDir: existsSync(webDir) ? webDir : undefined,
});
await app.listen({ port: env.PORT, host: env.HOST });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await db.end();
  });
}
