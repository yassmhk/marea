import { useEffect, useState } from 'react';
import { canCancelFree, type Booking } from '../shared/booking';
import { cancelBooking, getBooking } from './api';
import { BookingCard } from './BookingCard';
import { TEXT, type Lang } from './i18n';

interface Props {
  lang: Lang;
  tokens: string[];
  /** The server no longer has this booking. */
  onForget: (token: string) => void;
}

export function MyBookings({ lang, tokens, onForget }: Props) {
  const t = TEXT[lang];
  return (
    <section className="list">
      <h2>{t.mine}</h2>
      {tokens.length === 0 && <p>{t.none}</p>}
      {tokens.map((token) => (
        <MyBooking key={token} lang={lang} token={token} onForget={onForget} />
      ))}
    </section>
  );
}

function MyBooking({
  lang,
  token,
  onForget,
}: {
  lang: Lang;
  token: string;
  onForget: (token: string) => void;
}) {
  const t = TEXT[lang];
  const [booking, setBooking] = useState<Booking | null>(null);
  const [failed, setFailed] = useState(false);
  const [tooLate, setTooLate] = useState(false);

  useEffect(() => {
    let current = true;
    getBooking(token).then(
      (found) => {
        if (!current) return;
        if (found) setBooking(found);
        else onForget(token);
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
    // onForget changes on every render, and loading again because of that would be a waste.
  }, [token]);

  async function cancel(cancelling: Booking) {
    setFailed(false);
    try {
      if (await cancelBooking(token)) setBooking({ ...cancelling, cancelled: true });
      else setTooLate(true);
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      {booking && (
        <BookingCard lang={lang} booking={booking}>
          {!booking.cancelled &&
            (canCancelFree(booking, new Date()) && !tooLate ? (
              <button className="ghost" onClick={() => cancel(booking)}>
                {t.cancel}
              </button>
            ) : (
              <small>{t.lateCancel}</small>
            ))}
        </BookingCard>
      )}
      {failed && (
        <p className="error" role="alert">
          {t.errServer}
        </p>
      )}
    </>
  );
}
