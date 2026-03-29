# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Artifacts

### `artifacts/boxscore-dash` — BoxScore Dash (React + Vite)

Mobile-first MLB baseball dashboard optimized for iPhone Chrome. Dark theme, no backend, no database — pure frontend with mock data.

**Screens:**
- **Today** (`src/pages/TodayScreen.tsx`) — Games sorted live → scheduled → final. Highlights favorites.
- **Favorites** (`src/pages/FavoritesScreen.tsx`) — Pick 1–3 favorite teams, stored in localStorage.
- **Standings** (`src/pages/StandingsScreen.tsx`) — All 6 divisions with W/L/GB from mock data.

**Key components:**
- `src/components/GameCard.tsx` — Reusable game card; supports `isCloseLate` orange badge for tense late-inning games
- `src/components/BottomNav.tsx` — Sticky bottom navigation with SVG icons
- `src/components/TeamPicker.tsx` — Team selection list for favorites
- `src/components/SignalsPanel.tsx` — 4-subsection signals panel (Hottest, Cooling Off, Run Diff Trend, Watchlist)
- `src/components/PlayerSpotlight.tsx` — Real player spotlight card (hitter + pitcher) with badge, stat line, reason

**Game Interpretation Engine** (utility layer, not yet wired to UI):
- `src/utils/gameInterpretation/types.ts` — all typed input/output interfaces for the engine
- `src/utils/gameInterpretation/impactPlayers.ts` — Part 1: scores all hitters/pitchers using spec formulas, selects top performers + tough nights
- `src/utils/gameInterpretation/gameFeel.ts` — Part 2: rule-based tensionScore (0–100) from linescore + play-by-play, generates label + flags + summary
- `src/utils/gameInterpretation/teamPressure.ts` — Part 3: per-team LOB/RISP/runs analysis with noteLabel (Missed Chances, Timely Hitting, etc.)
- `src/utils/gameInterpretation/turningPoint.ts` — Part 4: play-by-play turning point detection (go-ahead RBI, multi-run HR, key jam escape, insurance runs)
- `src/utils/gameInterpretation/whyItMattered.ts` — Part 5: contextual significance tags (Division Battle, Streak Snapped, Ace Duel, etc.) using divisionId + recent form
- `src/utils/gameInterpretation/surprisingStat.ts` — Part 6: ranked rules for most surprising game stat (outhit but won, 0-for RISP, never trailed, etc.)
- `src/utils/gameInterpretation/index.ts` — `interpretGame(input)` aggregator; pure synchronous function, all inputs pre-fetched

**Play-by-Play API Note:**
- `play.about` does NOT include `outs` — outs live at `play.count.outs` (post-play count, 0–3).
- Pre-play base state is derived from the PREVIOUS play's `matchup.postOnFirst/Second/Third` (stationary runners don't appear in `runners[]`).
- `buildPrePlayStates(plays)` in `helpers.ts` handles this correctly for all deep-dive modules.

**Game Detail:**
- `src/api/gameDetail.ts` — `fetchBoxscore(gamePk)`: parallel fetches boxscore + linescore. `fetchMultipleBoxscores()` for spotlight. `fetchPlayByPlay()` captures `count.outs` and `matchup.postOn*` fields.
- `src/hooks/useBoxscore.ts` — React Query, 30s stale, 60s refetch (live-aware)
- `src/hooks/useSpotlight.ts` — Computes spotlight from today's/yesterday's completed games
- `src/pages/GameDetailScreen.tsx` — Line score table, pitching card, hitting card; pushed as state-based overlay from App.tsx
- `src/utils/spotlight.ts` — `scoreHitter()`, `scorePitcher()`, `selectSpotlightPlayers()`, `hitterStatLine()`, `pitcherStatLine()`

**Data (real MLB API):**
- `src/api/mlb.ts` — Fetches live data from `statsapi.mlb.com` (free, no key required)
  - `fetchTodayGames()` / `fetchYesterdayGames()` — schedule with linescore + inningNum
  - `fetchStandings()` — full division standings
  - `fetchTeamSignalData()` — standings transformed into per-team signal data (last10, streak, run diff)
- `src/api/teamMap.ts` — Static team ID→abbreviation/name/division map (30 teams)
- `src/hooks/useGames.ts` — React Query, refetches every 60s
- `src/hooks/useYesterdayGames.ts` — cached for session, no refetch
- `src/hooks/useTeamSignals.ts` — React Query, 5-min stale, 10-min refetch
- `src/hooks/useStandings.ts` — React Query, 5-min stale time
- `src/hooks/useFavorites.ts` — localStorage-backed favorites state (max 3 teams)
- `src/data/mockData.ts` — Re-exports MLB_TEAMS from teamMap (used by TeamPicker)
- `src/types.ts` — Shared types: Game, Division, StandingsEntry, TeamSignalData, WatchlistAlert

**Utilities:**
- `src/utils/sorting.ts` — `smartSortGames()`, `isCloseLateGame()` for smart sort logic
- `src/utils/ratings.ts` — `computeRating()`, `getRatingLabel()`, `classifyHotSignal()`, `classifyColdSignal()`, `getWatchlistAlert()`

