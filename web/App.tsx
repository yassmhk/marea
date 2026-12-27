import { useEffect, useState } from 'react';
import type { Booking } from '../shared/booking';
import { BookingCard } from './BookingCard';
import { BookingForm } from './BookingForm';
import { TEXT, type Lang } from './i18n';
import { MyBookings } from './MyBookings';
import { Sea } from './Sea';
import { loadTokens, saveTokens } from './tokens';

const LANGS: Lang[] = ['en', 'es', 'fr'];
const startLang = (): Lang => LANGS.find((lang) => navigator.language.startsWith(lang)) ?? 'en';

export function App() {
  const [lang, setLang] = useState(startLang);
  const [tokens, setTokens] = useState(loadTokens);
  const [view, setView] = useState<'book' | 'mine'>('book');
  const [done, setDone] = useState<Booking | null>(null);
  const t = TEXT[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => saveTokens(tokens), [tokens]);

  return (
    <>
      <p className="demo">{t.demo}</p>
      <header>
        <Sea />
        <nav>
          <b className="logo">Marea</b>
          <div className="langs" role="group" aria-label="Language">
            {LANGS.map((item) => (
              <button key={item} aria-pressed={item === lang} onClick={() => setLang(item)}>
                {item.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            className="mine"
            onClick={() => {
              setView(view === 'book' ? 'mine' : 'book');
              setDone(null);
            }}
          >
            {view === 'book' ? `${t.mine} (${tokens.length})` : t.back}
          </button>
        </nav>
        <h1>{t.title}</h1>
        <p>{t.intro}</p>
      </header>
      <main>
        {view === 'mine' ? (
          <MyBookings
            lang={lang}
            tokens={tokens}
            onForget={(token) => setTokens((all) => all.filter((item) => item !== token))}
          />
        ) : done ? (
          <section className="list" role="status">
            <h2>{t.done}</h2>
            <BookingCard lang={lang} booking={done}>
              <button className="ghost" onClick={() => setDone(null)}>
                {t.another}
              </button>
            </BookingCard>
          </section>
        ) : (
          <BookingForm
            lang={lang}
            onBooked={(token, booking) => {
              setTokens((all) => (all.includes(token) ? all : [...all, token]));
              setDone(booking);
            }}
          />
        )}
      </main>
    </>
  );
}
