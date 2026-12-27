/** Bookings in the database. The rules themselves are in shared/booking.ts. */
import { createHash } from 'node:crypto';
import {
  canCancelFree,
  lessonById,
  quote,
  sessionsFor,
  toInstant,
  toSchoolTime,
  validate,
  type Booking,
  type FieldError,
  type LessonId,
  type Session,
} from '../shared/booking';
import { transaction, type Db } from './db';

export interface NewBooking {
  lesson: LessonId;
  date: string;
  time: string;
  people: number;
  name: string;
  email: string;
}

export type BookResult =
  { ok: true; booking: Booking; created: boolean } | { ok: false; errors: FieldError[] };
export type CancelResult = 'cancelled' | 'too late' | 'not found';

export async function findSessions(
  db: Db,
  lessonId: LessonId,
  date: string,
  now: Date,
): Promise<Session[]> {
  const lesson = lessonById(lessonId);
  const starts = lesson.times.map((time) => toInstant(date, time));
  const { rows } = await db.query<{ starts_at: Date; taken: number }>(
    'SELECT starts_at, taken FROM sessions WHERE lesson = $1 AND starts_at = ANY($2)',
    [lessonId, starts],
  );
  const taken = new Map(rows.map((row) => [toSchoolTime(row.starts_at).time, row.taken]));
  return sessionsFor(lesson, date, taken, now);
}

/**
 * Book places in a session.
 *
 * The browser makes up the token. Sending the same request again, after a double click or a lost
 * answer, returns the first booking instead of making another.
 */
export async function book(
  db: Db,
  token: string,
  request: NewBooking,
  now: Date,
): Promise<BookResult> {
  const lesson = lessonById(request.lesson);
  const sessions = await findSessions(db, request.lesson, request.date, now);
  const session = sessions.find((candidate) => candidate.time === request.time);
  const errors = validate(request, session);

  if (errors.length === 0 && (await reserve(db, token, request, lesson.capacity))) {
    return { ok: true, booking: await mustFind(db, token), created: true };
  }
  const existing = await findBooking(db, token);
  if (existing) return { ok: true, booking: existing, created: false };
  // The places were there when we looked, but somebody was faster.
  return { ok: false, errors: errors.length > 0 ? errors : ['people'] };
}

/** Take the places and save the booking, or do neither. */
async function reserve(
  db: Db,
  token: string,
  request: NewBooking,
  capacity: number,
): Promise<boolean> {
  const startsAt = toInstant(request.date, request.time);
  const total = quote(lessonById(request.lesson), request.people).totalCents;
  try {
    return await transaction(db, async (client) => {
      await client.query(
        `INSERT INTO sessions (lesson, starts_at, capacity) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING`,
        [request.lesson, startsAt, capacity],
      );
      // Checking and adding in one statement leaves no gap for another booking to slip in.
      const update = await client.query(
        `UPDATE sessions SET taken = taken + $3
         WHERE lesson = $1 AND starts_at = $2 AND taken + $3 <= capacity`,
        [request.lesson, startsAt, request.people],
      );
      if (update.rowCount === 0) return false;
      await client.query(
        `INSERT INTO bookings (token_hash, lesson, starts_at, people, name, email, total_cents)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          hash(token),
          request.lesson,
          startsAt,
          request.people,
          request.name.trim(),
          request.email.trim(),
          total,
        ],
      );
      return true;
    });
  } catch (error) {
    // The same token twice. The transaction was undone, so its places are free again.
    if (isUniqueViolation(error)) return false;
    throw error;
  }
}

export async function findBooking(db: Db, token: string): Promise<Booking | null> {
  const { rows } = await db.query<Row>(
    `SELECT id, lesson, starts_at, people, name, total_cents, cancelled_at
     FROM bookings WHERE token_hash = $1`,
    [hash(token)],
  );
  return rows[0] ? toBooking(rows[0]) : null;
}

/** Cancel a booking and give its places back. Doing it twice gives them back once. */
export async function cancel(db: Db, token: string, now: Date): Promise<CancelResult> {
  const booking = await findBooking(db, token);
  if (!booking) return 'not found';
  if (booking.cancelled) return 'cancelled';
  if (!canCancelFree(booking, now)) return 'too late';
  await db.query(
    `WITH cancelled AS (
       UPDATE bookings SET cancelled_at = $2
       WHERE token_hash = $1 AND cancelled_at IS NULL
       RETURNING lesson, starts_at, people
     )
     UPDATE sessions SET taken = taken - cancelled.people FROM cancelled
     WHERE sessions.lesson = cancelled.lesson AND sessions.starts_at = cancelled.starts_at`,
    [hash(token), now],
  );
  return 'cancelled';
}

interface Row {
  id: string;
  lesson: LessonId;
  starts_at: Date;
  people: number;
  name: string;
  total_cents: number;
  cancelled_at: Date | null;
}

const toBooking = (row: Row): Booking => ({
  id: row.id,
  lesson: row.lesson,
  ...toSchoolTime(row.starts_at),
  people: row.people,
  name: row.name,
  totalCents: row.total_cents,
  cancelled: row.cancelled_at !== null,
});

async function mustFind(db: Db, token: string): Promise<Booking> {
  const booking = await findBooking(db, token);
  if (!booking) throw new Error('A booking disappeared right after it was saved');
  return booking;
}

// A random UUID can't be guessed, so a fast hash is enough. Passwords would need a slow one.
const hash = (token: string): Buffer => createHash('sha256').update(token).digest();

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === '23505';
