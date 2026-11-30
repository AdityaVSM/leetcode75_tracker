"use client";
import { signOut } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { computeAll, DEFAULT_SETTINGS, sanitizeSettings, stats, todayIso } from "@/lib/srs";
import type { AppData, Problem, Review, Settings } from "@/lib/types";
import { api } from "./format";
import Today from "./Today";
import Problems from "./Problems";
import History from "./History";
import SettingsPanel from "./SettingsPanel";
import ProblemDrawer from "./ProblemDrawer";
import ProgressHeader from "./ProgressHeader";

type Tab = "today" | "problems" | "history" | "settings";
const TABS: [Tab, string][] = [["today", "Today"], ["problems", "Problems"], ["history", "History"], ["settings", "Settings"]];

export interface SessionUser {
  name: string | null;
  email: string | null;
  image: string | null;
}

export default function App({ user }: { user: SessionUser }) {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("today");
  const [openId, setOpenId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Settings | null>(null); // unsaved settings → live preview
  const [today, setToday] = useState(todayIso());

  const load = useCallback(async () => {
    try {
      setData(await api<AppData>("/api/data", "GET"));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const onFocus = () => setToday(todayIso()); // roll over at midnight
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  const formValue = draft ?? data?.settings ?? DEFAULT_SETTINGS; // raw, as typed
  const settings = useMemo(() => sanitizeSettings(formValue), [formValue]); // clamped, used for all calculations
  const rows = useMemo(() => (data ? computeAll(data.problems, data.reviews, settings, today) : []), [data, settings, today]);
  const st = useMemo(() => stats(rows, data?.reviews ?? []), [rows, data]);

  const guard = async (fn: () => Promise<void>) => {
    try {
      await fn();
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  };

  const updateProblem = (lcId: number, patch: Record<string, unknown>) =>
    guard(async () => {
      const p = await api<Problem>(`/api/problems/${lcId}`, "PATCH", patch);
      setData((d) => d && { ...d, problems: d.problems.map((x) => (x.lcId === lcId ? p : x)) });
    });

  const addReview = (r: Omit<Review, "id">) =>
    guard(async () => {
      await api<Review>("/api/reviews", "POST", r);
      await load(); // server may also have flipped status / first-solved
    });

  const deleteReview = (id: number) =>
    guard(async () => {
      await api(`/api/reviews/${id}`, "DELETE");
      setData((d) => d && { ...d, reviews: d.reviews.filter((r) => r.id !== id) });
    });

  const saveSettings = (s: Settings) =>
    guard(async () => {
      const saved = await api<Settings>("/api/settings", "PUT", s);
      setData((d) => d && { ...d, settings: saved });
      setDraft(null);
    });

  const restart = () =>
    guard(async () => {
      await api("/api/progress", "DELETE");
      setOpenId(null);
      await load();
    });

  const open = rows.find((r) => r.lcId === openId) ?? null;

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          LeetCode 75 <span>/ tracker</span>
        </div>
        <nav className="tabs">
          {TABS.map(([k, label]) => (
            <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="user">
          {user.image && <img src={user.image} alt="" referrerPolicy="no-referrer" />}
          <span className="muted" title={user.email ?? undefined}>{user.name || user.email}</span>
          <button className="btn ghost small" onClick={() => signOut({ callbackUrl: "/login" })}>Sign out</button>
        </div>
      </header>

      {data && <ProgressHeader st={st} onRestart={restart} />}
      {error && <div className="err">{error}</div>}
      {!data && !error && <div className="center">Loading…</div>}

      {data && (
        <>
          {tab === "today" && <Today rows={rows} st={st} settings={settings} today={today} onOpen={setOpenId} />}
          {tab === "problems" && <Problems rows={rows} onOpen={setOpenId} />}
          {tab === "history" && <History reviews={data.reviews} problems={data.problems} onDelete={deleteReview} onOpen={setOpenId} />}
          {tab === "settings" && (
            <SettingsPanel
              saved={data.settings}
              value={formValue}
              dirty={draft !== null}
              onChange={setDraft}
              onSave={saveSettings}
              onDiscard={() => setDraft(null)}
            />
          )}
        </>
      )}

      {open && data && (
        <ProblemDrawer
          key={open.lcId}
          row={open}
          reviews={data.reviews.filter((r) => r.lcId === open.lcId)}
          today={today}
          target={settings.desiredRetention}
          onClose={() => setOpenId(null)}
          onUpdate={(patch) => updateProblem(open.lcId, patch)}
          onAddReview={addReview}
          onDeleteReview={deleteReview}
        />
      )}
    </div>
  );
}
