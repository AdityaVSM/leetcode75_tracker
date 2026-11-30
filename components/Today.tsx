"use client";
import { useMemo } from "react";
import { forecast, type Row, type Stats } from "@/lib/srs";
import type { Settings } from "@/lib/types";
import { fmtDate, pct, rel } from "./format";
import RetentionChart from "./RetentionChart";

export function badgeClass(p: string) {
  return p === "OVERDUE" ? "badge OVERDUE" : p === "DUE TODAY" ? "badge DUE" : p === "Upcoming" ? "badge Upcoming" : p === "On track" ? "badge ok" : "badge";
}

export default function Today({ rows, st, settings, today, onOpen }: { rows: Row[]; st: Stats; settings: Settings; today: string; onOpen: (id: number) => void }) {
  const fc = useMemo(() => forecast(rows, today, 30), [rows, today]);
  const fcPoints = fc.filter((p) => p.avgRetention !== null).map((p) => ({ date: p.date, value: p.avgRetention!, detail: `${p.dueBy} review${p.dueBy === 1 ? "" : "s"} due by then` }));
  const belowTarget = fc.find((p) => p.avgRetention !== null && p.avgRetention < settings.desiredRetention);
  const queue = rows
    .filter((r) => ["OVERDUE", "DUE TODAY", "Upcoming"].includes(r.priority))
    .sort((a, b) => (a.daysUntil ?? 0) - (b.daysUntil ?? 0));
  const next = rows.filter((r) => r.status === "Not Started").slice(0, 4);

  return (
    <>
      <div className="grid g4">
        <div className="card stat"><div className="v">{st.solved}<span className="muted" style={{ fontSize: 15 }}> / {st.total}</span></div><div className="l">Solved · {pct(st.completion)}</div></div>
        <div className={`card stat ${st.overdue ? "bad" : ""}`}><div className="v">{st.overdue}</div><div className="l">Overdue</div></div>
        <div className={`card stat ${st.dueToday ? "warn" : ""}`}><div className="v">{st.dueToday}</div><div className="l">Due today</div></div>
        <div className="card stat"><div className="v">{pct(st.avgRetention)}</div><div className="l">Avg. retention · {st.attempts} attempts</div></div>
      </div>

      <h2>Review queue</h2>
      <div className="card">
        {queue.length === 0 && <div className="muted">Nothing due. Solve something new below.</div>}
        {queue.map((r) => (
          <div className="queue-item" key={r.lcId}>
            <span className={`dot ${r.difficulty}`} />
            <div className="sp">
              <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
              <div className="muted small">{r.topic} · {fmtDate(r.nextReview)} ({rel(r.daysUntil)}) · retention {pct(r.retention)}</div>
            </div>
            <span className={badgeClass(r.priority)}>{r.priority}</span>
            <button className="btn" onClick={() => onOpen(r.lcId)}>Log review</button>
          </div>
        ))}
      </div>

      <div className="grid g2">
        <div>
          <h2>Progress</h2>
          <div className="card">
            {(["Easy", "Medium", "Hard"] as const).map((d) => {
              const { solved, total } = st.byDifficulty[d];
              return (
                <div key={d} style={{ marginBottom: 12 }}>
                  <div className="row small"><span><span className={`dot ${d}`} />{d}</span><span className="sp" /><span className="muted">{solved} / {total}</span></div>
                  <div className="bar" style={{ marginTop: 4 }}><i style={{ width: `${total ? (solved / total) * 100 : 0}%` }} /></div>
                </div>
              );
            })}
            <div className="muted small">{st.scheduled} scheduled · {st.inProgress} in progress · {st.mastered} mastered · {st.upcoming} upcoming ({settings.upcomingDays}d)</div>
          </div>
        </div>
        <div>
          <h2>Memory forecast</h2>
          <div className="card">
            {fcPoints.length ? (
              <>
                <RetentionChart
                  points={fcPoints}
                  target={settings.desiredRetention}
                  ariaLabel={`Average retention across ${st.scheduled} problems over the next 30 days if you stop reviewing: ${pct(fcPoints[0].value)} today, ${pct(fcPoints[fcPoints.length - 1].value)} in 30 days.`}
                />
                <div className="muted small">
                  Average predicted recall across your {st.scheduled} solved problems if you stop reviewing, from each problem&apos;s own attempts.{" "}
                  {belowTarget
                    ? belowTarget.day === 0
                      ? `Already below your ${pct(settings.desiredRetention)} target — clear the review queue to bring it back up.`
                      : `Drops below your ${pct(settings.desiredRetention)} target ${rel(belowTarget.day)} (${fmtDate(belowTarget.date)}).`
                    : `Stays above your ${pct(settings.desiredRetention)} target for the next 30 days.`}
                </div>
              </>
            ) : (
              <div className="muted">Log a solve to see how your memory of it fades over time.</div>
            )}
          </div>
        </div>
      </div>

      {next.length > 0 && (
        <>
          <h2>Up next</h2>
          <div className="card">
            {next.map((r) => (
              <div className="queue-item" key={r.lcId}>
                <span className={`dot ${r.difficulty}`} />
                <div className="sp">
                  <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
                  <div className="muted small">#{r.seq} · {r.topic}</div>
                </div>
                <button className="btn" onClick={() => onOpen(r.lcId)}>Log solve</button>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
