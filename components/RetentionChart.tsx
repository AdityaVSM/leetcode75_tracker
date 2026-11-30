"use client";
import { useRef, useState } from "react";
import { fmtDate } from "./format";

export interface ChartPoint {
  date: string;
  value: number; // 0..1
  detail?: string; // extra tooltip line
}

interface Props {
  points: ChartPoint[];
  target: number; // desired retention, drawn as a dashed reference line
  markers?: { date: string; label: string }[]; // vertical guides, e.g. "today", "next review"
  ariaLabel: string;
}

const W = 440, H = 170, L = 34, R = 12, T = 12, B = 24;

/** Single-series retention line with a target reference line, crosshair tooltip and keyboard support. */
export default function RetentionChart({ points, target, markers = [], ariaLabel }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  if (points.length < 2) return null;

  const n = points.length - 1;
  const x = (i: number) => L + (i / n) * (W - L - R);
  const y = (v: number) => T + (1 - v) * (H - T - B);
  const idxOf = (date: string) => points.findIndex((p) => p.date === date);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  const tickEvery = Math.max(1, Math.round(n / 5));
  const last = points[n];

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = svgRef.current!.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setHover(Math.max(0, Math.min(n, Math.round(((px - L) / (W - L - R)) * n))));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") setHover((h) => Math.min(n, (h ?? -1) + 1));
    else if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? 1) - 1));
    else if (e.key === "Escape") setHover(null);
    else return;
    e.preventDefault();
  };

  // Label placement: keep marker labels off the curve and away from the target label.
  const placed = markers
    .map((m) => ({ ...m, i: idxOf(m.date) }))
    .filter((m) => m.i >= 0)
    .map((m) => {
      const mx = x(m.i);
      const curveHigh = points[m.i].value > 0.6; // curve near the top → put the label at the bottom
      return { ...m, mx, anchor: (mx > W - R - 70 ? "end" : "start") as "end" | "start", ly: curveHigh ? H - B - 5 : T + 9 };
    });
  // Target label goes at whichever end the curve is farther from the target line, on the side away from the curve.
  const useLeft = Math.abs(points[0].value - target) > Math.abs(last.value - target);
  const curveAtLabel = useLeft ? points[0].value : last.value;
  const blockers = useLeft ? [] : placed.filter((m) => m.mx > W - R - 80).map((m) => m.mx);
  const targetX = useLeft ? L + 4 : blockers.length ? Math.min(...blockers) - 6 : W - R;
  const targetY = curveAtLabel >= target ? y(target) + 12 : y(target) - 4;

  const hp = hover !== null ? points[hover] : null;
  const tipLeft = hover !== null ? (x(hover) / W) * 100 : 0;

  return (
    <div className="rchart">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={L - 6} y={y(v) + 3.5} textAnchor="end" fontSize="10" fill="var(--muted)">{v * 100}%</text>
          </g>
        ))}
        <line x1={L} x2={W - R} y1={y(target)} y2={y(target)} stroke="var(--muted)" strokeDasharray="4 4" />
        <text x={targetX} y={targetY} textAnchor={useLeft ? "start" : "end"} fontSize="10" fill="var(--muted)">target {Math.round(target * 100)}%</text>

        {placed.map((m) => (
          <g key={m.label}>
            <line x1={m.mx} x2={m.mx} y1={T} y2={H - B} stroke="var(--line)" strokeWidth="1.5" />
            <text x={m.mx + (m.anchor === "start" ? 4 : -4)} y={m.ly} textAnchor={m.anchor} fontSize="10" fill="var(--muted)">{m.label}</text>
          </g>
        ))}

        {points.map((p, i) =>
          i % tickEvery === 0 || i === n ? (
            <text key={p.date} x={x(i)} y={H - 7} textAnchor={i === 0 ? "start" : i === n ? "end" : "middle"} fontSize="10" fill="var(--muted)">
              {fmtDate(p.date)}
            </text>
          ) : null,
        )}

        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {/* direct label on the end value so the key number is readable without hovering */}
        <circle cx={x(n)} cy={y(last.value)} r="4" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
        <text x={x(n) - 6} y={y(last.value) + (last.value > 0.85 ? 16 : -8)} textAnchor="end" fontSize="11" fontWeight="600" fill="var(--text)">
          {Math.round(last.value * 100)}%
        </text>

        {hp && hover !== null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--muted)" strokeWidth="1" />
            <circle cx={x(hover)} cy={y(hp.value)} r="4.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hp && (
        <div className="rtip" style={{ left: `${tipLeft}%`, transform: `translateX(${tipLeft > 60 ? "-105%" : "5%"})` }}>
          <b>{Math.round(hp.value * 100)}%</b> <span className="muted">retention</span>
          <div className="muted">{fmtDate(hp.date)}</div>
          {hp.detail && <div className="muted">{hp.detail}</div>}
        </div>
      )}
    </div>
  );
}
