# LeetCode 75 Tracker

Minimal spaced-repetition tracker for the LeetCode 75 plan. Next.js 14 (App Router) + React + TypeScript + PostgreSQL. Built from your spreadsheet: same 75 problems, same review log, same scheduling formulas.

## Deploy to Vercel
1. Create a Postgres DB (Vercel Storage → Neon, or Supabase, or any Postgres).
2. Push this folder to a Git repo and import it in Vercel.
3. Add env vars: `DATABASE_URL` (connection string) and `NEXTAUTH_SECRET` (`openssl rand -base64 32`). Optional: `AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET` and `AUTH_GITHUB_ID`/`AUTH_GITHUB_SECRET` to enable those sign-in buttons (see `.env.example` for callback URLs).
4. Deploy. On the first request the app creates its tables and imports your 75 problems and 9 logged attempts automatically.

## Run locally
```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL
npm run dev
```

## Accounts
- Sign in with Google, GitHub, or create an account with name + email + password (hashed with scrypt). Sessions are signed JWT cookies (NextAuth).
- Every user has their own progress: status / solved tag, first-solved date, notes, attempts and settings are stored per user (`user_problems`, `reviews.user_id`, `user_settings`). The 75-problem catalog is shared.
- Upgrading an existing single-user install: the **first account created** inherits the existing progress, attempts and settings.
- Signing in with Google/GitHub using an email that already has an account links to it. If that account was made with a password and never verified, the password is removed (the provider proved ownership of the email; the password may have been set by someone else).

## How it works
- DB stores only raw data (problems, attempts, settings). All schedule numbers are computed on the fly, so changing a setting re-schedules everything instantly.
- Formulas are a 1:1 port of the sheet (`lib/srs.ts`):
  - stability S = max(minInterval, initial × multiplier(latest rating) ^ min(attempts, maxExponent))
  - next review = last review + clamp(ceil(−S × ln(desired retention)), min, max)
  - retention = exp(−days since last review / S)
  - priority = Not started / OVERDUE / DUE TODAY / Upcoming (≤ N days) / On track
- Settings tab: every parameter is editable with live preview, a "Reset to defaults" button, and a table showing the resulting intervals. Defaults match your sheet (0.9 / 2.5 / 0.7 / 1.8 / 2.6 / 0.3 / 1 / 365), plus two extras: the "Upcoming" window (3) and the max growth steps (8), which were hard-coded in the sheet.
- Logging an attempt on a Not Started / In Progress problem marks it Solved and sets First Solved.

## Files
- `lib/srs.ts` scheduling engine · `lib/db.ts` Postgres + auto-setup/seed · `schema.sql` DDL (reference)
- `app/api/*` REST routes · `components/*` UI · `data/seed.json` your imported sheet data
