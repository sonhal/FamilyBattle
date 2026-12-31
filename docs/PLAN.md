# Family Connections League: Implementation Plan

Based on the concept doc "Family Connections League: Concept". The concept rules (weekly cycle,
gameplay, scoring, voting, data model) are not repeated here; this plan covers how to build them.

## Decisions

| Topic    | Decision                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------ |
| Stack    | SvelteKit (`@sveltejs/adapter-node`), TypeScript, Vite for dev, Vitest for tests                       |
| Deploy   | One Docker container on the VPS, behind the existing reverse proxy                                     |
| Database | SQLite (`better-sqlite3`) on a Docker volume, migrations embedded in `db.ts`                           |
| Auth     | Existing forward-auth proxy. The app reads identity from request headers                               |
| Admin    | Membership in an Authelia group (`ADMIN_GROUP`, default `familybattle-admin`)                          |
| Players  | Membership in an Authelia group (`PLAYER_GROUP`, default `familybattle`)                               |
| Proxy    | Caddy `forward_auth` → Authelia, site `battle.example.com`                                             |
| Client   | Mobile-first PWA                                                                                       |
| Language | Norwegian (Bokmål) for everything players see, puzzles included. English for code, config and docs     |
| Timezone | `Europe/Oslo` for all phase boundaries (Luxon); each player sees deadlines in their own local time     |
| Puzzles  | A CLI script generates all 13 weeks plus 2 reserves up front with the Claude API, run by the VPS agent |
| Launch   | Week 1 opens **Sun Oct 4, 00:00 Oslo**, so features ship in stages (see Milestones)                    |

Defaults for the concept doc's remaining open items. Scoring is derived on read, so any of these can
change later without a data migration:

- App name shown to players: **Ordkampen**.
- Each player's **2 worst weeks are dropped**: the season total is the best
  `13 − voided − 2` weeks. Until a player has more weeks than that, all weeks count, so the drop
  only changes totals from week 12 on.
- Season tiebreaker: most weekly wins, then best single week, **over counted weeks only**, then shared.
- No final-week multiplier.
- "N av M har spilt": N is the players who have started this week's puzzle, M is every player who
  has logged in (only league members get past the group check; the admin plays and counts).
  Counting only players with an attempt this season made week 1 always read "N av N".
- A voided week shortens the season. A reserve puzzle can be scheduled as a bonus week if the family wants one.
- No notifications. The admin posts in the family chat.
- No service worker for now.
- **Live results for finished players.** While a week is open, a player who has finished it sees
  a provisional ranking on `/uke/[n]` (place, points, groups, mistakes, time, colour grid) and a
  provisional column for the week in `/stilling`. Only finished attempts are ranked; players
  still mid-game are listed as "spiller nå" with no progress shown. The words and categories
  stay hidden until Thursday, and voting opens with the review phase as before. Anyone who
  hasn't finished gets a 404, so nobody sees a target before they play. Pages refresh on load
  only.
- An "Om spillet" page (`/om`, linked in the header) explains the game, the week and the season.
  Its dates and point values come from the season config and `scoring.ts`, so it can't drift.
  The final week's results are revealed Thu Dec 31: the game ends on New Year's Eve and the winner
  is announced at the family's New Year's dinner.

## December doors (Dec 19 – Dec 31)

Decided Dec 18: the season ends with a cosy cabin-themed "julekalender" instead of weeks 12 and 13.

