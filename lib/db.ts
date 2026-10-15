import { Pool, types } from "pg";
import { SCHEMA_SQL } from "./schema";
import seed from "../data/seed.json";
import { DEFAULT_SETTINGS, sanitizeSettings } from "./srs";
import type { AppData, Problem, Review, Settings } from "./types";

// Return DATE columns as plain 'YYYY-MM-DD' strings (no timezone shifting).
types.setTypeParser(1082, (v: string) => v);

const g = globalThis as unknown as { _pool?: Pool; _ready?: Promise<void> };

function pool(): Pool {
  if (!g._pool) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    const local = /localhost|127\.0\.0\.1/.test(url);
    g._pool = new Pool({
      connectionString: url.replace(/[?&]sslmode=[^&]*/g, ""),
      ssl: local ? false : { rejectUnauthorized: false },
      max: 3, // serverless-friendly
    });
  }
  return g._pool;
}

/** Creates tables and seeds the 75 problems on first use. Safe to call repeatedly. */
export function ready(): Promise<void> {
  if (!g._ready) {
    g._ready = init().catch((e) => {
      g._ready = undefined;
      throw e;
    });
  }
  return g._ready;
}

async function init() {
  const db = pool();
  await db.query(SCHEMA_SQL);
  const { rows } = await db.query("SELECT count(*)::int AS n FROM problems");
  if (rows[0].n > 0) return;

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    for (const p of seed.problems as any[]) {
      await client.query(
        `INSERT INTO problems (lc_id, seq, title, topic, difficulty, url, status, first_solved, manual_rating, time_min, pattern, solution_url, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT DO NOTHING`,
        [p.lcId, p.seq, p.title, p.topic, p.difficulty, p.url, p.status, p.firstSolved, p.manualRating, p.timeMin, p.pattern, p.solutionUrl, p.notes],
      );
    }
    for (const r of seed.reviews as any[]) {
      await client.query(
        `INSERT INTO reviews (lc_id, review_date, rating, time_min, independent, takeaway) VALUES ($1,$2,$3,$4,$5,$6)`,
        [r.lcId, r.reviewDate, r.rating, r.timeMin, r.independent, r.takeaway],
      );
    }
    await client.query(`INSERT INTO settings (id, data) VALUES (1, '{}') ON CONFLICT DO NOTHING`);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

const mapProblem = (r: any): Problem => ({
  lcId: r.lc_id,
  seq: r.seq,
  title: r.title,
  topic: r.topic,
  difficulty: r.difficulty,
  url: r.url,
  status: r.status,
  firstSolved: r.first_solved,
  manualRating: r.manual_rating,
  timeMin: r.time_min,
  pattern: r.pattern,
  solutionUrl: r.solution_url,
  notes: r.notes,
});

const mapReview = (r: any): Review => ({
  id: r.id,
  lcId: r.lc_id,
  reviewDate: r.review_date,
  rating: r.rating,
  timeMin: r.time_min,
  independent: r.independent,
  takeaway: r.takeaway,
});

export async function getSettings(): Promise<Settings> {
  const { rows } = await pool().query("SELECT data FROM settings WHERE id = 1");
  return sanitizeSettings({ ...DEFAULT_SETTINGS, ...(rows[0]?.data ?? {}) });
}

export async function saveSettings(s: Settings): Promise<Settings> {
  const clean = sanitizeSettings(s);
  await pool().query(
    `INSERT INTO settings (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
    [JSON.stringify(clean)],
  );
  return clean;
}

export async function getAll(): Promise<AppData> {
  const db = pool();
  const [p, r, settings] = await Promise.all([
    db.query("SELECT * FROM problems ORDER BY seq"),
    db.query("SELECT * FROM reviews ORDER BY review_date, id"),
    getSettings(),
  ]);
  return { problems: p.rows.map(mapProblem), reviews: r.rows.map(mapReview), settings };
}

const PROBLEM_COLS: Record<string, string> = {
  status: "status",
  firstSolved: "first_solved",
  manualRating: "manual_rating",
  timeMin: "time_min",
  pattern: "pattern",
  solutionUrl: "solution_url",
  notes: "notes",
};

export async function updateProblem(lcId: number, patch: Record<string, unknown>): Promise<Problem | null> {
  const sets: string[] = [];
  const vals: unknown[] = [];
  for (const [k, col] of Object.entries(PROBLEM_COLS)) {
    if (k in patch) {
      vals.push(patch[k] === "" ? null : patch[k]);
      sets.push(`${col} = $${vals.length}`);
    }
  }
  if (!sets.length) return null;
  vals.push(lcId);
  const { rows } = await pool().query(`UPDATE problems SET ${sets.join(", ")} WHERE lc_id = $${vals.length} RETURNING *`, vals);
  return rows[0] ? mapProblem(rows[0]) : null;
}

export async function addReview(r: Omit<Review, "id">): Promise<Review> {
  const db = pool();
  const { rows } = await db.query(
    `INSERT INTO reviews (lc_id, review_date, rating, time_min, independent, takeaway) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [r.lcId, r.reviewDate, r.rating, r.timeMin, r.independent, r.takeaway || null],
  );
  // Logging an attempt on an unsolved problem marks it solved (and sets first-solved date).
  await db.query(
    `UPDATE problems SET status = CASE WHEN status IN ('Not Started','In Progress') THEN 'Solved' ELSE status END,
                         first_solved = COALESCE(first_solved, $2::date)
     WHERE lc_id = $1`,
    [r.lcId, r.reviewDate],
  );
  return mapReview(rows[0]);
}

export async function deleteReview(id: number): Promise<void> {
  await pool().query("DELETE FROM reviews WHERE id = $1", [id]);
}
