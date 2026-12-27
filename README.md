# Marea

Online booking for a surf school, in English, Spanish and French, that never sells the same place twice.

![Booking page with lessons, days, times with the places left, and the total.](docs/booking.png)

This is a portfolio project: the school is made up and no real business has used it.

## What it does

- Shows the places left in each session and refreshes them while the page is open.
- Works out group discounts, and closes booking two hours before the start.
- Lets visitors see and cancel their bookings without an account, free until 24 hours before.
- Creates a calendar file.

## Run it

You need Docker.

```sh
cp .env.example .env   # then set a password
docker compose up --build
```

Open <http://localhost:3000>.

## The hard part: the last place

Two people press "Book" at the same moment and there is one place left. Checking first and saving later would sell it twice, because both checks see it free.

Here one SQL statement checks and takes the places, and PostgreSQL runs it on a row one transaction at a time:

```sql
UPDATE sessions SET taken = taken + $3
WHERE lesson = $1 AND starts_at = $2 AND taken + $3 <= capacity
```

If no row changes, the session is full. A `CHECK (taken BETWEEN 0 AND capacity)` guards the same rule if the code ever has a mistake. A test sends 20 bookings at once for 8 places and expects 8 to succeed.

## Other decisions

- **A lost answer doesn't book twice.** The browser makes up a random token for each booking and sends it again if it retries. The server recognises it and returns the first booking.
- **The token replaces an account.** Whoever has it can see and cancel that booking. The database keeps only its hash.
- **The rules are written once.** `shared/booking.ts` runs in the browser, to answer at once, and in the server, which has the final say on price, places and time.
- **Times belong to the school.** They are stored as exact instants and shown in the school's time zone, daylight saving included.
- **Money is in whole cents**, so totals never drift.

## Limits

- It sends no emails, so a visitor who clears the browser's data loses access to the booking.
- Lessons and prices are in the code, and there is no screen for the school's staff.
- There are no payments.
- Nothing deletes old bookings. A real school would need to, to comply with data protection law.
- The limit of bookings per minute is counted in memory, so each server counts its own. Behind a proxy, set `TRUSTED_PROXIES` to its address.

## Development

You need Node.js 22 and PostgreSQL.

```sh
createdb marea
npm install
DATABASE_URL=postgresql://localhost/marea npm run dev:server
npm run dev:web   # in another terminal
```

| Folder         | What it holds                   |
| -------------- | ------------------------------- |
| `shared`       | Booking rules                   |
| `server`       | API with Fastify, and SQL       |
| `web`          | Page in React                   |
| `tests`, `e2e` | Tests of rules, API and browser |

Tests need databases of their own, **because they empty them**:

```sh
createdb marea_test && createdb marea_e2e
npm test
npm run build && npm run e2e
```
