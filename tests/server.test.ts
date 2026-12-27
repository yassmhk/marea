/** The API against a real PostgreSQL, because the database is what keeps the places right. */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import type { Session } from '../shared/booking';
import { createApp } from '../server/app';
import { connect, createSchema } from '../server/db';

const db = connect(process.env.TEST_DATABASE_URL ?? 'postgresql://localhost/marea_test');
let app: FastifyInstance;
let now: Date;

const request = {
  lesson: 'first',
  date: '2026-07-15',
  time: '09:30',
  people: 2,
  name: 'Ana Ficticia',
  email: 'ana@example.com',
};
const auth = (token: string) => ({ authorization: `Bearer ${token}` });

const post = (changes: object = {}, token: string = randomUUID()) =>
  app.inject({
    method: 'POST',
    url: '/api/bookings',
    headers: auth(token),
    payload: { ...request, ...changes },
  });
const remove = (token: string) =>
  app.inject({ method: 'DELETE', url: '/api/booking', headers: auth(token) });

async function placesLeft(): Promise<number | undefined> {
  const response = await app.inject('/api/sessions?lesson=first&date=2026-07-15');
  return response.json<Session[]>().find((session) => session.time === '09:30')?.left;
}

beforeAll(async () => {
  await db.query('DROP TABLE IF EXISTS bookings, sessions');
  await Promise.all([createSchema(db), createSchema(db)]);
  app = await createApp({ db, now: () => now, bookingsPerMinute: 1000 });
});
beforeEach(async () => {
  now = new Date('2026-07-10T10:00:00Z');
  await db.query('TRUNCATE bookings, sessions');
});
afterAll(async () => {
  await app.close();
  await db.end();
});

it('books, shows and cancels', async () => {
  const token = randomUUID();
  const created = await post({ people: 4 }, token);
  expect(created.statusCode).toBe(201);
  expect(created.json()).toMatchObject({ date: '2026-07-15', time: '09:30', totalCents: 12600 });
  expect(created.body).not.toContain('ana@example.com');
  expect(await placesLeft()).toBe(4);

  expect((await remove(token)).statusCode).toBe(204);
  expect((await remove(token)).statusCode).toBe(204);
  expect(await placesLeft()).toBe(8);
  const saved = await app.inject({ url: '/api/booking', headers: auth(token) });
  expect(saved.json()).toMatchObject({ cancelled: true });
});

it('never sells more places than there are', async () => {
  const responses = await Promise.all(Array.from({ length: 20 }, () => post({ people: 1 })));
  const count = (status: number) => responses.filter((r) => r.statusCode === status).length;
  expect([count(201), count(409)]).toEqual([8, 12]);
  expect(await placesLeft()).toBe(0);
});

it('makes one booking when the same request arrives several times', async () => {
  const token = randomUUID();
  // Eight people fill the session, so the repeated requests find no places left.
  const responses = await Promise.all(Array.from({ length: 5 }, () => post({ people: 8 }, token)));
  expect(responses.map((r) => r.statusCode).sort()).toEqual([200, 200, 200, 200, 201]);
  expect(new Set(responses.map((r) => r.json().id)).size).toBe(1);
  expect(await placesLeft()).toBe(0);
});

it('gives the places back once when a booking is cancelled several times', async () => {
  const token = randomUUID();
  await post({ people: 2 }, token);
  await post({ people: 3 });
  await Promise.all(Array.from({ length: 5 }, () => remove(token)));
  expect(await placesLeft()).toBe(5);
});

it.each([
  [{ people: 9 }, ['people']],
  [{ people: 0 }, ['people']],
  [{ time: '10:00' }, ['session']],
  [{ date: '2026-07-13' }, ['session']], // a Monday
  [{ date: '2026-08-15' }, ['session']], // too far ahead
  [{ name: ' ', email: 'ana@' }, ['name', 'email']],
])('applies the booking rules to %j', async (changes, errors) => {
  const response = await post(changes);
  expect(response.statusCode).toBe(409);
  expect(response.json()).toEqual({ errors });
});

it('works out the price itself', async () => {
  expect((await post({ totalCents: 1 })).json()).toMatchObject({ totalCents: 7000 });
});

it('closes booking and free cancellation on time', async () => {
  const token = randomUUID();
  await post({}, token);
  now = new Date('2026-07-14T07:30:01Z');
  expect((await remove(token)).statusCode).toBe(409);
  expect(await placesLeft()).toBe(6);
  now = new Date('2026-07-15T05:30:01Z');
  expect((await post()).json()).toEqual({ errors: ['session'] });
});

it('answers 400 or 404 to requests that make no sense', async () => {
  expect((await post({ lesson: 'kite' })).statusCode).toBe(400);
  expect((await post({ name: 'a\0b' })).statusCode).toBe(400);
  expect((await post({}, 'guess')).statusCode).toBe(400);
  expect((await app.inject('/api/sessions?lesson=first&date=2026-02-31')).statusCode).toBe(400);
  expect((await app.inject('/api/booking')).statusCode).toBe(400);
  expect((await remove(randomUUID())).statusCode).toBe(404);
});

it('limits how fast one visitor can book', async () => {
  const strict = await createApp({ db, now: () => now, bookingsPerMinute: 2 });
  const send = () =>
    strict.inject({
      method: 'POST',
      url: '/api/bookings',
      headers: auth(randomUUID()),
      payload: request,
    });
  const statuses = [await send(), await send(), await send()].map((r) => r.statusCode);
  expect(statuses).toEqual([201, 201, 429]);
  await strict.close();
});
