import type { Problem, Rating, Review, Settings } from "./types";

/** Defaults mirror the "Settings & Guide" sheet of the original spreadsheet. */
export const DEFAULT_SETTINGS: Settings = {
  desiredRetention: 0.9,
  initialStability: 2.5,
  hardMultiplier: 0.7,
  goodMultiplier: 1.8,
  easyMultiplier: 2.6,
  againMultiplier: 0.3,
  minInterval: 1,
  maxInterval: 365,
  upcomingDays: 3,
  maxExponent: 8,
};

export type Priority = "Not started" | "Log a solve" | "OVERDUE" | "DUE TODAY" | "Upcoming" | "On track";

export interface Computed {
  lastReview: string | null;
  reviewCount: number;
  stability: number | null;
  difficultyScore: number | null;
  nextReview: string | null;
  daysUntil: number | null;
  retention: number | null;
  priority: Priority;
  lastRating: Rating | null;
}

const MS_DAY = 86_400_000;
const toUTC = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
export const daysBetween = (fromIso: string, toIso: string) => Math.round((toUTC(toIso) - toUTC(fromIso)) / MS_DAY);
export const addDays = (iso: string, n: number) => {
  const dt = new Date(toUTC(iso) + n * MS_DAY);
  return dt.toISOString().slice(0, 10);
};
export const todayIso = () => {
  const n = new Date();
  const p = (x: number) => String(x).padStart(2, "0");
  return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
};

const multiplierFor = (r: Rating, s: Settings) =>
  r === "Again" ? s.againMultiplier : r === "Hard" ? s.hardMultiplier : r === "Easy" ? s.easyMultiplier : s.goodMultiplier;

const difficultyFor = (r: Rating) => (r === "Again" ? 9 : r === "Hard" ? 7 : r === "Easy" ? 3 : 5);

/** Retention curve R(t) = exp(-t / S). */
export const retentionAt = (days: number, stability: number) => Math.exp(-Math.max(0, days) / stability);

/** Interval (days) that lands on the target retention: -S * ln(target), clamped. */
export const intervalFor = (stability: number, s: Settings) =>
  Math.min(s.maxInterval, Math.max(s.minInterval, Math.ceil(-stability * Math.log(s.desiredRetention))));

/**
 * Port of the spreadsheet formulas.
 * `reviews` = this problem's attempts, sorted oldest -> newest (ties: insertion order).
 */
export function compute(p: Problem, reviews: Review[], s: Settings, today: string): Computed {
  const count = reviews.length;
  const lastLog = count ? reviews[count - 1] : null;
  const lastReview = !p.firstSolved
    ? null
    : reviews.length
      ? reviews.reduce((m, r) => (r.reviewDate > m ? r.reviewDate : m), reviews[0].reviewDate)
      : p.firstSolved;

  // Latest logged rating, else the manual rating on the problem.
  const lastRating: Rating | null = lastLog?.rating ?? p.manualRating ?? null;

  let stability: number | null = null;
  let difficultyScore: number | null = null;
  let nextReview: string | null = null;
  let daysUntil: number | null = null;
  let retention: number | null = null;

  if (lastReview) {
    const growth = count === 0 || !lastRating ? 1 : Math.pow(multiplierFor(lastRating, s), Math.min(count, s.maxExponent));
    stability = Math.max(s.minInterval, s.initialStability * growth);
    difficultyScore = lastLog ? difficultyFor(lastLog.rating) : 5;
    nextReview = addDays(lastReview, intervalFor(stability, s));
    daysUntil = daysBetween(today, nextReview);
    retention = retentionAt(daysBetween(lastReview, today), stability);
  }

  let priority: Priority;
  if (p.status === "Not Started") priority = "Not started";
  else if (!nextReview || daysUntil === null) priority = "Log a solve";
  else if (daysUntil < 0) priority = "OVERDUE";
  else if (daysUntil === 0) priority = "DUE TODAY";
  else if (daysUntil <= s.upcomingDays) priority = "Upcoming";
  else priority = "On track";

  return { lastReview, reviewCount: count, stability, difficultyScore, nextReview, daysUntil, retention, priority, lastRating };
}

export interface Row extends Problem, Computed {}

export function computeAll(problems: Problem[], reviews: Review[], s: Settings, today: string): Row[] {
  const byId = new Map<number, Review[]>();
  const sorted = [...reviews].sort((a, b) => (a.reviewDate === b.reviewDate ? a.id - b.id : a.reviewDate < b.reviewDate ? -1 : 1));
  for (const r of sorted) {
    const arr = byId.get(r.lcId);
    if (arr) arr.push(r);
    else byId.set(r.lcId, [r]);
  }
  return problems.map((p) => ({ ...p, ...compute(p, byId.get(p.lcId) ?? [], s, today) }));
}

