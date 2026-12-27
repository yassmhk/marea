# Marea, an online booking page

Booking page for an invented surf school, in English, Spanish and French.

- Shows the places left in each session and closes booking two hours before the start.
- Works out group discounts in cents, so totals never drift.
- Handles the school's time zone and daylight saving, wherever the visitor is.
- Creates a calendar file and allows free cancellation until 24 hours before.

React, TypeScript and Vite. The booking rules are in `src/booking.ts`, apart from the interface, with tests in `tests/`.

    npm install
    npm test
    npm run dev

This is a demo: bookings are kept in the visitor's browser. A real school would need a server and database, so that two people cannot take the last place at the same time.
