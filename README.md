# ⚽ Zumaka — FIFA World Cup 2026 Prediction Game (by Jasper)

A private prediction game for ~10 friends, running for the 2026 World Cup
(11 Jun – 19 Jul 2026). Predict scorelines + a goal scorer per match, plus four
tournament-wide picks. Results auto-sync from public data every 30 minutes and the
leaderboard recomputes automatically.

**100% free tier:** React SPA on **GitHub Pages**, **Supabase** (Postgres + RLS +
Edge Functions) for data/auth, **GitHub Actions** cron for the sync. No paid APIs,
no always-on server.

---

## How it works (the rules)

**Per match**
- Exact scoreline → **5 pts** (this *replaces* the outcome points, no stacking)
- Correct outcome (right winner/draw, wrong score) → **2 pts**
- Goal-scorer pick (max 1/match) appears among the match's scorers → **+1 pt**

**Tournament-wide** (lock at the first Round-of-32 kickoff, **28 Jun 2026**)
- Champion → **15** · Golden Boot → **10** · Golden Glove → **10**
- Dark Horse (picked team is **not** in the frozen FIFA Top-20 **and** reaches the
  Quarter-finals or beyond) → **10**

**Locking & fairness**
- Each match locks at kickoff (display in **IST**, UTC+5:30). Optional
  `LOCK_BUFFER_MINUTES` (default 0) locks N minutes early.
- You can only see *other* players' picks for a match **after it locks** — enforced
  in Row-Level Security, not just the UI.
- Matches that had already kicked off when the app first went live are **excluded**
  (greyed out, no entry, no points).
- A daily **8:30 PM IST** banner nudges you about still-open matches (nudge only).

**Login:** display name + 4-digit PIN. No email. The PIN is checked against a bcrypt
hash by an Edge Function that mints a signed Supabase JWT; all data access is then
gated by RLS on that token.

---

## Data source & known caveats

