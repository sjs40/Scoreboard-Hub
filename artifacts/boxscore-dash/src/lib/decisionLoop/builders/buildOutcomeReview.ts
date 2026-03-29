/**
 * buildOutcomeReview — full Outcome Review Engine implementation.
 *
 * Closes the decision loop after each game:
 *  1. Thesis Result       — was the pregame lean right, partly right, or wrong?
 *  2. What Changed        — 1–3 bullets on what diverged from the pregame view
 *  3. Pressure Pockets    — did each predicted inning window fire?
 *  4. Key Events          — 3–5 thesis-relevant events extracted from game data
 *  5. Carryover Effects   — bullpen/starter notes for tomorrow
 *  6. Bullpen Tomorrow    — per-team label + explanation for tomorrow's BP status
 *  7. Model Lesson        — one-sentence self-evaluation for the scorecard
 *
 * Does NOT duplicate what already exists in GameInterpretation:
 *   gameFeel, impactPlayers, teamPressure, turningPoint, whyItMattered.
 *
 * Data tiers (same pattern as LiveState engine):
 *   Tier 1 (always):   homeScore, awayScore, date, gamePk
 *   Tier 2 (rich):     homePitchers, awayPitchers, innings, hits, lob, RISP
 *   Tier 3 (optional): plays (string descriptions — rare, not required here)
 *
 * Usage:
 *   import { buildOutcomeReview, buildFinalGameRaw } from "@/lib/decisionLoop";
 *   const raw    = buildFinalGameRaw(boxscore, todayDate);
 *   const review = buildOutcomeReview(raw, ctx, pregame);
 *   recordGameResult(review.gamePk, review.thesisResult.result !== "wrong", wasClose);
 */

import type { BoxscorePlayer, InningLine, GameBoxscore } from "@/types";
import type { PreviewGameContext }  from "@/lib/preview/types";
import type { PregameIntelligence } from "../types/pregame";
import type { OutcomeReview }       from "../types/outcomeReview";

import {
  buildFinalGameRaw as _buildFinalGameRaw,
  evaluateThesisResult,
  buildWhatChanged,
  evaluatePressurePockets,
  buildKeyEvents,
  buildCarryoverEffects,
  buildBullpenTomorrowImpact,
  buildModelLesson,
} from "./outcomeReviewUtils";

// Re-export the convenience factory so callers can import from one place
export { buildFinalGameRaw } from "./outcomeReviewUtils";

// ─── FinalGameRaw ─────────────────────────────────────────────────────────

/**
 * Final game data passed to buildOutcomeReview.
 *
 * Tier 1 fields (homeScore / awayScore) are always required.
 * Tier 2 fields (pitchers, innings, hits, lob, RISP) enable the full engine.
 * Use buildFinalGameRaw(boxscore, date) to build this from a GameBoxscore.
 */
export interface FinalGameRaw {
  gamePk:    number;
  date:      string;       // ISO "YYYY-MM-DD"
  homeScore: number;
  awayScore: number;

  // ── Tier 2 — rich boxscore data ────────────────────────────────────────
  /** Pitcher appearances from boxscore — enables bullpen / starter analysis */
  homePitchers?: BoxscorePlayer[];
  awayPitchers?: BoxscorePlayer[];

  /** Per-inning run data — enables pressure pocket evaluation */
  innings?: InningLine[];

  homeHits?: number;
  awayHits?: number;
  homeLOB?:  number;
  awayLOB?:  number;

  homeRISP?: { hits: number; ab: number };
  awayRISP?: { hits: number; ab: number };

  // ── Tier 3 — optional play descriptions ────────────────────────────────
  /** Play descriptions from play-by-play feed (rarely needed — innings suffice). */
  plays?: string[];
}

// ─── Public entry point ───────────────────────────────────────────────────

/**
 * Build the full OutcomeReview for a completed game.
 *
 * @param raw     Final game data (use buildFinalGameRaw(boxscore) for rich mode)
 * @param ctx     PreviewGameContext built at game time
 * @param pregame PregameIntelligence built before first pitch
 */
export function buildOutcomeReview(
  raw:     FinalGameRaw,
  ctx:     PreviewGameContext,
  pregame: PregameIntelligence
): OutcomeReview {
  // ── 1. Pressure pockets — needed early (used in whatChanged + keyEvents) ─
  const pressurePocketResults = evaluatePressurePockets(
    pregame.pressurePockets,
    raw.innings
  );

  // ── 2. Thesis result ──────────────────────────────────────────────────────
  const thesisResult = evaluateThesisResult(raw, ctx, pregame);

  // ── 3. What changed ───────────────────────────────────────────────────────
  const whatChanged = buildWhatChanged(raw, ctx, pregame, pressurePocketResults);

  // ── 4. Key events ─────────────────────────────────────────────────────────
  const keyEvents = buildKeyEvents(raw, ctx, pressurePocketResults);

  // ── 5. Carryover effects ──────────────────────────────────────────────────
  const carryoverEffects = buildCarryoverEffects(raw, ctx);

  // ── 6. Bullpen tomorrow ───────────────────────────────────────────────────
  const homeBullpenTomorrow = buildBullpenTomorrowImpact(
    raw.homePitchers ?? [],
    ctx.homeTeamAbbr
  );
  const awayBullpenTomorrow = buildBullpenTomorrowImpact(
    raw.awayPitchers ?? [],
    ctx.awayTeamAbbr
  );

  // ── 7. Model lesson ───────────────────────────────────────────────────────
  const modelLesson = buildModelLesson(thesisResult, ctx, pregame);

  return {
    gamePk:       raw.gamePk,
    date:         raw.date,
    homeTeamAbbr: ctx.homeTeamAbbr,
    awayTeamAbbr: ctx.awayTeamAbbr,
    finalScore:   { home: raw.homeScore, away: raw.awayScore },
    thesisResult,
    whatChanged,
    pressurePocketResults,
    keyEvents,
    carryoverEffects,
    homeBullpenTomorrow,
    awayBullpenTomorrow,
    modelLesson,
  };
}
