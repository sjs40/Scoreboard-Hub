/**
 * Decision Loop — Public API
 *
 * Import from here, not from individual files.
 * The four top-level builders are the entry points for all consumers.
 */

// ─── Types ────────────────────────────────────────────────────────────────
export type * from "./types/index";

// ─── Builders ─────────────────────────────────────────────────────────────
export {
  buildPregameIntelligence,
  buildPregameThesis,
} from "./builders/buildPregameIntelligence";

export { buildDailyFrontDoor }           from "./builders/buildDailyFrontDoor";
export { buildSwingPoints }              from "./builders/buildSwingPoints";
export { buildBullpenBoardFromAggregate } from "./builders/buildBullpenBoard";
export { buildLineupFragilityFromProfile } from "./builders/buildLineupFragility";
export { buildLiveState, buildLiveGameRaw } from "./builders/buildLiveState";
export { buildOutcomeReview, buildFinalGameRaw } from "./builders/buildOutcomeReview";

// ─── Raw input types ───────────────────────────────────────────────────────
export type { LiveGameRaw }  from "./builders/buildLiveState";
export type { FinalGameRaw } from "./builders/buildOutcomeReview";

// ─── Outcome review utilities ──────────────────────────────────────────────
export {
  evaluateThesisResult,
  buildWhatChanged,
  evaluatePressurePockets,
  buildKeyEvents,
  buildCarryoverEffects,
  buildBullpenTomorrowImpact,
  buildModelLesson,
} from "./builders/outcomeReviewUtils";

// ─── Live state utilities ──────────────────────────────────────────────────
export {
  buildLiveGameRaw as buildLiveGameRawFromBoxscore,
  assessScriptTracker,
  assessEdgeMovement,
  assessBullpenState,
  findActivePressurePocket,
  assessLiveDeterioration,
  assessLeverageAlert,
  buildNextInningWatchpoint,
  computeRunEnvironment,
  ordinalInning,
} from "./builders/liveStateUtils";

// ─── Scorecard persistence ─────────────────────────────────────────────────
export {
  recordGameLean,
  recordGameResult,
  getModelScorecard,
} from "./scorecard";

// ─── Configurable thresholds ───────────────────────────────────────────────
export { STARTER, BULLPEN, EDGE, BOARD, PRESSURE_POCKET } from "./weights";