Fixtures, scores, named scorers and squads come from
[**openfootball/worldcup.json**](https://github.com/openfootball/worldcup.json)
(`2026/` — public domain, no API key). Verified live during build:
`worldcup.json` (104 matches incl. `score.ft/ht`, `goals1/goals2` with minutes,
kickoff as `"13:00 UTC-6"`), `worldcup.squads.json` (all 48 teams).

How the edge cases are handled:
- **No stable match ID in the source** → fixtures are keyed by their 1-based
  chronological index (`source_key = "2026-<n>"`), so re-syncs update in place.
- **Knockout slots are placeholders** ("Winner Group A") until determined → synced
  as-is and overwritten when the bracket resolves. The sync response `notes` reports
  how many are still placeholders.
- **Community-maintained data can be stale/placeholder** → the sync is idempotent and
  the admin can override any result (Admin → *Fix a match*), which re-scores instantly.
- **Missing squad for a team** → that match's scorer field falls back to free text;
  `seed-static.mjs` logs any team without a squad.
- If a team name in `squads`/`teams` ever differs from the name in fixtures, scorer
  matching/Dark Horse rely on the fixture name — correct it via the Admin screen.

---

## Setup (end to end)

### 0. Prerequisites
- Node 20.6+ (uses `node --env-file`). Repo built/tested on Node 24.
- A free [Supabase](https://supabase.com) account and the
  [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm i -g supabase`).
- A GitHub repo for this project.

### 1. Create the Supabase project
1. New project → note the **Project URL** and **anon** key
   (Settings → API), the **service_role** key, and the **JWT secret**
   (Settings → API → JWT Settings → *JWT Secret*).
2. Copy env: `cp .env.example .env` and fill every value. Generate the sync secret
   with e.g. `openssl rand -hex 32`.

### 2. Run the SQL migrations **in order**
In the Supabase dashboard → SQL Editor, paste & run each file, in this order:
1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_rls.sql`
3. `supabase/migrations/0003_functions_views.sql`
4. `supabase/migrations/0004_customization.sql` (admin-editable settings: welcome
   message, theme, point values; rewrites `recompute_scores()` to read point values)

(Or with the CLI: `supabase db push` after `supabase link`.)

### 3. Deploy the Edge Functions
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy login
supabase functions deploy sync-results
# Function secrets (server-side only):
supabase secrets set \
  SUPABASE_JWT_SECRET="...your JWT secret..." \
  SUPABASE_SERVICE_ROLE_KEY="...service role key..." \
  SYNC_SHARED_SECRET="...same value as in .env..."
```
> `SUPABASE_URL` is provided to functions automatically by the platform.
> The `login` function must be callable without a Supabase session — in the
> dashboard (Edge Functions → login → Details) set **Verify JWT = OFF** (same for
> `sync-results`, which does its own auth via the shared secret / admin token).

### 4. Seed data
```bash
npm install
# Teams + squads from openfootball (re-runnable; never touches Top-20 flags):
npm run seed:static
# Add players (name + 4-digit PIN). Make Jasper the admin:
npm run seed:players -- "Jasper" 1234 --admin
npm run seed:players -- "Alex" 4321
# ...or bulk from a gitignored file of [{name,pin,is_admin}]:
#   npm run seed:players -- --file players.local.json
```
Then run an initial sync (sets `first_seen_at`, imports fixtures/results):
trigger the `sync-cron` workflow manually (step 6) or, locally:
```bash
curl -X POST "$SUPABASE_URL/functions/v1/sync-results" -H "x-sync-secret: $SYNC_SHARED_SECRET"
```

### 5. GitHub Pages deploy
1. In `vite.config.ts`, the `base` defaults to `/fifa-wc-2026/`. Either rename your
   repo to `fifa-wc-2026` or set the repo **Variable** `VITE_BASE` to `"/<your-repo>/"`.
2. Repo → Settings → **Pages** → Source = **GitHub Actions**.
3. Repo → Settings → Secrets and variables → **Actions → Variables**, add:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BASE`.
4. Push to `main` → the **Deploy to GitHub Pages** workflow builds and publishes.
   Your shareable URL: `https://<user>.github.io/<repo>/`.

### 6. GitHub Actions cron (auto-sync)
Repo → Settings → Secrets and variables → **Actions → Secrets**, add:
`SUPABASE_URL`, `SYNC_SHARED_SECRET`. The **Sync results (cron)** workflow then runs
every 30 min (and on demand via *Run workflow*).

---

## Adding / managing the 10 players
- **Admin UI** (log in as Jasper → Admin → *Players*): add a player (name + PIN),
  toggle admin, or reset any PIN.
- **CLI**: `npm run seed:players -- "Name" 1234` / `npm run reset:pin -- "Name" 4321`.
- PINs are stored only as bcrypt hashes; resets are admin-only.

## Admin tasks (log in as Jasper → 🛠 Admin)
- **Sync** — force a re-sync now / re-score only.
- **Top-20** — set the frozen FIFA Top-20 once, early (drives Dark Horse).
- **Final results** — at tournament end, enter Champion + Golden Boot + Golden Glove
  in one place; saving recomputes all scores.
- **Fix a match** — override any auto-synced score/scorers; re-scores on save.
- **Players** — add/reset players.

---

## Local development
```bash
npm install
cp .env.example .env   # set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_BASE=/
npm run dev            # http://localhost:5173
```

## Verify
```bash
npm run typecheck      # tsc, no errors
npm run build          # production build
npm test               # scoring + timezone spec tests (node --test)
```
End-to-end smoke test: log in as a seeded player → submit a pick on an open match →
confirm a locked match rejects edits and hides others' picks until lock → run a sync →
watch the leaderboard update.

## Project structure
```
src/            React SPA (pages, components, hooks, lib)
supabase/migrations/   0001 schema · 0002 RLS · 0003 scoring+views
supabase/functions/    login · sync-results · _shared (cors/jwt/openfootball)
scripts/        seed-static · seed-players · reset-pin
.github/workflows/     deploy-pages · sync-cron
test/           scoring + timezone spec tests
```

## Security notes
- The **service-role key never reaches the browser** — only Edge Functions and the
  local seed scripts use it.
- RLS enforces: write only your own picks, and only while the match/tournament window
  is open; read others' picks only after lock. Score/result/fixture writes are
  service-role (sync) or admin-gated.
- The anon key is public by design (safe to ship in the SPA).
