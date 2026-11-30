"use client";
import { useMemo, useState } from "react";
import type { Row } from "@/lib/srs";
import { STATUSES } from "@/lib/types";
import { fmtDate, pct } from "./format";
import { badgeClass } from "./Today";

export default function Problems({ rows, onOpen }: { rows: Row[]; onOpen: (id: number) => void }) {
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState("");
  const [diff, setDiff] = useState("");
  const [status, setStatus] = useState("");
  const topics = useMemo(() => Array.from(new Set(rows.map((r) => r.topic))), [rows]);

  const shown = rows.filter(
    (r) =>
      (!topic || r.topic === topic) &&
      (!diff || r.difficulty === diff) &&
      (!status || r.status === status) &&
      (!q || `${r.title} ${r.lcId} ${r.notes ?? ""} ${r.pattern ?? ""}`.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <>
      <div className="filters">
        <input type="search" placeholder="Search title, ID, notes…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={topic} onChange={(e) => setTopic(e.target.value)}>
          <option value="">All topics</option>
          {topics.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select value={diff} onChange={(e) => setDiff(e.target.value)}>
          <option value="">All difficulties</option>
          {["Easy", "Medium", "Hard"].map((d) => <option key={d}>{d}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr><th>#</th><th>Problem</th><th>Topic</th><th>Status</th><th>Next review</th><th>Retention</th><th>Priority</th></tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.lcId} onClick={() => onOpen(r.lcId)}>
                <td className="muted">{r.seq}</td>
                <td><span className={`dot ${r.difficulty}`} />{r.title}</td>
                <td className="muted">{r.topic}</td>
                <td>{r.status === "Solved" || r.status === "Mastered" ? <span className="badge solved">✓ {r.status}</span> : r.status}</td>
                <td>{fmtDate(r.nextReview)}</td>
                <td>{pct(r.retention)}</td>
                <td><span className={badgeClass(r.priority)}>{r.priority}</span></td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={7} className="center">No matches</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="muted small" style={{ marginTop: 8 }}>{shown.length} of {rows.length} problems</div>
    </>
  );
}
