import type { ReactNode } from 'react';
import { toIcs, type Booking } from '../shared/booking';
import { formatLongDay, formatMoney } from './format';
import { TEXT, type Lang } from './i18n';

interface Props {
  lang: Lang;
  booking: Booking;
  children?: ReactNode;
}

export function BookingCard({ lang, booking, children }: Props) {
  const t = TEXT[lang];

  function download() {
    const calendar = toIcs(booking, `Marea: ${t[booking.lesson]}`, new Date());
    const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'marea.ics';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <article>
      <h3>{t[booking.lesson]}</h3>
      <p>
        {formatLongDay(lang, booking.date)}, {booking.time}
        <br />
        {booking.people} {booking.people === 1 ? t.place : t.places},{' '}
        {formatMoney(lang, booking.totalCents)}
      </p>
      <div className="row">
        {booking.cancelled ? (
          <strong>{t.cancelled}</strong>
        ) : (
          <button className="ghost" onClick={download}>
            {t.calendar}
          </button>
        )}
        {children}
      </div>
    </article>
  );
}
