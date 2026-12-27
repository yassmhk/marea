/** Booking rules for the school. No UI code here, so every rule can be tested on its own. */
export type LessonId = 'first' | 'improver' | 'private';
export interface Lesson {
  id: LessonId;
  minutes: number;
  capacity: number;
  priceCents: number;
  times: string[];
}
export interface Booking {
  id: string;
  lesson: LessonId;
  date: string;
  time: string;
  people: number;
  name: string;
  totalCents: number;
  cancelled: boolean;
}
export interface Session {
  time: string;
  left: number;
  status: 'open' | 'full' | 'closed';
}

export const ZONE = 'Europe/Madrid';
export const LESSONS: Lesson[] = [
  {
    id: 'first',
    minutes: 90,
    capacity: 8,
    priceCents: 3500,
    times: ['09:30', '11:30', '16:00', '18:00'],
  },
  {
    id: 'improver',
    minutes: 120,
    capacity: 6,
    priceCents: 4800,
    times: ['09:00', '12:00', '17:00'],
  },
  {
    id: 'private',
    minutes: 60,
    capacity: 2,
    priceCents: 7000,
    times: ['10:00', '13:00', '15:00', '19:00'],
  },
];
/** Bookings open two weeks ahead, today included. */
export const DAYS_AHEAD = 14;
export const CUTOFF_HOURS = 2;
export const FREE_CANCEL_HOURS = 24;
export const GROUP_SIZE = 4;
const GROUP_DISCOUNT = 0.1;
const HOUR = 3_600_000;

export const lessonById = (id: LessonId): Lesson => LESSONS.find((l) => l.id === id)!;

/** Converts a wall-clock time at the school into an exact instant, daylight saving included. */
export function toInstant(date: string, time: string): Date {
  const guess = Date.parse(`${date}T${time}:00Z`);
  const first = guess - offsetAt(guess);
  return new Date(guess - offsetAt(first));
}
function offsetAt(ms: number): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONE,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(ms)
      .map((x) => [x.type, x.value]),
  );
  return (
    Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`) -
    Math.floor(ms / 1000) * 1000
  );
}

/** The opposite of toInstant: the date and time that a clock at the school shows. */
export function toSchoolTime(instant: Date): { date: string; time: string } {
  const local = new Date(instant.getTime() + offsetAt(instant.getTime())).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

/** Today's date at the school, wherever the visitor is. */
export const schoolToday = (now: Date): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(now);
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
/** The school rests on Mondays. */
export const isRestDay = (date: string): boolean => new Date(`${date}T12:00:00Z`).getUTCDay() === 1;

export function isBookableDate(date: string, now: Date): boolean {
  const today = schoolToday(now);
  return date >= today && date < addDays(today, DAYS_AHEAD) && !isRestDay(date);
}

/** The sessions of one day. `taken` says how many places are gone at each time. */
export function sessionsFor(
  lesson: Lesson,
  date: string,
  taken: ReadonlyMap<string, number>,
  now: Date,
): Session[] {
  if (!isBookableDate(date, now)) return [];
  return lesson.times.map((time) => {
    const left = Math.max(0, lesson.capacity - (taken.get(time) ?? 0));
    const tooLate = toInstant(date, time).getTime() - now.getTime() < CUTOFF_HOURS * HOUR;
    return { time, left, status: tooLate ? 'closed' : left === 0 ? 'full' : 'open' };
  });
}

export interface Quote {
  baseCents: number;
  discountCents: number;
  totalCents: number;
}
/** Group lessons are priced per person. A private lesson has one price for one or two people. */
export function quote(lesson: Lesson, people: number): Quote {
  const baseCents = lesson.id === 'private' ? lesson.priceCents : lesson.priceCents * people;
  const discountCents =
    lesson.id !== 'private' && people >= GROUP_SIZE ? Math.round(baseCents * GROUP_DISCOUNT) : 0;
  return { baseCents, discountCents, totalCents: baseCents - discountCents };
}

export type FieldError = 'name' | 'email' | 'session' | 'people';
export function validate(
  input: { name: string; email: string; people: number },
  session: Session | undefined,
): FieldError[] {
  const errors: FieldError[] = [];
  if (!session || session.status !== 'open') errors.push('session');
  else if (!Number.isInteger(input.people) || input.people < 1 || input.people > session.left)
    errors.push('people');
  if (input.name.trim().length < 2) errors.push('name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.email.trim())) errors.push('email');
  return errors;
}

export const canCancelFree = (b: Booking, now: Date): boolean =>
  toInstant(b.date, b.time).getTime() - now.getTime() >= FREE_CANCEL_HOURS * HOUR;

const icsText = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
const icsDate = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
/** Calendar file that opens in Google Calendar, Apple Calendar and Outlook. */
export function toIcs(b: Booking, title: string, now: Date): string {
  const start = toInstant(b.date, b.time);
  const end = new Date(start.getTime() + lessonById(b.lesson).minutes * 60_000);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Marea demo//EN',
    'BEGIN:VEVENT',
    `UID:${b.id}@marea.example`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(title)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
