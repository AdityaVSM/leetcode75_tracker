"use client";
import { useState } from "react";
import { DEFAULT_SETTINGS, intervalFor, sanitizeSettings } from "@/lib/srs";
import type { Settings } from "@/lib/types";

const FIELDS: { key: keyof Settings; label: string; hint: string; step: number; min: number; max: number }[] = [
  { key: "desiredRetention", label: "Desired retention", hint: "Target recall probability at the next review (0.5–0.99). Higher = more frequent reviews.", step: 0.01, min: 0.5, max: 0.99 },
  { key: "initialStability", label: "Initial stability (days)", hint: "Starting memory strength before any growth is applied.", step: 0.1, min: 0.1, max: 100 },
  { key: "goodMultiplier", label: "Good multiplier", hint: "Stability growth per review after a successful recall.", step: 0.05, min: 0.05, max: 10 },
  { key: "easyMultiplier", label: "Easy multiplier", hint: "Growth after effortless recall.", step: 0.05, min: 0.05, max: 10 },
  { key: "hardMultiplier", label: "Hard multiplier", hint: "Growth (or shrink, if < 1) after a struggle.", step: 0.05, min: 0.05, max: 10 },
  { key: "againMultiplier", label: "Again multiplier", hint: "Applied when you forgot — resets stability.", step: 0.05, min: 0.05, max: 10 },
  { key: "minInterval", label: "Minimum interval (days)", hint: "Smallest scheduled gap.", step: 1, min: 1, max: 365 },
  { key: "maxInterval", label: "Maximum interval (days)", hint: "Upper cap on scheduling.", step: 1, min: 1, max: 3650 },
  { key: "upcomingDays", label: "“Upcoming” window (days)", hint: "How far ahead a review is flagged Upcoming.", step: 1, min: 0, max: 30 },
  { key: "maxExponent", label: "Max growth steps", hint: "Caps how many reviews compound the multiplier (stability = initial × multiplier^min(reviews, cap)).", step: 1, min: 1, max: 20 },
];

export default function SettingsPanel({
  saved, value, dirty, onChange, onSave, onDiscard,
}: { saved: Settings; value: Settings; dirty: boolean; onChange: (s: Settings) => void; onSave: (s: Settings) => Promise<void>; onDiscard: () => void }) {
  const [busy, setBusy] = useState(false);
  const isDefault = JSON.stringify(value) === JSON.stringify(DEFAULT_SETTINGS);
  const set = (k: keyof Settings, v: string) => {
    const n = parseFloat(v);
    onChange({ ...value, [k]: Number.isFinite(n) ? n : 0 });
  };
  const v = sanitizeSettings(value);
  const mult = { Again: v.againMultiplier, Hard: v.hardMultiplier, Good: v.goodMultiplier, Easy: v.easyMultiplier };
  const interval = (rating: keyof typeof mult, n: number) =>
    intervalFor(Math.max(v.minInterval, v.initialStability * Math.pow(mult[rating], Math.min(n, v.maxExponent))), v);

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="muted small sp">Changes preview live across the app. Save to keep them for every device.</div>
        <button className="btn" disabled={isDefault} onClick={() => onChange({ ...DEFAULT_SETTINGS })}>Reset to defaults</button>
        {dirty && <button className="btn ghost" onClick={onDiscard}>Discard</button>}
        <button className="btn primary" disabled={!dirty || busy} onClick={async () => { setBusy(true); try { await onSave(value); } catch {} setBusy(false); }}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
      <div className="card settings-grid">
        {FIELDS.map((f) => (
          <div className="field" key={f.key}>
            <label>{f.label}{value[f.key] !== DEFAULT_SETTINGS[f.key] && <span style={{ color: "var(--accent)" }}> · default {DEFAULT_SETTINGS[f.key]}</span>}</label>
            <input type="number" step={f.step} min={f.min} max={f.max} value={value[f.key]} onChange={(e) => set(f.key, e.target.value)} />
            <div className="hint">{f.hint}</div>
          </div>
        ))}
      </div>

      <h2>Resulting intervals (days until next review)</h2>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Rating of latest attempt</th>{[1, 2, 3, 4, 5].map((n) => <th key={n}>After attempt {n}</th>)}</tr></thead>
          <tbody>
            {(["Again", "Hard", "Good", "Easy"] as const).map((r) => (
              <tr key={r} style={{ cursor: "default" }}>
                <td>{r}</td>
                {[1, 2, 3, 4, 5].map((n) => <td key={n}>{interval(r, n)}d</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="muted small" style={{ marginTop: 10 }}>
        Model: retention R(t) = exp(−t / S); interval = −S × ln(desired retention), clamped to your min/max. Stability S grows by the rating multiplier each attempt.
        {dirty ? " Showing unsaved values." : ""}
      </div>
    </>
  );
}
