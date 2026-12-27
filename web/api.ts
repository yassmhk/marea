import type { Booking, FieldError, LessonId, Session } from '../shared/booking';

export interface BookingRequest {
  lesson: LessonId;
  date: string;
  time: string;
  people: number;
  name: string;
  email: string;
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function check(response: Response): Promise<Response> {
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  return response;
}

export async function getSessions(
  lesson: LessonId,
  date: string,
  signal?: AbortSignal,
): Promise<Session[]> {
  const query = new URLSearchParams({ lesson, date });
  return (await check(await fetch(`/api/sessions?${query}`, { signal }))).json();
}

/** Returns the booking, or the list of problems to show in the form. */
export async function sendBooking(
  token: string,
  request: BookingRequest,
): Promise<Booking | FieldError[]> {
  const response = await fetch('/api/bookings', {
    method: 'POST',
    headers: { ...auth(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  if (response.status === 409) {
    return ((await response.json()) as { errors: FieldError[] }).errors;
  }
  return (await check(response)).json();
}

/** Returns null if the server doesn't know the booking any more. */
export async function getBooking(token: string): Promise<Booking | null> {
  const response = await fetch('/api/booking', { headers: auth(token) });
  return response.status === 404 ? null : (await check(response)).json();
}

/** Returns false if it's too late to cancel. */
export async function cancelBooking(token: string): Promise<boolean> {
  const response = await fetch('/api/booking', { method: 'DELETE', headers: auth(token) });
  if (response.status === 409) return false;
  await check(response);
  return true;
}
