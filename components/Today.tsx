"use client";
import { retentionAt, type Row, type Stats } from "@/lib/srs";
import type { Settings } from "@/lib/types";
import { fmtDate, pct, rel } from "./format";

export function badgeClass(p: string) {
  return p === "OVERDUE" ? "badge OVERDUE" : p === "DUE TODAY" ? "badge DUE" : p === "Upcoming" ? "badge Upcoming" : p === "On track" ? "badge ok" : "badge";
}

function Curve({ stability }: { stability: number }) {
  const days = [0, 1, 3, 7, 14, 30, 60, 90];
  const W = 420, H = 130, pad = 22;
  const x = (i: number) => pad + (i / (days.length - 1)) * (W - pad * 2);
  const y = (v: number) => H - pad - v * (H - pad * 2);
  const pts = days.map((d, i) => [x(i), y(retentionAt(d, stability))] as const);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Forgetting curve">
      {[0, 0.5, 1].map((v) => (
        <line key={v} x1={pad} x2={W - pad} y1={y(v)} y2={y(v)} stroke="var(--line)" />
      ))}
      <polyline fill="none" stroke="var(--accent)" strokeWidth="2" points={pts.map((p) => p.join(",")).join(" ")} />
      {pts.map(([px, py], i) => (
        <g key={i}>
          <circle cx={px} cy={py} r="3" fill="var(--accent)" />
          <text x={px} y={H - 6} textAnchor="middle" fontSize="10" fill="var(--muted)">{days[i]}d</text>
        </g>
      ))}
    </svg>
  );
}

export default function Today({ rows, st, settings, onOpen }: { rows: Row[]; st: Stats; settings: Settings; onOpen: (id: number) => void }) {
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
          <h2>Forgetting curve</h2>
          <div className="card">
            <Curve stability={settings.initialStability} />
            <div className="muted small">Retention vs. days since review at the initial stability ({settings.initialStability}d). Estimates are FSRS-inspired, not official FSRS.</div>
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
