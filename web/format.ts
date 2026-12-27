import type { Lang } from './i18n';

export function formatMoney(lang: Lang, cents: number): string {
  return new Intl.NumberFormat(lang, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
}

export function formatDay(lang: Lang, date: string, options: Intl.DateTimeFormatOptions): string {
  // Noon in UTC, shown in UTC: the day is the same for every visitor.
  return new Intl.DateTimeFormat(lang, { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

export const formatLongDay = (lang: Lang, date: string): string =>
  formatDay(lang, date, { weekday: 'long', day: 'numeric', month: 'long' });
