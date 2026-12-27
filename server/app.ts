import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import { z } from 'zod';
import { LESSONS, type LessonId } from '../shared/booking';
import { book, cancel, findBooking, findSessions } from './bookings';
import type { Db } from './db';

export interface Options {
  db: Db;
  /** Tests set the clock. */
  now?: () => Date;
  bookingsPerMinute?: number;
  /** Addresses of the proxies in front, so that limits apply to visitors and not to the proxy. */
  trustedProxies?: string;
  webDir?: string;
  log?: boolean;
}

const lesson = z.enum(LESSONS.map((item) => item.id) as [LessonId, ...LessonId[]]);
const SessionsQuery = z.object({ lesson, date: z.iso.date() });
// Only the shape is checked here. Whether it can be booked is up to the rules.
const BookingBody = z.object({
  lesson,
  date: z.iso.date(),
  time: z.string().regex(/^\d\d:\d\d$/),
  people: z.number().int(),
  // PostgreSQL can't store the null character.
  name: z
    .string()
    .max(100)
    .regex(/^[^\0]*$/),
  email: z
    .string()
    .max(200)
    .regex(/^[^\0]*$/),
});
const Authorization = z.string().regex(/^Bearer [0-9a-f-]{36}$/);

export async function createApp(options: Options): Promise<FastifyInstance> {
  const { db, now = () => new Date(), bookingsPerMinute = 10, trustedProxies } = options;
  const app = Fastify({
    logger: options.log ?? false,
    trustProxy: trustedProxies ?? false,
    bodyLimit: 10_000,
  });
  await app.register(rateLimit, { global: false });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof z.ZodError) return reply.code(400).send({ error: 'invalid request' });
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    if (status < 500) return reply.code(status).send({ error: (error as Error).message });
    request.log.error(error);
    return reply.code(500).send({ error: 'server error' });
  });

  app.get('/health', async () => {
    await db.query('SELECT 1');
    return { status: 'ok' };
  });

  app.get('/api/sessions', async (request, reply) => {
    const query = SessionsQuery.parse(request.query);
    reply.header('cache-control', 'no-store');
    return findSessions(db, query.lesson, query.date, now());
  });

  const limited = { config: { rateLimit: { max: bookingsPerMinute, timeWindow: '1 minute' } } };
  app.post('/api/bookings', limited, async (request, reply) => {
    const result = await book(db, tokenOf(request), BookingBody.parse(request.body), now());
    if (!result.ok) return reply.code(409).send({ errors: result.errors });
    return reply.code(result.created ? 201 : 200).send(result.booking);
  });

  // The token travels in a header because addresses end up in logs and in the history.
  app.get('/api/booking', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    const booking = await findBooking(db, tokenOf(request));
    return booking ?? reply.code(404).send({ error: 'not found' });
  });

  app.delete('/api/booking', async (request, reply) => {
    const result = await cancel(db, tokenOf(request), now());
    if (result === 'not found') return reply.code(404).send({ error: result });
    if (result === 'too late') return reply.code(409).send({ error: result });
    return reply.code(204).send();
  });

  if (options.webDir) await app.register(fastifyStatic, { root: options.webDir });
  return app;
}

const tokenOf = (request: FastifyRequest): string =>
  Authorization.parse(request.headers.authorization).slice('Bearer '.length);
