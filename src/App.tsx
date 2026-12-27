import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  addDays,
  canCancelFree,
  isRestDay,
  LESSONS,
  lessonById,
  quote,
  schoolToday,
  sessionsFor,
  toIcs,
  validate,
  type Booking,
  type FieldError,
  type LessonId,
} from './booking';
import { TEXT, type Lang } from './i18n';
import { Sea } from './Sea';

const KEY = 'marea-bookings';
const LANGS: Lang[] = ['en', 'es', 'fr'];
function load(): Booking[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
const startLang = (): Lang => LANGS.find((l) => navigator.language.startsWith(l)) ?? 'en';

export function App() {
  const [lang, setLang] = useState<Lang>(startLang);
  const [bookings, setBookings] = useState<Booking[]>(load);
  const [now, setNow] = useState(() => new Date());
  const [view, setView] = useState<'book' | 'mine'>('book');
  const [lessonId, setLessonId] = useState<LessonId>('first');
  const today = schoolToday(now);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today, i)), [today]);
  const [date, setDate] = useState(() => {
    const d = addDays(today, 1);
    return isRestDay(d) ? addDays(d, 1) : d;
  });
  const [time, setTime] = useState('');
  const [people, setPeople] = useState(2);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [done, setDone] = useState<Booking | null>(null);
  const t = TEXT[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(bookings));
    } catch {
      /* private mode: keep them in memory */
    }
  }, [bookings]);
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const lesson = lessonById(lessonId);
  const sessions = sessionsFor(lesson, date, bookings, now);
  const session = sessions.find((s) => s.time === time && s.status === 'open');
  const most = session?.left ?? lesson.capacity;
  const count = Math.min(people, most);
  const price = quote(lesson, count);
  const money = (c: number) =>
    new Intl.NumberFormat(lang, {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: c % 100 ? 2 : 0,
    }).format(c / 100);
  const day = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  const longDay = (d: string) => day(d, { weekday: 'long', day: 'numeric', month: 'long' });

  function submit(e: FormEvent) {
    e.preventDefault();
    const at = new Date();
    const fresh = sessionsFor(lesson, date, bookings, at).find((s) => s.time === time);
    const found = validate({ name, email, people: count }, fresh);
    setNow(at);
    setErrors(found);
    if (found.length) return;
    const b: Booking = {
      id: crypto.randomUUID(),
      lesson: lessonId,
      date,
      time,
      people: count,
      name: name.trim(),
      email: email.trim(),
      totalCents: price.totalCents,
    };
    setBookings([...bookings, b]);
    setDone(b);
  }
  function download(b: Booking) {
    const url = URL.createObjectURL(
      new Blob([toIcs(b, `Marea: ${t[b.lesson]}`, new Date())], { type: 'text/calendar' }),
    );
    const a = Object.assign(document.createElement('a'), { href: url, download: 'marea.ics' });
    a.click();
    URL.revokeObjectURL(url);
  }
  const err = (f: FieldError, text: string) =>
    errors.includes(f) && (
      <p className="error" id={`e-${f}`}>
        {text}
      </p>
    );
  const line = (b: Booking) => (
    <>
      <h3>{t[b.lesson]}</h3>
      <p>
        {longDay(b.date)}, {b.time}
        <br />
        {b.people} {b.people === 1 ? t.place : t.places}, {money(b.totalCents)}
      </p>
    </>
  );

  return (
    <>
      <p className="demo">{t.demo}</p>
      <header>
        <Sea />
        <nav>
          <b className="logo">Marea</b>
          <div className="langs" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l} aria-pressed={l === lang} onClick={() => setLang(l)}>
                {l.toUpperCase()}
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
            {view === 'book' ? `${t.mine} (${bookings.length})` : t.back}
          </button>
        </nav>
        <h1>{t.title}</h1>
        <p>{t.intro}</p>
      </header>
      <main>
        {view === 'mine' ? (
          <section className="list">
            <h2>{t.mine}</h2>
            {bookings.length === 0 && <p>{t.none}</p>}
            {bookings.map((b) => (
              <article key={b.id}>
                {line(b)}
                <div className="row">
                  <button className="ghost" onClick={() => download(b)}>
                    {t.calendar}
                  </button>
                  {canCancelFree(b, now) ? (
                    <button
                      className="ghost"
                      onClick={() => setBookings(bookings.filter((x) => x.id !== b.id))}
                    >
                      {t.cancel}
                    </button>
                  ) : (
                    <small>{t.lateCancel}</small>
                  )}
                </div>
              </article>
            ))}
          </section>
        ) : done ? (
          <section className="list" role="status">
            <h2>{t.done}</h2>
            <article>
              {line(done)}
              <div className="row">
                <button className="main" onClick={() => download(done)}>
                  {t.calendar}
                </button>
                <button
                  className="ghost"
                  onClick={() => {
                    setDone(null);
                    setTime('');
                  }}
                >
                  {t.another}
                </button>
              </div>
            </article>
          </section>
        ) : (
          <form onSubmit={submit} noValidate>
            <div className="choose">
              <fieldset>
                <legend>{t.lesson}</legend>
                <div className="lessons">
                  {LESSONS.map((l) => (
                    <label key={l.id} className={`card ${l.id}`}>
                      <input
                        type="radio"
                        name="lesson"
                        checked={l.id === lessonId}
                        onChange={() => {
                          setLessonId(l.id);
                          setTime('');
                        }}
                      />
                      <strong>{t[l.id]}</strong>
                      <span>{t[`${l.id}Text`]}</span>
                      <em>{money(l.priceCents)}</em>
                      <small>
                        {l.id === 'private' ? t.perLesson : t.perPerson}, {l.minutes} {t.min}
                      </small>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>{t.day}</legend>
                <div className="days">
                  {days.map((d) => (
                    <label key={d} className={isRestDay(d) ? 'rest' : ''}>
                      <input
                        type="radio"
                        name="day"
                        checked={d === date}
                        onChange={() => {
                          setDate(d);
                          setTime('');
                        }}
                        aria-label={longDay(d)}
                      />
                      <small>{day(d, { weekday: 'short' })}</small>
                      <b>{day(d, { day: 'numeric' })}</b>
                      <small>{day(d, { month: 'short' })}</small>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset aria-describedby="e-session">
                <legend>{t.time}</legend>
                {sessions.length === 0 ? (
                  <p>{t.rest}</p>
                ) : (
                  <div className="times">
                    {sessions.map((s) => (
                      <label key={s.time} className={s.status}>
                        <input
                          type="radio"
                          name="time"
                          disabled={s.status !== 'open'}
                          checked={s.time === time}
                          onChange={() => {
                            setTime(s.time);
                            setErrors([]);
                          }}
                        />
                        <b>{s.time}</b>
                        <small>{s.status === 'open' ? `${s.left} ${t.left}` : t[s.status]}</small>
                      </label>
                    ))}
                  </div>
                )}
                {err('session', t.errSession)}
              </fieldset>
            </div>
            <aside>
              <h2>{t[lessonId]}</h2>
              <p>
                {longDay(date)}
                {session ? `, ${time}` : ''}
              </p>
              <div className="stepper">
                <span>{t.people}</span>
                <button
                  type="button"
                  aria-label={t.less}
                  disabled={count <= 1}
                  onClick={() => setPeople(count - 1)}
                >
                  −
                </button>
                <output aria-live="polite">{count}</output>
                <button
                  type="button"
                  aria-label={t.more}
                  disabled={count >= most}
                  onClick={() => setPeople(count + 1)}
                >
                  +
                </button>
              </div>
              {err('people', t.errPeople)}
              <label className="field">
                {t.name}
                <input
                  id="name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={errors.includes('name')}
                  aria-describedby="e-name"
                />
              </label>
              {err('name', t.errName)}
              <label className="field">
                {t.email}
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={errors.includes('email')}
                  aria-describedby="e-email"
                />
              </label>
              {err('email', t.errEmail)}
              {price.discountCents > 0 && (
                <p className="sum">
                  <span>{t.group}</span>
                  <span>−{money(price.discountCents)}</span>
                </p>
              )}
              <p className="sum total">
                <span>{t.total}</span>
                <span>{money(price.totalCents)}</span>
              </p>
              <button className="main">{t.book}</button>
              <small>{t.freeCancel}</small>
            </aside>
          </form>
        )}
      </main>
    </>
  );
}