| Topic     | Decision                                                                                                                                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rounds    | Weeks 1–11 stay. Then 13 daily doors ("luker"), Dec 19–31, stored as rounds 12–24 in `week`                                                                                                                                               |
| Unlocking | Door `d` opens at 00:00 Oslo on `DAILY_START + d − 1`                                                                                                                                                                                     |
| Catch-up  | Every unlocked door stays playable, also after the finale (see Catch-up below)                                                                                                                                                            |
| Reveal    | Answers, final rankings and voting for all doors at the finale; votes lock Jan 3 00:00                                                                                                                                                    |
| Live view | As for weeks: finishing a door shows its provisional ranking (finished attempts only)                                                                                                                                                     |
| Points    | A door is worth the same as a week (10, 7, 5, …); one season total, 2 worst dropped                                                                                                                                                       |
| Countdown | Front page: big number of challenges left until New Year (today's included), and a clock                                                                                                                                                  |
| Puzzles   | Pre-made, general topics; door 1 proved far too easy, so doors 2–13 were replaced (Dec 19) with hard ones: decoys in every group, words fitting several groups, wordplay in blue and purple. 12 + 4 spares in `scripts/daily-puzzles.txt` |
| Spoilers  | The file is base64: no accidental reading, not secret. `load:daily` never prints words                                                                                                                                                    |
| Theme     | Timber-cabin look: log header, lusekofte band, snowfall, candlelight; dark mode is the evening                                                                                                                                            |

- `buildSeason` drops weeks that would open on or after `DAILY_START`, so the deployed
  `SEASON_WEEKS=13` keeps working and yields 11 weeks.
- The open phase of a door runs until the finale, so the existing leak rules hold: standings and
  `/dag/[d]` show a door to a viewer only once they've finished it, and answers only after the
  finale. Doors before their day are locked (start is refused server-side too).
- `/uke/[n]` for a door round redirects to `/dag/[d]`. Play, results and voting for any round
  share `lib/server/rounds.ts`.

## Winner poster (`/vinner`)

- Open to every player from the finale, like the final standings; before that the page only says
  when the winner is announced, and no standings are sent to the browser (`finalBoard`, tested).
  Linked from the front page and `/stilling` once the result is final.
- One SVG component (`WinnerPoster.svelte`) in three formats: portrait 1080×1920 (Snapchat, chats),
  landscape 1920×1080 (screens) and a light A4 sheet that saves ink. Everything is shown at once,
  with animated fireworks on screen.
- The PNG is made in the browser from that SVG, so the server needs no image library or fonts.
  Text uses the device's own serif font and its width is estimated (`poster.ts`).
- Shared places share the podium step height and the headline.
- Not frozen: rounds caught up after the finale still count, so the poster can change later.
  A picture already shared or printed doesn't.

## Catch-up of revealed rounds

Decided Dec 19: no round closes for play. Any week or door that has opened can be played at any
time, also after its answers are revealed (weeks from Thursday, doors from the finale).

- **Late plays count.** A catch-up attempt is an ordinary attempt: it ranks in that round and
  counts in the season standings, so published rankings and standings can change, also after the
  winner is announced. The owner chose this knowing the answers are public by then (honour system).
- **No spoilers for the late player.** On a revealed round, a viewer who hasn't finished it gets
  the board (`rounds.revealedRound` → `catchup`), never the groups, ranking or voting;
  `finalResults` 404s for them as a second guard (`rounds.mayReveal`).
- **Answers only after playing.** There is no way to see a round's answers without playing it to
  the end (all four groups or four mistakes). That holds for voided rounds too, and there is no
  give-up button (a "Vis fasit" button was tried and removed the same day).
- Weeks with no puzzle are skipped: the front page's "Uker å ta igjen" (`rounds.catchUpWeeks`)
  lists only past weeks that had an active puzzle, and the "← Uke n" link on `/uke/[n]`
  (`rounds.previousWeek`) jumps back to the nearest earlier week that had one.
- Voting still locks at `closesAt`; a late player can vote only while the review phase lasts.
- The weekly puzzle that is open right now is still played on `/`; `/uke/[n]` takes `start`,
  `guess` for catch-up. The front page lists unfinished past weeks, and the door
  calendar keeps unfinished doors as "open"/"started" after the finale.

## Season calendar

Week `n` (1–13) opens on `2026-10-04 + 7·(n-1)` days at 00:00 Oslo time.

| Phase  | Start          | End (exclusive) |
| ------ | -------------- | --------------- |
| open   | Sun 00:00      | Thu 00:00       |
| review | Thu 00:00      | next Sun 00:00  |
| closed | next Sun 00:00 | —               |

- The phase is **computed** from `week` and the current time, never stored. `schedule.ts` exposes
  `phaseOf(week, now)` and `currentWeek(now)`.
- DST: Norway leaves summer time on Sun Oct 25 at 03:00. The 00:00 boundaries are unaffected,
  and Luxon handles the offset.
- (Superseded by the December doors above: the weeks stop after week 11.) Week 13 opens Dec 27 and its review ends Sun Jan 3. The concept doc says "final week closes Wed
  Dec 30", which is the end of the _open_ phase. Standings are final once week 13's review ends.
- Testing: a `NOW_OVERRIDE` env var (ignored when `NODE_ENV=production`) lets you check each phase locally.

## Architecture

```
Browser (PWA) ──► reverse proxy + forward-auth ──► sveltekit container :3000 ──► /data/league.db
                  sets Remote-User / Remote-Groups   (only reachable via proxy)
```

```
src/
  hooks.server.ts            identity from headers → upsert player → event.locals.player
  lib/server/config.ts       header names, groups, DB path, season, (dev) NOW_OVERRIDE
  lib/server/auth.ts         header → identity, fail closed (pure, unit-tested)
  lib/server/db.ts           better-sqlite3 connection, WAL mode, embedded migrations on boot
  lib/server/schedule.ts     week/phase math (pure, unit-tested)
  lib/server/game.ts         guess evaluation (pure, unit-tested)
  lib/server/scoring.ts      weekly ranking, points, season totals (pure, unit-tested)
  lib/server/shuffle.ts      seeded shuffle (mulberry32 over a hash of playerId:puzzleId)
  lib/server/puzzle-schema.ts  puzzle validation, shared by the generator and the DB layer
  lib/server/repo.ts         all SQL in one place
  lib/server/views.ts        the only place client page data for the board is built (tested for leaks)
  routes/
    +page.server.ts / +page.svelte        this week: board, or "played: 4 of 6" while open
    week/[n]/+page.server.ts / .svelte    review: answers, weekly ranking, your vote
    standings/+page.server.ts / .svelte   season table
    om/+page.server.ts / .svelte          "Om spillet": rules, weekly rhythm, season finale
    admin/+page.server.ts / .svelte       vote totals, void/unvoid
scripts/generate-puzzles.ts  puzzle generator (Claude API)
scripts/sql.ts, backup.ts    hand fixes and backups (the image has no sqlite3 CLI)
scripts/seed-sample.ts       fixed sample puzzle for local dev
Dockerfile                   stages: base → deps → tools (CLI) / build; prod-deps + build → app
docker-compose.yml           app service + `tools` profile sharing the data volume
static/manifest.webmanifest, icons
```

All game actions are **SvelteKit form actions** (`?/guess`, `?/vote`, `?/void`), not JSON endpoints.
The reasons:

- SvelteKit's built-in CSRF Origin check covers form actions.
- They work without JS and are progressively enhanced with `use:enhance`.
- All server code lives in `+page.server.ts` and `$lib/server/*`, which SvelteKit refuses to bundle for the client.

## Data model (SQLite)

```sql
CREATE TABLE players (
  id           INTEGER PRIMARY KEY,
  auth_user    TEXT NOT NULL UNIQUE,      -- value of the user header
  display_name TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE puzzles (
  id         INTEGER PRIMARY KEY,
  week       INTEGER UNIQUE,              -- 1..13; NULL = reserve
  groups     TEXT NOT NULL,               -- JSON: [{category, color, words[4]}] x4
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','voided')),
  void_note  TEXT,                        -- why it was voided, fed back into generation
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE attempts (
  id            INTEGER PRIMARY KEY,
  puzzle_id     INTEGER NOT NULL REFERENCES puzzles(id),
  player_id     INTEGER NOT NULL REFERENCES players(id),
  groups_solved INTEGER NOT NULL DEFAULT 0,
  mistakes      INTEGER NOT NULL DEFAULT 0,
  guesses       TEXT NOT NULL DEFAULT '[]', -- JSON: [{words[4], verdict, at}]
  started_at    TEXT NOT NULL,              -- server time
  finished_at   TEXT,                       -- set at 4 groups or 4 mistakes
  UNIQUE (puzzle_id, player_id)
);

CREATE TABLE puzzle_votes (
  puzzle_id  INTEGER NOT NULL REFERENCES puzzles(id),
  player_id  INTEGER NOT NULL REFERENCES players(id),
  is_bad     INTEGER NOT NULL CHECK (is_bad IN (0,1)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (puzzle_id, player_id)
);
```

`groups_solved` and `mistakes` are denormalized from `guesses` to keep queries simple. They are
written in the same transaction, and a `recount` admin script can rebuild them from `guesses` if a
hand edit gets them out of sync.

## Identity and auth (forward-auth headers)

`hooks.server.ts`:

1. Read the user, display-name and groups headers (Authelia). The names are configurable, with these defaults:
   `AUTH_USER_HEADER=Remote-User`, `AUTH_NAME_HEADER=Remote-Name`,
   `AUTH_GROUPS_HEADER=Remote-Groups` (comma-separated), `ADMIN_GROUP=league-admin`.
2. **Fail closed.** No user header means a 401 and nothing else runs. (Requests for static assets and the manifest are allowed.)
3. Upsert the player by `auth_user`, refreshing `display_name`. This happens on every request, which is cheap in SQLite.
4. `locals.player = {id, name, isAdmin}`. `isAdmin` comes from the groups header on each request and is never stored.
5. Optional `ALLOWED_USERS` / `PLAYER_GROUP` restricts which accounts can play, so other VPS users don't
   show up as league players.

**Security: header trust is the whole model.** Anyone who can reach the container directly can send
`Remote-User: sonhal` and become you. So:

- Publish the container port on host loopback only (`127.0.0.1:7080`), where the host's Caddy
  reaches it, as nyttig does on the same VPS.
- Check that the proxy **overwrites** client-supplied `Remote-*` headers. Authelia with Traefik or
  Caddy `forward_auth` copies the auth response headers over the request headers, which handles this.
  Confirm it with `curl -H 'Remote-User: someone-else'` through the proxy while logged in as yourself.
- Any local process can still reach the loopback port, so the proxy adds
  `X-Proxy-Secret: <random>` and the app rejects requests without it (`PROXY_SECRET`, required
  in production per `docs/DEPLOY.md`).

## Gameplay (server)

**Start attempt.** When `+page.server.ts` loads during the open phase, it inserts the attempt with
`INSERT ... ON CONFLICT DO NOTHING`, setting `started_at` to the server time. This means:

- Opening the board starts your clock.
- An attempt that is started but unfinished still counts as played. It ranks on its current groups and mistakes, with no time.

**Data sent to the client** (never the `groups` JSON):

- solved groups so far: `{category, color, words}`
- remaining words in seeded-shuffle order
- the verdict history: `mistakesLeft` and the previous guesses
- `closesAt` (ISO, so the client shows it in local time)

**`?/guess` action.** Everything below runs in one `db.transaction`. better-sqlite3 is synchronous, so
double-taps are serialized for free.

1. Phase must be `open`, the attempt must exist and be unfinished, and the guess must be exactly 4 distinct words, all among the remaining words.
2. Normalize the guess into a sorted lowercase key. If that key is already in `guesses`, return `already_guessed` with no cost.
3. Evaluate it with `game.evaluate(groups, words)`: `correct`, `one_away` (3 in one group), or `wrong`.
4. Append to `guesses` and update the counters. Set `finished_at` when solved reaches 4 or mistakes reaches 4.
5. Cap the attempt at 60 total submissions (repeats included), plus a simple in-memory limit of
   ~2 per second per player.

When an attempt ends with 4 mistakes, the player's own board shows the unsolved groups. (The answers
are now out _to them_, and they can't change their result.) Everyone else's results stay hidden until review.

## Scoring (pure functions, derived on read)

```ts
rankWeek(attempts) -> [{playerId, place, points}]
  sort key: groups_solved DESC, mistakes ASC, solveMs ASC (null = slowest)
  identical keys share a place; points = average of the POINTS[] slots they occupy
  POINTS = [10, 7, 5, 4, 3, 2, 1]   // 8th+ (not expected) gets 1
season(weeks) -> [{playerId, total, wins, bestWeek, perWeek[]}]
  includes only weeks where puzzle.status='active' AND phase != 'open'
```

**Leak to watch for:** standings exclude the week that is still open, except for a viewer who has
finished it (`results.seasonWeeksFor`). Then the open week counts only finished attempts, so
someone mid-game never shows a partial score, and a viewer who hasn't played sees nothing new.

Unit tests cover: the tie-averaging examples from the concept doc (two tied for 1st get 8.5 each, the
next player is 3rd), missed week = 0, voided weeks excluded, an unfinished attempt ranked below finished
ones with the same key, and the season tiebreak.

## Review, voting, voiding

- During the open phase, `/uke/[n]` serves the live view described in Decisions (finished
  viewers only, no groups, no voting). Everyone else gets a 404.
- `/week/[n]` (phase `review` or `closed`) shows all four groups and the weekly ranking with each
  player's guess grid (the coloured squares), to a viewer who has finished the week. Anyone else
  gets the board to catch it up (see Catch-up of revealed rounds).
- `?/vote` is allowed only when the player has an attempt and the phase is `review`. It upserts the vote.
  The page shows only _your_ vote, never tallies.
- `/admin` (`isAdmin` only, enforced in the `load` and in every action):
  - per week: `n of m voted bad`
  - void/unvoid toggle plus a `void_note`
  - **no puzzle contents for future weeks**, to make the honor system easier to keep

## Puzzle generation script

`pnpm generate --weeks 1-13 --reserves 2 [--replace 5]`

- Calls the Claude API (`@anthropic-ai/sdk`, model `claude-opus-5-5`) **one puzzle at a time**. Each
  call passes all previously generated words and categories, plus any `void_note`s, so the season
  doesn't repeat itself.
- Uses structured output (a JSON schema for `{groups:[{category, color, words[4]}]}`). The output is
  still treated as untrusted: strip code fences, then `JSON.parse`, then `puzzle-schema.validate()`
  (16 unique case-insensitive words, 4×4, colours yellow/green/blue/purple each used once, no overlap
  with earlier weeks).
- Retries up to 3 times per puzzle, feeding the validation error back to the model.
- Inserts in a transaction. `--dry-run` prints the puzzles without inserting them.
- `ANTHROPIC_API_KEY` exists only in the environment where the script runs. It never goes in the image or the repo.
- Honor-system note: whoever runs the script can see the answers in the terminal. Use `--quiet` to
  print only validation status. If someone else in the family is willing to run it, even better.

## Client / PWA

- Mobile-first 4×4 grid, with tap to select up to 4 and Submit / Shuffle / Deselect buttons. Shuffle is
  client-side and cosmetic (it reorders the remaining words locally).
- Colours: yellow, green, blue, purple, all with WCAG-contrast text.
- Your local deadline ("closes Wed 23:59 your time") via `Intl.DateTimeFormat`.
- `manifest.webmanifest`, icons, `theme-color`. The service worker caches only static assets.
  Game pages are always fetched from the network, so no stale boards and no cached answers.
- Svelte escapes text by default, and model-generated text is **never** rendered with `{@html}`.

## Deployment

See `docs/DEPLOY.md` for the step-by-step runbook.

CI (`.github/workflows/ci.yml`): lint, type check, unit tests and build, then both images, on
every PR and push to `main`. Releases follow nyttig: a green push to `main` whose Conventional
Commits ask for a release is tagged `vX.Y.Z` by CI, and the tag run publishes the images to GHCR
and creates a GitHub Release (`AGENTS.md` → Releases). The tag is baked into the image as
`APP_VERSION`; `/healthz` reports it and every page shows it, faintly, in the footer.

- Multi-stage `Dockerfile`. The `base` stage uses `node:22-bookworm` (it has the compilers
  better-sqlite3 needs) plus a global pnpm. `prod-deps` installs runtime dependencies only. `tools` adds the source for the CLI scripts. `app` is
  `node:22-bookworm-slim` with only `build/` and production `node_modules`, running as `node`.
- `docker-compose.yml`: a named volume at `/data`, the auth/group env vars from `.env`, the port
  on `127.0.0.1` only, and nyttig's hardening (read-only root, no capabilities,
  `no-new-privileges`, rotated logs). The image has a healthcheck on `/healthz`.