**Note on run differential:** Real last-10 run diff, wins, losses, runs scored, and runs allowed are computed from actual game logs via `fetchAllTeamRecentForm()` — a bulk schedule fetch over 45 days grouped per team. The standings-based approximation is only used as a fallback if that fetch fails.

**Preview Model** (`src/lib/preview/`) — data/model layer for upcoming game previews:
- `types.ts` — all types: `TrueTeamStrength`, `PreviewPitcher`, `PreviewGameContext`, `TeamSeasonRecord`, `StrengthDataQuality`, `StarterPreviewScore`, `StarterAdvantage`, `StarterSeasonStats`, `StarterGameLog`, `BullpenPreviewScore`, `BullpenDifferential`, `TeamRecentGameResult`, `BullpenSeasonStats`
- `weights.ts` — all formula weights in one place: `PREVIEW_WEIGHTS`, `LEAGUE_AVG`, `RATING_CLAMP`, `STARTER_WEIGHTS`, `BULLPEN_WEIGHTS`
- `trueTeamStrength.ts` — pure `buildTrueTeamStrength()` function (no network calls)
- `starters.ts` — `fetchStarterSeasonStats()`, `fetchStarterRecentStarts()`, `scoreStarter()` (pure), `fetchAndScoreStarter()` (async), `computeStarterAdvantage()` (pure)
- `bullpen.ts` — `fetchTeamBullpenStats()`, `fetchTeamRecentGames()`, `scoreBullpen()` (pure), `fetchAndScoreBullpen()` (async), `computeBullpenDifferential()` (pure)
- `fetch.ts` — `fetchScheduledGamesRaw()`, `fetchSeasonRecords()`, `fetchRecentFormSafe()` + pitcher parsing helpers
- `previewContext.ts` — `fetchPreviewContexts()` orchestrates ALL data sources in parallel (2-layer: shared first, per-game second)
- `debug.ts` — DEV-only: `debugPreviewContext()`, `debugStrength()`, `debugStarterAdvantage()`, `debugBullpenDifferential()`, `debugAllStrengths()`, `debugDataQuality()`
- `index.ts` — public re-exports

TrueTeamStrength formula:
  `rating = 50 + seasonRunDiffPerGame × 3.5 + last10RunDiffPerGame × 4.0 + offenseIndex × 2.0 + pitchingIndex × 2.0 + homeFieldAdjustment`
  clamped to [10, 90]

StarterPreviewScore formula:
  `score = 50 + eraComponent + whipComponent + kbbComponent + recentFormComponent + durabilityComponent`
  eraComponent = clamp((4.40 − ERA) × 5, −10, +10)
  whipComponent = clamp((1.30 − WHIP) × 25, −7, +7)
  kbbComponent = clamp((K-BB% − 0.15) × 100, −8, +8)  [proxy: (K-BB)/(K+BB+H)]
  recentFormComponent = clamp((4.40 − L3ERA) × 3, −15, +15)
  durabilityComponent = clamp((avgIP/start − 5.5) × 4, −5, +10)
  StarterAdvantage labels: "Clear Edge" (gap ≥ 10), "Slight Edge" (≥ 5), "Even" (< 5), "Unknown"

BullpenPreviewScore formula:
  `score = 50 + seasonSkillComponent + recentSkillComponent + freshnessComponent`
  seasonSkill = clamp((4.20 − teamERA) × 6, −20, +20)  [team aggregate — includes starters]
  recentSkill  = clamp((4.4 − L10allowedPerG) × 6, −15, +15)
  freshness    = backToBack(−5) + closeGames(−3 each, max −9) + extraInnings(−5) + restDay(+5)
  BullpenDifferential labels: "Fresh Edge", "Skill Edge", "Usage Concern", "Even"

Data sources per field:
- `seasonRunDiffPerGame` → MLB standings API (direct)
- `last10RunDiffPerGame` → schedule game logs, real computed
- `offenseIndex / pitchingIndex` → L10 runs scored/allowed vs. league avg (proxy)
- `starterSeasonStats` → `/people/{id}?hydrate=stats(...)` per pitcher (direct; null early season)
- `starterRecentStarts` → `/people/{id}/stats?stats=gameLog` per pitcher (direct; [] early season)
- `teamBullpenStats` → `/teams/{id}/stats` aggregate ERA (proxy — includes starters)
- `teamRecentGames` → schedule API with linescore hydration (direct, for freshness signals)
- xFIP/FIP → NOT available from free MLB API (intentionally omitted, not approximated)
- Per-reliever pitch counts → NOT available without 45+ extra calls per slate (placeholder)
- Handedness matchup → NOT available; matchupScore = 0 until wired
- Sportsbook odds → not yet included; designed to be plugged in later

**Design:** Dark theme always active (dark class applied at mount), Tailwind CSS with custom HSL vars.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /health` (full path: `/api/health`)
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — barrel re-export of all models
- `src/schema/<modelname>.ts` — table definitions with `drizzle-zod` insert schemas (no models definitions exist right now)
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.
