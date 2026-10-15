"use client";
import type { Problem, Review } from "@/lib/types";
import { fmtDate } from "./format";

export default function History({
  reviews, problems, onDelete, onOpen,
}: { reviews: Review[]; problems: Problem[]; onDelete: (id: number) => Promise<void>; onOpen: (id: number) => void }) {
  const byId = new Map(problems.map((p) => [p.lcId, p]));
  const list = [...reviews].sort((a, b) => (a.reviewDate === b.reviewDate ? b.id - a.id : a.reviewDate < b.reviewDate ? 1 : -1));
  return (
    <div className="tablewrap">
      <table>
        <thead><tr><th>Date</th><th>Problem</th><th>Rating</th><th>Time</th><th>Solo</th><th>Takeaway</th><th /></tr></thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id} onClick={() => onOpen(r.lcId)}>
              <td>{fmtDate(r.reviewDate)}</td>
              <td>{byId.get(r.lcId)?.title ?? r.lcId}</td>
              <td>{r.rating}</td>
              <td className="muted">{r.timeMin ? `${r.timeMin}m` : "—"}</td>
              <td className="muted">{r.independent ? "Yes" : "No"}</td>
              <td className="muted">{r.takeaway ?? ""}</td>
              <td>
                <button className="btn ghost" onClick={(e) => { e.stopPropagation(); if (confirm("Delete this attempt?")) onDelete(r.id).catch(() => {}); }}>✕</button>
              </td>
            </tr>
          ))}
          {list.length === 0 && <tr><td colSpan={7} className="center">No attempts logged yet</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
