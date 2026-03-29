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

export { buildDailyFrontDoor }  from "./builders/buildDailyFrontDoor";
export { buildLiveState }       from "./builders/buildLiveState";
export { buildOutcomeReview }   from "./builders/buildOutcomeReview";

// ─── Raw input types for stubs ─────────────────────────────────────────────
export type { LiveGameRaw }  from "./builders/buildLiveState";
export type { FinalGameRaw } from "./builders/buildOutcomeReview";

// ─── Configurable thresholds ───────────────────────────────────────────────
export { STARTER, BULLPEN, EDGE, BOARD, PRESSURE_POCKET } from "./weights";
