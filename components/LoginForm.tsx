"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { api } from "./format";

type Mode = "signin" | "signup";

export default function LoginForm({
  providers,
  initialError,
  callbackUrl,
}: {
  providers: { google: boolean; github: boolean };
  initialError: string | null;
  callbackUrl: string;
}) {
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "signup") await api("/api/register", "POST", { name, email, password });
      const res = await signIn("credentials", { email, password, redirect: false });
      if (!res || res.error) throw new Error(mode === "signup" ? "Account created, but sign-in failed. Try signing in." : "Wrong email or password.");
      window.location.href = callbackUrl;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const anyOAuth = providers.google || providers.github;

  return (
    <div className="auth">
      <div className="brand" style={{ textAlign: "center", marginBottom: 18 }}>
        LeetCode 75 <span>/ tracker</span>
      </div>
      <div className="card">
        <nav className="tabs" style={{ marginBottom: 16 }}>
          {(["signin", "signup"] as Mode[]).map((m) => (
            <button key={m} type="button" className={mode === m ? "on" : ""} style={{ flex: 1 }} onClick={() => { setMode(m); setError(null); }}>
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </nav>

        {error && <div className="err">{error}</div>}

        {anyOAuth && (
          <>
            <div className="grid" style={{ gap: 8 }}>
              {providers.google && (
                <button className="btn oauth" type="button" disabled={busy} onClick={() => { setBusy(true); signIn("google", { callbackUrl }); }}>
                  <GoogleIcon /> Continue with Google
                </button>
              )}
              {providers.github && (
                <button className="btn oauth" type="button" disabled={busy} onClick={() => { setBusy(true); signIn("github", { callbackUrl }); }}>
                  <GitHubIcon /> Continue with GitHub
                </button>
              )}
            </div>
            <div className="divider"><span>or</span></div>
          </>
        )}

        <form onSubmit={submit}>
          {mode === "signup" && (
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" type="text" autoComplete="name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              minLength={mode === "signup" ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {mode === "signup" && <div className="hint">At least 8 characters.</div>}
          </div>
          <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%", padding: "8px 0" }}>
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
