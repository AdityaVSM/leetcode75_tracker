// Same DDL as /schema.sql — bundled so it works inside serverless functions.
export const SCHEMA_SQL = `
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

-- Single row holding adjustable calculation settings (JSON). Missing keys fall back to defaults.
CREATE TABLE IF NOT EXISTS settings (
  id   INTEGER PRIMARY KEY CHECK (id = 1),
  data JSONB NOT NULL DEFAULT '{}'::jsonb
);
`;
