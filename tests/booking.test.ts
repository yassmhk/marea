import { describe, expect, it } from 'vitest';
import {
  addDays,
  isBookableDate,
  canCancelFree,
  lessonById,
  quote,
  schoolToday,
  toSchoolTime,
  sessionsFor,
  toIcs,
  toInstant,
  validate,
  type Booking,
} from '../shared/booking';
import { TEXT } from '../web/i18n';

const first = lessonById('first');
const taken = (places: number) => new Map([['09:30', places]]);
const booking: Booking = {
  id: 'a1',
  lesson: 'first',
  date: '2026-07-15',
  time: '09:30',
  people: 3,
  name: 'Ana',
  totalCents: 10500,
  cancelled: false,
};
const early = new Date('2026-07-05T00:00:00Z');

describe('time at the school', () => {
  it('uses summer and winter offsets', () => {
    expect(toInstant('2026-07-15', '09:30').toISOString()).toBe('2026-07-15T07:30:00.000Z');
    expect(toInstant('2026-12-15', '09:30').toISOString()).toBe('2026-12-15T08:30:00.000Z');
  });
  it('is right on the days the clocks change', () => {
    expect(toInstant('2026-03-29', '09:30').toISOString()).toBe('2026-03-29T07:30:00.000Z');
    expect(toInstant('2026-10-25', '09:30').toISOString()).toBe('2026-10-25T08:30:00.000Z');
  });
  it('goes back to the time on the school clock', () => {
    expect(toSchoolTime(new Date('2026-07-15T22:30:00Z'))).toEqual({
      date: '2026-07-16',
      time: '00:30',
    });
  });
  it('knows it is already tomorrow at the school', () => {
    expect(schoolToday(new Date('2026-07-15T22:30:00Z'))).toBe('2026-07-16');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
describe('sessions', () => {
  const first930 = (places: number, now: Date) =>
    sessionsFor(first, '2026-07-15', taken(places), now)[0];
  it('takes the places gone off the capacity', () => {
    expect(first930(3, early)).toEqual({ time: '09:30', left: 5, status: 'open' });
  });
  it('marks a session full, never negative', () => {
    expect(first930(9, early)).toMatchObject({ left: 0, status: 'full' });
  });
  it('closes booking two hours before the start', () => {
    expect(first930(0, new Date('2026-07-15T05:30:00Z'))?.status).toBe('open');
    expect(first930(0, new Date('2026-07-15T05:30:01Z'))?.status).toBe('closed');
  });
  it('opens two weeks ahead, except on Mondays', () => {
    const now = new Date('2026-07-01T10:00:00Z');
    const bookable = (date: string) => isBookableDate(date, now);
    expect(['2026-07-01', '2026-07-14'].map(bookable)).toEqual([true, true]);
    expect(['2026-06-30', '2026-07-15', '2026-07-13'].map(bookable)).toEqual([false, false, false]);
  });
});
describe('price', () => {
  it('gives 10% off from four people', () => {
    expect(quote(first, 3).totalCents).toBe(10500);
    expect(quote(first, 4)).toEqual({ baseCents: 14000, discountCents: 1400, totalCents: 12600 });
  });
  it('charges a private lesson once', () =>
    expect(quote(lessonById('private'), 2).totalCents).toBe(7000));
});
describe('form', () => {
  const open = { time: '09:30', left: 2, status: 'open' as const };
  it('accepts a good booking', () =>
    expect(validate({ name: 'Ana', email: 'ana@example.com', people: 2 }, open)).toEqual([]));
  it('refuses more people than places', () =>
    expect(validate({ name: 'Ana', email: 'ana@example.com', people: 3 }, open)).toEqual([
      'people',
    ]));
  it('lists every problem at once', () =>
    expect(validate({ name: ' ', email: 'ana@', people: 1 }, undefined)).toEqual([
      'session',
      'name',
      'email',
    ]));
});
describe('after booking', () => {
  it('allows free cancellation until 24 hours before', () => {
    expect(canCancelFree(booking, new Date('2026-07-14T07:30:00Z'))).toBe(true);
    expect(canCancelFree(booking, new Date('2026-07-14T07:30:01Z'))).toBe(false);
  });
  it('writes a valid calendar event', () => {
    const ics = toIcs(booking, 'Surf, first wave', early);
    expect(ics).toContain('DTSTART:20260715T073000Z\r\nDTEND:20260715T090000Z');
    expect(ics).toContain('SUMMARY:Surf\\, first wave');
  });
});
it('has the same texts in every language', () => {
  const keys = Object.keys(TEXT.en).sort();
  expect(Object.keys(TEXT.es).sort()).toEqual(keys);
  expect(Object.keys(TEXT.fr).sort()).toEqual(keys);
});