- Migrations run on boot.
- Backups: a nightly host cron job runs `docker compose run --rm tools backup` (better-sqlite3's online
  backup, safe while the app runs) and copies the file off the volume. This matters because the
  DB holds the whole season.
- Hand fixes: `docker compose run --rm tools sql "UPDATE ..."`.

## Implementation notes (SvelteKit 3)

- The config lives in `vite.config.ts` (`sveltekit({ adapter, paths })`); there is no `svelte.config.js`.
- `$lib` is replaced by Node subpath imports: `#lib/server/game.ts` (with the `.ts` extension).
- `$app/env` replaces `$app/environment`; the `Handle` type comes from `@sveltejs/kit/hooks`.
- adapter-node no longer reads an `ORIGIN` env var. Instead of baking the public origin into
  the build (`paths.origin`), the image sets `PROTOCOL_HEADER=x-forwarded-proto`: the origin
  is the `Host` header plus Caddy's `X-Forwarded-Proto`, which SvelteKit's CSRF check compares
  form posts against. No domain lives in the code or the images.
- Package manager: pnpm (pinned via `packageManager`). `pnpm-workspace.yaml` allows the build
  scripts of better-sqlite3 and esbuild, which pnpm blocks by default.

## Milestones (rush plan)

Status: **M0, M1 done; M2 (admin page) in review** (play flow, generator, Docker, runbook in `docs/DEPLOY.md`).
Note: week 1 opened Sun Oct 4 00:00 Oslo time, which was 22:00 UTC on Oct 3.

