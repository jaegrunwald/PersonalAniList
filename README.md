# MAL Stats

A personal / friends-only web app that pulls MyAnimeList lists and shows stats MAL doesn't:

- **Your takes vs. the community**: the shows you rate furthest above or below the MAL mean
- **Genre & studio breakdowns** weighted by your score (relative to your own average, adjusted for small samples)
- **Watch time + timeline**: total time and hours completed per month
- **Drop rate** by show length and by genre
- **Friend comparison**: shared shows, taste match (score correlation), "the show you loved that they hated", shared favorites

Stack: Next.js 16 (App Router, TypeScript) · SQLite via `better-sqlite3` + Drizzle ORM · Recharts · Tailwind.

## Getting started

```bash
npm install
cp .env.example .env.local     # then paste your MAL Client ID into it
npm run dev                    # http://localhost:3000
```

**Get a Client ID:** go to <https://myanimelist.net/apiconfig>, create an ID (App Type: *web*), and copy the Client ID.
OAuth isn't used: the app only reads **public** lists, so everyone's list has to be public.

**Try it without MAL:** `npm run seed:demo` adds three fake users (`demo_alice`, `demo_bob`, `demo_cara`).
Delete `data/mal.db` to start fresh.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build && npm start` | Production build / server |
| `npm test` | Unit tests for the stats math (`src/lib/stats.test.ts`) |
| `npm run seed:demo` | Fill the DB with fake users |
| `npm run db:generate` | Create a migration after you change `src/db/schema.ts` |

Migrations in `drizzle/` are applied automatically when the app first opens the database.

## How it fits together

```
src/
  db/schema.ts        tables: users, anime (shared metadata), list_entries
  db/index.ts         opens SQLite lazily, runs migrations
  lib/mal.ts          MAL API client (paginates /users/{name}/animelist)
  lib/sync.ts         downloads a list and replaces that user's cached rows
  lib/data.ts         DB reads for pages
  lib/stats.ts        all five stats as pure functions (no DB, easy to test)
  app/actions.ts      server actions: add user, refresh (10-minute cooldown), list edits
  instrumentation.ts  background refresh every REFRESH_INTERVAL_HOURS
```

### Pages

| Route | Sign-in | What it shows |
|---|---|---|
| `/` | no | Add a username, list of friends |
| `/u/[username]` | no | Read-only stats: Overview, plus tabs `/takes`, `/genres`, `/studios`, `/timeline`, `/drops`. On your own profile there's an "Edit list →" link to `/list`. |
| `/u/[username]/genres`, `/studios` | no | Click a bar (or tab to its label and press Enter) to list the shows behind it, scored and not scored. The selection is in the URL (`?genre=Drama`, `?studio=A-1+Pictures`) so it can be shared. Studios shows the top 10 and bottom 5 with a "Show all" toggle. |
| `/compare/[a]/[b]` | no | Two people side by side |
| `/list` | yes | **My List**: edit your MAL list (search/add, status tabs with counts, sort, per-show status/score/episodes, Save/Remove) and Refresh from MAL. `?status=watching` and `?sort=score\|updated` filter and sort. Signed-out visitors go to MAL sign-in and come back here. |
| `/recommendations` | yes | Ranked shows you haven't added, plus your Plan to Watch ranked by taste |

After signing in, the header shows **My List · Recommendations · Signed in as you · Sign out**, with the current page highlighted.

Each page loads a user's whole list from SQLite and computes stats in memory. At friends-group
scale (thousands of rows) that's instant, and it keeps the logic in plain, testable TypeScript.

Note: this Next.js version has **Cache Components** on, so any DB read calls `connection()` first
and pages wrap data in `<Suspense>`. Follow the same pattern when you add pages.

## Settings (`.env.local`)

| Variable | Default | Purpose |
|---|---|---|
| `MAL_CLIENT_ID` | (required) | Sent as `X-MAL-CLIENT-ID` |
| `ALLOWED_USERS` | empty = anyone | Comma-separated usernames allowed to be added. **Set this before hosting publicly.** |
| `DATABASE_PATH` | `./data/mal.db` | Where the SQLite file lives |
| `REFRESH_INTERVAL_HOURS` | `6` | Background refresh interval; `0` disables it |

## Deploying

SQLite needs a **persistent disk**, so use a host that runs a long-lived server with a volume
(Fly.io, Railway, a VPS), not serverless platforms like Vercel or Netlify.

A `Dockerfile` is included (standalone Next.js output). The database goes in `/data`, so mount your
volume there. Example on Fly.io:

```bash
fly launch --no-deploy                  # accept the Dockerfile, choose a region
fly volumes create mal_data --size 1
# add to fly.toml:
#   [mounts]
#     source = "mal_data"
#     destination = "/data"
fly secrets set MAL_CLIENT_ID=... ALLOWED_USERS=you,friend1,friend2
fly deploy
```

Run a single instance: SQLite is one file on one machine. For backups, look at
[Litestream](https://litestream.io).

## Ideas for next steps

- Recommendations: combine MAL's per-anime `recommendations` field across your top-rated shows,
  or suggest what a high-match friend scored 8+ that you haven't seen
- A site-wide password (`proxy.ts`) in addition to the username allowlist
- Manga lists (`/users/{name}/mangalist` works the same way)

Public users can still be viewed without signing in. Signing in with MAL enables edits to your own list. Changes are sent to MAL and the local SQLite cache is updated only after MAL confirms the change.

## Recommendations

Signed-in users can open **Recommendations** from the header. The page ranks shows absent from their MAL list using genre/studio preferences and MAL ranking/recommendation data.

Candidates are stored in the existing `anime` table and refreshed at most once per day. The refresh combines MAL ranking lists, recommendations for the user's highest-scored shows, and metadata already cached from friend lists.

The page requires at least 10 scored shows and includes TV/Movie and maximum-episode filters. Adding a result to Plan to Watch uses the authenticated MAL write action.

### OAuth setup

1. At <https://myanimelist.net/apiconfig>, register a **Web** application.
2. Set the redirect URI to `http://localhost:3000/api/auth/callback` for local development.
3. Copy the Client ID and Client Secret into `.env.local`.
4. For production, register the exact HTTPS callback URL in MAL and set `MAL_REDIRECT_URI` to that full URL.

```bash
MAL_CLIENT_ID=your_client_id
MAL_CLIENT_SECRET=your_client_secret
MAL_REDIRECT_URI=http://localhost:3000/api/auth/callback
SESSION_SECRET=generate-a-long-random-secret
```

Generate `SESSION_SECRET` with:

```bash
openssl rand -base64 48
```
