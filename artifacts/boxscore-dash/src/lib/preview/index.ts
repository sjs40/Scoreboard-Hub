/**
 * preview/index.ts
 *
 * Public API for the preview model.
 * Import from "@/lib/preview" in hooks and components.
 *
 * Separation of concerns:
 *   - Types:       types.ts, weights.ts
 *   - Computation: trueTeamStrength.ts  (pure, no network)
 *   - Fetching:    fetch.ts             (network only, no computation)
 *   - Assembly:    previewContext.ts    (orchestrates fetch + compute)
 *   - Debug:       debug.ts            (DEV-only, no-ops in prod)
 */

// Types — import these anywhere you need to type preview data
export type {
  PreviewPitcher,
  TrueTeamStrength,
  PreviewGameContext,
  TeamSeasonRecord,
  StrengthDataQuality,
} from "./types";

export { NO_PROBABLE_PITCHER } from "./types";

// Weights — import if you need to reference the formula constants
export { PREVIEW_WEIGHTS, LEAGUE_AVG, RATING_CLAMP } from "./weights";

// Computation — pure function, usable in tests or hooks
export { buildTrueTeamStrength } from "./trueTeamStrength";

// Data fetching — use these in hooks, not directly in components
export {
  fetchScheduledGamesRaw,
  fetchSeasonRecords,
  fetchRecentFormSafe,
  formatPreviewGameTime,
} from "./fetch";

// Main entry point — assembles everything
export { fetchPreviewContexts } from "./previewContext";

// Debug helpers — DEV-only, no-ops in production
export {
  debugPreviewContext,
  debugAllStrengths,
  debugDataQuality,
  debugStrength,
} from "./debug";
