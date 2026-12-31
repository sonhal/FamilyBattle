# Family Battle

A Connections-style puzzle league for the family. The autumn season was one puzzle per week
(played Sunday to Wednesday); from Dec 19 to New Year's Eve it is a cosy cabin-themed "julekalender"
with one door (puzzle) a day and a countdown of challenges left until New Year. Answers and the
season winner are revealed at the finale on Dec 31 at 17:00. A door earns the same points as a week and
adds to the season total. From then on `/vinner` has a New Year's poster of the podium and final
standings to share as a picture, print or show on a screen. Built with SvelteKit 3, SQLite and the Claude API (for puzzle
generation). Once you've finished the week's puzzle you see the results so far; answers and final
results come on Thursday. Any week or door that has opened stays playable for good: a missed one
can be caught up at any time and counts in the standings, and its answers stay hidden from that
player until they have played it.

Players see Norwegian (Bokmål), puzzles included. Code, config and documentation are in English.

- `docs/PLAN.md`: design and implementation plan
- `docs/DEPLOY.md`: deployment runbook (Docker, Caddy, Authelia)
- `docs/VPS-AGENT.md`: instructions for the Claude agent that operates the VPS
- `AGENTS.md`: conventions for coding agents (commits, releases, sandbox quirks)

## Local development

```sh
pnpm install
pnpm seed:sample 1                     # sample puzzle as week 1 in ./data/league.db
DEV_USERS="sonhal:admin,anna,bob" NOW_OVERRIDE="2026-10-04T10:00:00Z" pnpm dev
```

There is no Authelia in dev. `DEV_USERS` fakes the identity headers, and `?as=anna` switches
user. `NOW_OVERRIDE` pins the clock so you can test each phase. Both are ignored in production.

```sh
pnpm test         # unit tests (schedule, game rules, auth, page-data leaks)
pnpm check        # svelte-check / TypeScript
pnpm lint         # prettier
```

## Puzzle generation

```sh
ANTHROPIC_API_KEY=... pnpm generate --weeks 1-13 --reserves 2 --quiet
```

See `scripts/generate-puzzles.ts` for options (`--replace`, `--dry-run`, `--language`). `--weeks`
takes round numbers, so with the December doors on, rounds 12–24 are the doors.

The December doors are pre-made and shipped in `scripts/daily-puzzles.txt` (base64-encoded JSON,
to avoid accidental spoilers rather than to hide anything). Load them with
`pnpm load:daily [--dry-run]`; see `docs/DEPLOY.md`. To preview the doors locally without seeing
the real puzzles, seed sample puzzles into rounds 12–24 (`pnpm seed:sample 12`, …) and set
`NOW_OVERRIDE` to a December date.

## CI

`.github/workflows/ci.yml` runs on every pull request and push to `main`:

1. **verify**: `pnpm lint`, `pnpm check`, `pnpm test`, `pnpm build`
2. **images**: builds the `app` and `tools` images (nothing is published)
3. **tag** (push to `main`): if the Conventional Commits since the last release call for one
   (`scripts/next-version.sh`), tags `vX.Y.Z` and runs the pipeline on the tag
4. **publish-images** and **release** (tags): push `ghcr.io/sonhal/familybattle` and
   `familybattle-tools` as `X.Y.Z`, `X.Y` and `latest` with provenance, then a GitHub Release

PR titles must be Conventional Commits (`feat: ...`, `fix: ...`); see `AGENTS.md`. Actions are
pinned to commit SHAs, and Dependabot keeps actions, npm packages and base images up to date.