export interface Stats {
  total: number;
  solved: number;
  completion: number;
  dueToday: number;
  overdue: number;
  upcoming: number;
  attempts: number;
  avgRetention: number;
  scheduled: number;
  mastered: number;
  inProgress: number;
  byDifficulty: Record<"Easy" | "Medium" | "Hard", { solved: number; total: number }>;
}

export function stats(rows: Row[], reviews: Review[]): Stats {
  const isSolved = (r: Row) => r.status === "Solved" || r.status === "Mastered";
  const ret = rows.filter((r) => r.retention !== null).map((r) => r.retention as number);
  const byDifficulty = { Easy: { solved: 0, total: 0 }, Medium: { solved: 0, total: 0 }, Hard: { solved: 0, total: 0 } };
  for (const r of rows) {
    byDifficulty[r.difficulty].total++;
    if (isSolved(r)) byDifficulty[r.difficulty].solved++;
  }
  const solved = rows.filter(isSolved).length;
  return {
    total: rows.length,
    solved,
    completion: rows.length ? solved / rows.length : 0,
    dueToday: rows.filter((r) => r.priority === "DUE TODAY").length,
    overdue: rows.filter((r) => r.priority === "OVERDUE").length,
    upcoming: rows.filter((r) => r.priority === "Upcoming").length,
    attempts: reviews.length,
    avgRetention: ret.length ? ret.reduce((a, b) => a + b, 0) / ret.length : 0,
    scheduled: rows.filter((r) => r.nextReview).length,
    mastered: rows.filter((r) => r.status === "Mastered").length,
    inProgress: rows.filter((r) => r.status === "In Progress").length,
    byDifficulty,
  };
}

/** Clamp/validate settings coming from the client. */
export function sanitizeSettings(input: Partial<Settings>): Settings {
  const d = DEFAULT_SETTINGS;
  const num = (v: unknown, def: number, lo: number, hi: number) => {
    const n = typeof v === "number" && Number.isFinite(v) ? v : def;
    return Math.min(hi, Math.max(lo, n));
  };
  const minInterval = num(input.minInterval, d.minInterval, 1, 365);
  return {
    desiredRetention: num(input.desiredRetention, d.desiredRetention, 0.5, 0.99),
    initialStability: num(input.initialStability, d.initialStability, 0.1, 100),
    hardMultiplier: num(input.hardMultiplier, d.hardMultiplier, 0.05, 10),
    goodMultiplier: num(input.goodMultiplier, d.goodMultiplier, 0.05, 10),
    easyMultiplier: num(input.easyMultiplier, d.easyMultiplier, 0.05, 10),
    againMultiplier: num(input.againMultiplier, d.againMultiplier, 0.05, 10),
    minInterval,
    maxInterval: Math.max(minInterval, num(input.maxInterval, d.maxInterval, 1, 3650)),
    upcomingDays: Math.round(num(input.upcomingDays, d.upcomingDays, 0, 30)),
    maxExponent: Math.round(num(input.maxExponent, d.maxExponent, 1, 20)),
  };
}

export interface ForecastPoint {
  date: string;
  day: number; // days from today
  avgRetention: number | null; // mean predicted recall across scheduled problems, assuming no further reviews
  dueBy: number; // problems whose next review falls on or before this date
}

/** Projects average retention over the next `days` days from each problem's real stability and last review. */
export function forecast(rows: Row[], today: string, days = 30): ForecastPoint[] {
  const tracked = rows.filter((r) => r.lastReview && r.stability);
  return Array.from({ length: days + 1 }, (_, d) => {
    const date = addDays(today, d);
    const vals = tracked.map((r) => retentionAt(daysBetween(r.lastReview!, date), r.stability!));
    return {
      date,
      day: d,
      avgRetention: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null,
      dueBy: tracked.filter((r) => r.nextReview! <= date).length,
    };
  });
}

/** One problem's curve from its last review to a bit past its next review. */
export function problemCurve(r: Row, today: string): { date: string; day: number; retention: number }[] {
  if (!r.lastReview || !r.stability || !r.nextReview) return [];
  const span = Math.max(daysBetween(r.lastReview, r.nextReview) * 1.5, daysBetween(r.lastReview, today) + 3, 7);
  const n = Math.min(Math.ceil(span), 400);
  return Array.from({ length: n + 1 }, (_, d) => ({ date: addDays(r.lastReview!, d), day: d, retention: retentionAt(d, r.stability!) }));
}
