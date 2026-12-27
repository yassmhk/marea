import { describe, expect, it } from 'vitest';
import {
  addDays,
  canCancelFree,
  lessonById,
  quote,
  schoolToday,
  sessionsFor,
  toIcs,
  toInstant,
  validate,
  type Booking,
} from '../src/booking';
import { TEXT } from '../src/i18n';

const first = lessonById('first');
const none = () => 0;
const booking: Booking = {
  id: 'a1',
  lesson: 'first',
  date: '2026-07-15',
  time: '09:30',
  people: 3,
  name: 'Ana',
  email: 'ana@example.com',
  totalCents: 10500,
};
const early = new Date('2026-07-01T00:00:00Z');

describe('time at the school', () => {
  it('uses summer and winter offsets', () => {
    expect(toInstant('2026-07-15', '09:30').toISOString()).toBe('2026-07-15T07:30:00.000Z');
    expect(toInstant('2026-12-15', '09:30').toISOString()).toBe('2026-12-15T08:30:00.000Z');
  });
  it('is right on the days the clocks change', () => {
    expect(toInstant('2026-03-29', '09:30').toISOString()).toBe('2026-03-29T07:30:00.000Z');
    expect(toInstant('2026-10-25', '09:30').toISOString()).toBe('2026-10-25T08:30:00.000Z');
  });
  it('knows it is already tomorrow at the school', () => {
    expect(schoolToday(new Date('2026-07-15T22:30:00Z'))).toBe('2026-07-16');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
describe('sessions', () => {
  it('takes existing bookings off the places left', () => {
    expect(sessionsFor(first, '2026-07-15', [booking], early, none)[0]).toEqual({
      time: '09:30',
      left: 5,
      status: 'open',
    });
  });
  it('marks a session full, never negative', () => {
    expect(sessionsFor(first, '2026-07-15', [booking], early, () => 7)[0]).toMatchObject({
      left: 0,
      status: 'full',
    });
  });
  it('closes booking two hours before the start', () => {
    const at = (iso: string) =>
      sessionsFor(first, '2026-07-15', [], new Date(iso), none)[0]!.status;
    expect(at('2026-07-15T05:30:00Z')).toBe('open');
    expect(at('2026-07-15T05:30:01Z')).toBe('closed');
  });
  it('has no sessions on Mondays', () =>
    expect(sessionsFor(first, '2026-07-13', [], early, none)).toEqual([]));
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