**M0, tonight (Sat Oct 3) → playable by Sun morning**

1. Scaffold SvelteKit + adapter-node + Vitest. Add migrations, `db.ts` and `hooks.server.ts` with headers.
2. Write `schedule.ts`, `game.ts`, `shuffle.ts` and `puzzle-schema.ts`, with unit tests.
3. Write the generator script. Generate weeks 1–13 plus 2 reserves into the prod DB (or locally, then copy the DB in).
4. Build the play page (board, guess action, finished state) and the "N of M have played" counter.
5. Dockerfile + compose, then deploy and run the header-spoof check through the proxy.
6. Smoke test with two accounts.

**M1, by Wed Oct 7 (review opens Thu 00:00)**

- `scoring.ts` with tests, plus the `/week/[n]` review page, `/standings` and voting.

**M2, by Sat Oct 10 (before week 2 opens)**

- `/admin` with vote totals and void toggle, the PWA manifest and icons, and backup cron.

**Later (optional)**

- Adversarial "does any word fit two groups?" check in the generator, Sunday reminder / "results are in"
  notifications, and a reserve week as a bonus.

## Risks

| Risk                            | Mitigation                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------------- |
| M0 slips past Sunday morning    | Players have until Wed 23:59. A Sunday-afternoon launch costs nothing in game terms                |
| Header spoofing                 | No published port, verified proxy header overwrite, optional proxy secret                          |
| Ambiguous puzzle                | Vote + void. The generator gets the `void_note`                                                    |
| Answers leak via client payload | Groups loaded only in `$lib/server`, and the page data shape is unit-tested to contain no `groups` |
| Standings leak mid-week         | Open week shown only to finished players, finished attempts only, no answers (tested)              |
| Data loss                       | Volume + nightly `.backup`                                                                         |
