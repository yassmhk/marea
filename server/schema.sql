-- One row per session that has had a booking. The counter and its CHECK are what stops two people
-- from taking the last place: PostgreSQL updates a row one transaction at a time.
CREATE TABLE sessions (
  lesson text NOT NULL,
  starts_at timestamptz NOT NULL,
  capacity integer NOT NULL,
  taken integer NOT NULL DEFAULT 0,
  PRIMARY KEY (lesson, starts_at),
  CHECK (taken BETWEEN 0 AND capacity)
);

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The browser keeps the token and we keep its hash, so a leaked table gives no access.
  token_hash bytea NOT NULL UNIQUE,
  lesson text NOT NULL,
  starts_at timestamptz NOT NULL,
  people integer NOT NULL CHECK (people > 0),
  name text NOT NULL,
  email text NOT NULL,
  total_cents integer NOT NULL CHECK (total_cents >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  FOREIGN KEY (lesson, starts_at) REFERENCES sessions
);
