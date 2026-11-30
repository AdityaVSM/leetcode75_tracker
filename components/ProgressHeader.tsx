"use client";
import { useEffect, useState } from "react";
import type { Stats } from "@/lib/srs";

const CONFIRM_WORD = "RESTART";

export default function ProgressHeader({ st, onRestart }: { st: Stats; onRestart: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const pctDone = Math.round(st.completion * 100);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy]);

  const confirm = async () => {
    setBusy(true);
    try {
      await onRestart();
      setOpen(false);
    } catch {
      // App shows the error banner; keep the dialog open so the user can retry
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="progress-top card">
        <div className="row small" style={{ marginBottom: 6 }}>
          <b>{pctDone}% complete</b>
          <span className="muted">
            {st.solved} of {st.total} solved
            {st.inProgress ? ` · ${st.inProgress} in progress` : ""}
            {st.mastered ? ` · ${st.mastered} mastered` : ""}
          </span>
          <span className="sp" />
          <button className="btn ghost small danger" onClick={() => { setTyped(""); setOpen(true); }}>
            Restart
          </button>
        </div>
        <div className="bar big" role="progressbar" aria-valuemin={0} aria-valuemax={st.total} aria-valuenow={st.solved} aria-label="Problems solved">
          <i style={{ width: `${pctDone}%` }} />
        </div>
      </div>

      {open && (
        <>
          <div className="overlay" onClick={() => !busy && setOpen(false)} />
          <div className="modal card" role="dialog" aria-modal="true" aria-labelledby="restart-title">
            <div id="restart-title" style={{ fontWeight: 650, fontSize: 16, marginBottom: 6 }}>Restart from scratch?</div>
            <p className="muted" style={{ margin: "0 0 12px" }}>
              This permanently deletes your progress on all {st.total} problems — {st.solved} solved, {st.attempts} logged attempts, plus statuses,
              first-solved dates and notes. Your scheduling settings are kept. This can&apos;t be undone.
            </p>
            <div className="field">
              <label htmlFor="restart-confirm">Type {CONFIRM_WORD} to confirm</label>
              <input
                id="restart-confirm"
                type="text"
                autoFocus
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && typed === CONFIRM_WORD && !busy && confirm()}
              />
            </div>
            <div className="row">
              <span className="sp" />
              <button className="btn" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
              <button className="btn primary danger" disabled={busy || typed !== CONFIRM_WORD} onClick={confirm}>
                {busy ? "Clearing…" : "Delete all progress"}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
