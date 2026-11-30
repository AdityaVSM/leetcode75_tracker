CREATE TABLE IF NOT EXISTS problems (
  lc_id         INTEGER PRIMARY KEY,
  seq           INTEGER NOT NULL,
  title         TEXT NOT NULL,
  topic         TEXT NOT NULL,
  difficulty    TEXT NOT NULL CHECK (difficulty IN ('Easy','Medium','Hard')),
  url           TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'Not Started'
                CHECK (status IN ('Not Started','In Progress','Solved','Revisiting','Mastered')),
  first_solved  DATE,
  manual_rating TEXT CHECK (manual_rating IN ('Again','Hard','Good','Easy')),
  time_min      INTEGER,
  pattern       TEXT,
  solution_url  TEXT,
  notes         TEXT
);

CREATE TABLE IF NOT EXISTS reviews (
  id          SERIAL PRIMARY KEY,
  lc_id       INTEGER NOT NULL REFERENCES problems(lc_id) ON DELETE CASCADE,
  review_date DATE NOT NULL,
  rating      TEXT NOT NULL CHECK (rating IN ('Again','Hard','Good','Easy')),
  time_min    INTEGER,
  independent BOOLEAN NOT NULL DEFAULT TRUE,
  takeaway    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reviews_lc_id_idx ON reviews(lc_id);

-- Legacy single-user columns/tables below (problems.status…, settings) are only read once, to migrate into the first account.
-- Single row holding adjustable calculation settings (JSON). Missing keys fall back to defaults.
CREATE TABLE IF NOT EXISTS settings (
  id   INTEGER PRIMARY KEY CHECK (id = 1),
  data JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- ---------- Auth & per-user data ----------
CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  name           TEXT,
  email          TEXT NOT NULL UNIQUE,          -- stored lower-cased
  email_verified BOOLEAN NOT NULL DEFAULT FALSE, -- true once an OAuth provider vouched for it
  password_hash  TEXT,                           -- NULL for OAuth-only accounts
  image          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Linked OAuth identities (google / github).
CREATE TABLE IF NOT EXISTS accounts (
  user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider            TEXT NOT NULL,
  provider_account_id TEXT NOT NULL,
  PRIMARY KEY (provider, provider_account_id)
);
CREATE INDEX IF NOT EXISTS accounts_user_idx ON accounts(user_id);

-- Each user's progress on each problem (the "solved" tag lives here). Missing row = Not Started.
CREATE TABLE IF NOT EXISTS user_problems (
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lc_id         INTEGER NOT NULL REFERENCES problems(lc_id) ON DELETE CASCADE,
  status        TEXT NOT NULL DEFAULT 'Not Started'
                CHECK (status IN ('Not Started','In Progress','Solved','Revisiting','Mastered')),
  first_solved  DATE,
  manual_rating TEXT CHECK (manual_rating IN ('Again','Hard','Good','Easy')),
  time_min      INTEGER,
  pattern       TEXT,
  solution_url  TEXT,
  notes         TEXT,
  PRIMARY KEY (user_id, lc_id)
);

ALTER TABLE reviews ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS reviews_user_idx ON reviews(user_id);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data    JSONB NOT NULL DEFAULT '{}'::jsonb
);
