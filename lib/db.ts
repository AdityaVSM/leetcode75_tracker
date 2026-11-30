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
  status: r.status ?? "Not Started",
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

// ---------------------------------------------------------------- users

export interface DbUser {
  id: number;
  name: string | null;
  email: string;
  emailVerified: boolean;
  passwordHash: string | null;
  image: string | null;
}

const mapUser = (r: any): DbUser => ({
  id: r.id,
  name: r.name,
  email: r.email,
  emailVerified: r.email_verified,
  passwordHash: r.password_hash,
  image: r.image,
});

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  await ready();
  const { rows } = await pool().query("SELECT * FROM users WHERE email = $1", [email.trim().toLowerCase()]);
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function findUserById(id: number): Promise<DbUser | null> {
  await ready();
  const { rows } = await pool().query("SELECT * FROM users WHERE id = $1", [id]);
  return rows[0] ? mapUser(rows[0]) : null;
}

/**
 * Inserts a user. If this is the very first account, the pre-existing single-user data
 * (problem progress in `problems`, un-owned reviews, settings row 1) is copied into it,
 * so upgrading an existing deployment loses nothing.
 * Returns null if the email is already taken.
 */
export async function createUser(u: { name: string | null; email: string; emailVerified: boolean; passwordHash: string | null; image: string | null }): Promise<DbUser | null> {
  await ready();
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(7575)"); // serialize "first user" detection
    const { rows: before } = await client.query("SELECT count(*)::int AS n FROM users");
    const { rows } = await client.query(
      `INSERT INTO users (name, email, email_verified, password_hash, image) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (email) DO NOTHING RETURNING *`,
      [u.name, u.email.trim().toLowerCase(), u.emailVerified, u.passwordHash, u.image],
    );
    if (!rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }
    const id = rows[0].id;
    if (before[0].n === 0) {
      await client.query(
        `INSERT INTO user_problems (user_id, lc_id, status, first_solved, manual_rating, time_min, pattern, solution_url, notes)
         SELECT $1, lc_id, status, first_solved, manual_rating, time_min, pattern, solution_url, notes FROM problems
         WHERE status <> 'Not Started' OR first_solved IS NOT NULL OR manual_rating IS NOT NULL OR time_min IS NOT NULL
            OR pattern IS NOT NULL OR solution_url IS NOT NULL OR notes IS NOT NULL`,
        [id],
      );
      await client.query("UPDATE reviews SET user_id = $1 WHERE user_id IS NULL", [id]);
      await client.query("INSERT INTO user_settings (user_id, data) SELECT $1, data FROM settings WHERE id = 1 ON CONFLICT DO NOTHING", [id]);
    }
    await client.query("COMMIT");
    return mapUser(rows[0]);
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

export async function findUserByAccount(provider: string, providerAccountId: string): Promise<DbUser | null> {
  await ready();
  const { rows } = await pool().query(
    "SELECT u.* FROM accounts a JOIN users u ON u.id = a.user_id WHERE a.provider = $1 AND a.provider_account_id = $2",
    [provider, providerAccountId],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function linkAccount(userId: number, provider: string, providerAccountId: string): Promise<void> {
  await pool().query("INSERT INTO accounts (user_id, provider, provider_account_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [
    userId,
    provider,
    providerAccountId,
  ]);
}

/** Called when an OAuth provider has verified this email for an existing account. */
export async function markEmailVerified(userId: number, opts: { dropPassword: boolean; name?: string | null; image?: string | null }): Promise<void> {
  await pool().query(
    `UPDATE users SET email_verified = TRUE,
       password_hash = CASE WHEN $2 THEN NULL ELSE password_hash END,
       name = COALESCE(name, $3), image = COALESCE(image, $4)
     WHERE id = $1`,
    [userId, opts.dropPassword, opts.name ?? null, opts.image ?? null],
  );
}

// ---------------------------------------------------------------- per-user data

export async function getSettings(userId: number): Promise<Settings> {
  const { rows } = await pool().query("SELECT data FROM user_settings WHERE user_id = $1", [userId]);
  return sanitizeSettings({ ...DEFAULT_SETTINGS, ...(rows[0]?.data ?? {}) });
}

export async function saveSettings(userId: number, s: Settings): Promise<Settings> {
  const clean = sanitizeSettings(s);
  await pool().query(
    `INSERT INTO user_settings (user_id, data) VALUES ($1, $2::jsonb) ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data`,
    [userId, JSON.stringify(clean)],
  );
  return clean;
}

const PROBLEM_SELECT = `
  SELECT p.lc_id, p.seq, p.title, p.topic, p.difficulty, p.url,
         up.status, up.first_solved, up.manual_rating, up.time_min, up.pattern, up.solution_url, up.notes
  FROM problems p LEFT JOIN user_problems up ON up.lc_id = p.lc_id AND up.user_id = $1`;

export async function getAll(userId: number): Promise<AppData> {
  const db = pool();
  const [p, r, settings] = await Promise.all([
    db.query(`${PROBLEM_SELECT} ORDER BY p.seq`, [userId]),
    db.query("SELECT * FROM reviews WHERE user_id = $1 ORDER BY review_date, id", [userId]),
    getSettings(userId),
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

export async function updateProblem(userId: number, lcId: number, patch: Record<string, unknown>): Promise<Problem | null> {
  const cols: string[] = [];
  const vals: unknown[] = [userId, lcId];
  for (const [k, col] of Object.entries(PROBLEM_COLS)) {
    if (k in patch) {
      vals.push(patch[k] === "" ? null : patch[k]);
      cols.push(col);
    }
  }
  if (!cols.length) return null;
  const db = pool();
  const exists = await db.query("SELECT 1 FROM problems WHERE lc_id = $1", [lcId]);
  if (!exists.rowCount) return null;
  // A NULL status in the patch means "reset" → store the default.
  const valueExpr = (c: string, i: number) => (c === "status" ? `COALESCE($${i + 3}, 'Not Started')` : `$${i + 3}`);
  await db.query(
    `INSERT INTO user_problems (user_id, lc_id, ${cols.join(", ")}) VALUES ($1, $2, ${cols.map(valueExpr).join(", ")})
     ON CONFLICT (user_id, lc_id) DO UPDATE SET ${cols.map((c) => `${c} = EXCLUDED.${c}`).join(", ")}`,
    vals,
  );
  const { rows } = await db.query(`${PROBLEM_SELECT} WHERE p.lc_id = $2`, [userId, lcId]);
  return rows[0] ? mapProblem(rows[0]) : null;
}

export async function addReview(userId: number, r: Omit<Review, "id">): Promise<Review | null> {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const exists = await client.query("SELECT 1 FROM problems WHERE lc_id = $1", [r.lcId]);
    if (!exists.rowCount) {
      await client.query("ROLLBACK");
      return null;
    }
    const { rows } = await client.query(
      `INSERT INTO reviews (user_id, lc_id, review_date, rating, time_min, independent, takeaway) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [userId, r.lcId, r.reviewDate, r.rating, r.timeMin, r.independent, r.takeaway || null],
    );
    // Logging an attempt on an unsolved problem tags it Solved for this user. First-solved becomes the
    // earliest known solve, so back-dating an attempt moves it earlier.
    await client.query(
      `INSERT INTO user_problems (user_id, lc_id, status, first_solved) VALUES ($1, $2, 'Solved', $3::date)
       ON CONFLICT (user_id, lc_id) DO UPDATE SET
         status = CASE WHEN user_problems.status IN ('Not Started','In Progress') THEN 'Solved' ELSE user_problems.status END,
         first_solved = LEAST(COALESCE(user_problems.first_solved, EXCLUDED.first_solved), EXCLUDED.first_solved)`,
      [userId, r.lcId, r.reviewDate],
    );
    await client.query("COMMIT");
    return mapReview(rows[0]);
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function deleteReview(userId: number, id: number): Promise<void> {
  await pool().query("DELETE FROM reviews WHERE id = $1 AND user_id = $2", [id, userId]);
}

/** Wipes this user's progress (statuses, notes, attempts). Settings are kept. */
export async function resetProgress(userId: number): Promise<{ problems: number; reviews: number }> {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const r = await client.query("DELETE FROM reviews WHERE user_id = $1", [userId]);
    const p = await client.query("DELETE FROM user_problems WHERE user_id = $1", [userId]);
    await client.query("COMMIT");
    return { problems: p.rowCount ?? 0, reviews: r.rowCount ?? 0 };
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
