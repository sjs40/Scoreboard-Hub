/**
 * preview/index.ts
 *
 * Public API for the preview model.
 * Import from "@/lib/preview" in hooks and components.
 *
 * Separation of concerns:
 *   - Types:       types.ts, weights.ts
 *   - Computation: trueTeamStrength.ts  (pure, no network)
 *                  starters.ts         (pure scorer + async fetcher)
 *                  bullpen.ts          (pure scorer + async fetcher)
 *                  projection.ts       (pure math — win prob, odds, edge)
 *   - Fetching:    fetch.ts            (shared network layer)
 *   - Assembly:    previewContext.ts   (orchestrates fetch + compute)
 *   - Debug:       debug.ts           (DEV-only, no-ops in prod)
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type {
  // Core shared types
  PreviewPitcher,
  TrueTeamStrength,
  StrengthDataQuality,
  TeamSeasonRecord,
  // Starter model
  StarterSeasonStats,
  StarterGameLog,
  StarterPreviewScore,
  StarterAdvantage,
  // Bullpen model
  TeamRecentGameResult,
  BullpenSeasonStats,
  BullpenPreviewScore,
  BullpenDifferential,
  // Projection model
  GameProjection,
  ModelFairOdds,
  ModelEdgeIndicator,
  PreviewFullProjection,
  // Interpretation layer
  PredictedGameScript,
  KeyMatchupSpotlight,
  // Top-level game context
  PreviewGameContext,
} from "./types";

export { NO_PROBABLE_PITCHER } from "./types";

// ─── Weights / constants ──────────────────────────────────────────────────────

export {
  PREVIEW_WEIGHTS,
  LEAGUE_AVG,
  RATING_CLAMP,
  STARTER_WEIGHTS,
  BULLPEN_WEIGHTS,
  PROJECTION_WEIGHTS,
} from "./weights";

// ─── Computation (pure functions) ─────────────────────────────────────────────

export { buildTrueTeamStrength }                     from "./trueTeamStrength";
export { scoreStarter, computeStarterAdvantage }     from "./starters";
export { scoreBullpen, computeBullpenDifferential }  from "./bullpen";
export {
  buildGameProjection,
  buildModelFairOdds,
  buildEdgeIndicator,
  buildFullProjection,
  probToAmericanOdds,
  americanOddsToProb,
} from "./projection";
export { buildPredictedGameScript, buildKeyMatchupSpotlight } from "./gameScript";

// ─── Data fetching ────────────────────────────────────────────────────────────

export {
  fetchScheduledGamesRaw,
  fetchSeasonRecords,
  fetchRecentFormSafe,
  formatPreviewGameTime,
} from "./fetch";

export {
  fetchStarterSeasonStats,
  fetchStarterRecentStarts,
  fetchAndScoreStarter,
} from "./starters";

export {
  fetchTeamBullpenStats,
  fetchTeamRecentGames,
  fetchAndScoreBullpen,
} from "./bullpen";

// ─── Main entry point ─────────────────────────────────────────────────────────

export { fetchPreviewContexts } from "./previewContext";

// ─── Debug helpers (DEV-only, no-ops in production) ──────────────────────────

export {
  debugPreviewContext,
  debugStrength,
  debugStarterAdvantage,
  debugBullpenDifferential,
  debugProjection,
  debugInterpretation,
  debugAllStrengths,
  debugDataQuality,
} from "./debug";
