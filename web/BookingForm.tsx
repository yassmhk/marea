import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  addDays,
  DAYS_AHEAD,
  isRestDay,
  LESSONS,
  lessonById,
  quote,
  schoolToday,
  validate,
  type Booking,
  type FieldError,
  type LessonId,
  type Session,
} from '../shared/booking';
import { getSessions, sendBooking } from './api';
import { formatDay, formatLongDay, formatMoney } from './format';
import { TEXT, type Lang } from './i18n';

const REFRESH_MS = 30_000;

interface Props {
  lang: Lang;
  onBooked: (token: string, booking: Booking) => void;
}

/** The sessions of a lesson and day, refreshed now and then because other people are booking. */
function useSessions(lesson: LessonId, date: string) {
  const [loaded, setLoaded] = useState<{ key: string; sessions: Session[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const key = `${lesson} ${date}`;

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const sessions = await getSessions(lesson, date, signal);
        setLoaded({ key, sessions });
        setFailed(false);
      } catch {
        if (!signal?.aborted) setFailed(true);
      }
    },
    [lesson, date, key],
  );

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    const timer = setInterval(() => void refresh(controller.signal), REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [refresh]);

  // Never show the places of the day that was selected before.
  return { sessions: loaded?.key === key ? loaded.sessions : null, failed, refresh };
}

export function BookingForm({ lang, onBooked }: Props) {
  const t = TEXT[lang];
  const today = schoolToday(new Date());
  const days = Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(today, index));

  const [lessonId, setLessonId] = useState<LessonId>('first');
  const [date, setDate] = useState(() => days.slice(1).find((day) => !isRestDay(day)) ?? today);
  const [time, setTime] = useState('');
  const [people, setPeople] = useState(2);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const attempt = useRef({ key: '', token: '' });

  const { sessions, failed, refresh } = useSessions(lessonId, date);
  const lesson = lessonById(lessonId);
  const session = sessions?.find((item) => item.time === time && item.status === 'open');
  const most = session?.left ?? lesson.capacity;
  const count = Math.min(people, most);
  const price = quote(lesson, count);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate({ name, email, people: count }, session);
    setErrors(found);
    setSendFailed(false);
    if (found.length > 0) return;

    // If the answer is lost, trying again with the same token can't book the places twice.
    const key = [lessonId, date, time, count].join(' ');
    if (attempt.current.key !== key) attempt.current = { key, token: crypto.randomUUID() };
    const { token } = attempt.current;

    setSending(true);
    try {
      const request = { lesson: lessonId, date, time, people: count, name, email };
      const result = await sendBooking(token, request);
      if (Array.isArray(result)) {
        setErrors(result);
        await refresh();
      } else {
        onBooked(token, result);
      }
    } catch {
      setSendFailed(true);
    } finally {
      setSending(false);
    }
  }

  const problem = (field: FieldError, text: string) =>
    errors.includes(field) && (
      <p className="error" id={`e-${field}`} role="alert">
        {text}
      </p>
    );

  return (
    <form onSubmit={submit} noValidate>
      <div className="choose">
        <fieldset>
          <legend>{t.lesson}</legend>
          <div className="lessons">
            {LESSONS.map((item) => (
              <label key={item.id} className={`card ${item.id}`}>
                <input
                  type="radio"
                  name="lesson"
                  checked={item.id === lessonId}
                  onChange={() => {
                    setLessonId(item.id);
                    setTime('');
                  }}
                />
                <strong>{t[item.id]}</strong>
                <span>{t[`${item.id}Text`]}</span>
                <em>{formatMoney(lang, item.priceCents)}</em>
                <small>
                  {item.id === 'private' ? t.perLesson : t.perPerson}, {item.minutes} {t.min}
                </small>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>{t.day}</legend>
          <div className="days">
            {days.map((day) => (
              <label key={day} className={isRestDay(day) ? 'rest' : ''}>
                <input
                  type="radio"
                  name="day"
                  checked={day === date}
                  onChange={() => {
                    setDate(day);
                    setTime('');
                  }}
                  aria-label={formatLongDay(lang, day)}
                />
                <small>{formatDay(lang, day, { weekday: 'short' })}</small>
                <b>{formatDay(lang, day, { day: 'numeric' })}</b>
                <small>{formatDay(lang, day, { month: 'short' })}</small>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset aria-describedby="e-session" aria-busy={!sessions && !failed}>
          <legend>{t.time}</legend>
          {isRestDay(date) && <p>{t.rest}</p>}
          <div className="times">
            {sessions?.map((item) => (
              <label key={item.time} className={item.status}>
                <input
                  type="radio"
                  name="time"
                  disabled={item.status !== 'open'}
                  checked={item.time === time}
                  onChange={() => {
                    setTime(item.time);
                    setErrors([]);
                  }}
                />
                <b>{item.time}</b>
                <small>{item.status === 'open' ? `${item.left} ${t.left}` : t[item.status]}</small>
              </label>
            ))}
          </div>
          {failed && !sessions && (
            <p className="error" role="alert">
              {t.errServer}
            </p>
          )}
          {problem('session', t.errSession)}
        </fieldset>
      </div>
      <aside>
        <h2>{t[lessonId]}</h2>
        <p>
          {formatLongDay(lang, date)}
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
        {problem('people', t.errPeople)}
        <label className="field">
          {t.name}
          <input
            autoComplete="name"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={errors.includes('name')}
            aria-describedby="e-name"
          />
        </label>
        {problem('name', t.errName)}
        <label className="field">
          {t.email}
          <input
            type="email"
            autoComplete="email"
            maxLength={200}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={errors.includes('email')}
            aria-describedby="e-email"
          />
        </label>
        {problem('email', t.errEmail)}
        {price.discountCents > 0 && (
          <p className="sum">
            <span>{t.group}</span>
            <span>−{formatMoney(lang, price.discountCents)}</span>
          </p>
        )}
        <p className="sum total">
          <span>{t.total}</span>
          <span>{formatMoney(lang, price.totalCents)}</span>
        </p>
        {sendFailed && (
          <p className="error" role="alert">
            {t.errServer}
          </p>
        )}
        <button className="main" disabled={sending}>
          {t.book}
        </button>
        <small>{t.freeCancel}</small>
      </aside>
    </form>
  );
}
