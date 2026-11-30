"use client";
import { useState } from "react";
import { problemCurve, type Row } from "@/lib/srs";
import { RATINGS, STATUSES, type Rating, type Review } from "@/lib/types";
import { fmtDate, pct, rel } from "./format";
import { badgeClass } from "./Today";
import RetentionChart from "./RetentionChart";

interface Props {
  row: Row;
  reviews: Review[];
  today: string;
  target: number;
  onClose: () => void;
  onUpdate: (patch: Record<string, unknown>) => Promise<void>;
  onAddReview: (r: Omit<Review, "id">) => Promise<void>;
  onDeleteReview: (id: number) => Promise<void>;
}

export default function ProblemDrawer({ row, reviews, today, target, onClose, onUpdate, onAddReview, onDeleteReview }: Props) {
  const [notes, setNotes] = useState(row.notes ?? "");
  const [pattern, setPattern] = useState(row.pattern ?? "");
  const [solution, setSolution] = useState(row.solutionUrl ?? "");
  const [rating, setRating] = useState<Rating>("Good");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [solo, setSolo] = useState(true);
  const [takeaway, setTakeaway] = useState("");
  const [busy, setBusy] = useState(false);
  const curve = problemCurve(row, today);
  const run = (fn: () => Promise<void>) => fn().catch(() => {});

  const minutes = time.trim() === "" ? null : Number(time);
  const timeInvalid = minutes !== null && !(Number.isFinite(minutes) && minutes >= 0 && minutes <= 1440);
  const dateInvalid = !date || date > today;

  const submit = async () => {
    if (busy || timeInvalid || dateInvalid) return;
    setBusy(true);
    try {
      await onAddReview({ lcId: row.lcId, reviewDate: date, rating, timeMin: minutes === null ? null : Math.round(minutes), independent: solo, takeaway: takeaway.trim() || null });
      setTakeaway(""); setTime(""); // only clear the form once it's actually saved
    } catch {
      // error banner is shown by App; keep the inputs so nothing is lost
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <aside className="drawer">
        <div className="row" style={{ marginBottom: 4 }}>
          <span className="muted small sp">#{row.seq} · LC {row.lcId} · {row.topic}</span>
          <button className="btn ghost" onClick={onClose}>Close</button>
        </div>
        <div style={{ fontSize: 18, fontWeight: 650, letterSpacing: "-0.01em" }}>
          <a href={row.url} target="_blank" rel="noreferrer">{row.title} ↗</a>
        </div>
        <div className="row small" style={{ margin: "6px 0 0" }}>
          <span><span className={`dot ${row.difficulty}`} />{row.difficulty}</span>
          <span className={badgeClass(row.priority)}>{row.priority}</span>
        </div>

        <div className="kv">
          <div><b>{row.nextReview ? fmtDate(row.nextReview) : "—"}</b><span>Next review {row.daysUntil !== null ? `(${rel(row.daysUntil)})` : ""}</span></div>
          <div><b>{pct(row.retention)}</b><span>Retention now</span></div>
          <div><b>{row.stability ? `${row.stability.toFixed(1)}d` : "—"}</b><span>Stability · {row.reviewCount} attempts</span></div>
        </div>

        {curve.length > 0 && (
          <div className="card" style={{ marginBottom: 12, padding: "10px 12px" }}>
            <RetentionChart
              points={curve.map((p) => ({ date: p.date, value: p.retention, detail: `${p.day} day${p.day === 1 ? "" : "s"} after last review` }))}
              target={target}
              markers={[
                ...(row.lastReview !== today ? [{ date: today, label: "today" }] : []),
                { date: row.nextReview!, label: "next review" },
              ]}
              ariaLabel={`Retention for ${row.title}: ${pct(row.retention)} now, next review ${fmtDate(row.nextReview)}.`}
            />
            <div className="muted small">Predicted recall since your last attempt ({fmtDate(row.lastReview)}), from this problem&apos;s stability of {row.stability!.toFixed(1)} days.</div>
          </div>
        )}

        <div className="grid g2">
          <div className="field">
            <label>Status</label>
            <select value={row.status} onChange={(e) => run(() => onUpdate({ status: e.target.value }))}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="field">
            <label>First solved</label>
            <input type="date" value={row.firstSolved ?? ""} onChange={(e) => run(() => onUpdate({ firstSolved: e.target.value || null }))} />
          </div>
        </div>

        <div className="field"><label>Pattern / insight</label>
          <input type="text" value={pattern} onChange={(e) => setPattern(e.target.value)} onBlur={() => pattern !== (row.pattern ?? "") && run(() => onUpdate({ pattern }))} /></div>
        <div className="field"><label>Solution URL</label>
          <input type="text" value={solution} placeholder="https://…" onChange={(e) => setSolution(e.target.value)} onBlur={() => solution !== (row.solutionUrl ?? "") && run(() => onUpdate({ solutionUrl: solution }))} /></div>
        <div className="field"><label>Notes / mistakes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (row.notes ?? "") && run(() => onUpdate({ notes }))} /></div>

        <h2>Log an attempt</h2>
        <div className="card">
          <div className="seg" style={{ marginBottom: 10 }}>
            {RATINGS.map((r) => <button key={r} className={rating === r ? "on" : ""} onClick={() => setRating(r)}>{r}</button>)}
          </div>
          <div className="grid g2">
            <div className="field"><label>Date</label><input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />{date > today && <div className="hint" style={{ color: "var(--bad)" }}>Can&apos;t be in the future</div>}</div>
            <div className="field"><label>Time (min)</label><input type="number" min={0} max={1440} step={1} value={time} onChange={(e) => setTime(e.target.value)} />{timeInvalid && <div className="hint" style={{ color: "var(--bad)" }}>0–1440 minutes</div>}</div>
          </div>
          <label className="row small" style={{ marginBottom: 10 }}>
            <input type="checkbox" checked={solo} onChange={(e) => setSolo(e.target.checked)} /> Solved independently
          </label>
          <div className="field"><label>Mistake / takeaway</label><input type="text" maxLength={2000} value={takeaway} onChange={(e) => setTakeaway(e.target.value)} /></div>
          <button className="btn primary" disabled={busy || dateInvalid || timeInvalid} onClick={submit}>{busy ? "Saving…" : "Save attempt"}</button>
        </div>

        {reviews.length > 0 && (
          <>
            <h2>Attempts</h2>
            <div className="card">
              {[...reviews].reverse().map((r) => (
                <div className="queue-item" key={r.id}>
                  <div className="sp">
                    <b>{r.rating}</b> <span className="muted">· {fmtDate(r.reviewDate)}{r.timeMin ? ` · ${r.timeMin}m` : ""}{r.independent ? "" : " · with help"}</span>
                    {r.takeaway && <div className="muted small">{r.takeaway}</div>}
                  </div>
                  <button className="btn ghost" onClick={() => confirm("Delete this attempt?") && run(() => onDeleteReview(r.id))}>✕</button>
                </div>
              ))}
            </div>
          </>
        )}
      </aside>
    </>
  );
}
