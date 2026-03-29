/**
 * buildOutcomeReview  — STUB
 *
 * Signature and types are locked; implementation is deferred to the Outcome
 * Review Engine prompt.
 *
 * When implemented, this function will:
 *  1. Compare the final game result against the pregame thesis lean
 *  2. Evaluate each predicted PressurePocket against the play-by-play log
 *  3. Extract the 3–5 most thesis-relevant key events from the full game log
 *  4. Generate a one-sentence model lesson for the scorecard
 *  5. Write the OutcomeReview to the history persistence layer
 *
 * Inputs needed (not yet sourced):
 *  - Final play-by-play from MLB Stats API /game/{gamePk}/playByPlay
 *  - Final linescore from /game/{gamePk}/linescore
 *  - PregameIntelligence built before first pitch
 */

import type { PreviewGameContext }  from "@/lib/preview/types";
import type { PregameIntelligence } from "../types/pregame";
import type { OutcomeReview }        from "../types/outcomeReview";

// ─── Minimal final game data that callers will pass once sourced ──────────

export interface FinalGameRaw {
  gamePk:     number;
  date:       string;   // ISO "YYYY-MM-DD"
  homeScore:  number;
  awayScore:  number;

  /**
   * Full ordered play descriptions from the play-by-play feed.
   * Used to evaluate pressure pockets and extract key events.
   */
  plays?: string[];
}

// ─── Public stub entry point ──────────────────────────────────────────────

/**
 * @param raw     Final game data from the MLB Stats API (post-game)
 * @param ctx     PreviewGameContext built at game time
 * @param pregame PregameIntelligence built before first pitch
 * @returns       OutcomeReview stub — fields marked TODO are populated once
 *                the Outcome Review Engine is implemented
 */
export function buildOutcomeReview(
  raw:     FinalGameRaw,
  ctx:     PreviewGameContext,
  pregame: PregameIntelligence
): OutcomeReview {
  const leanTeamIsHome = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId;
  const leanWon =
    leanTeamIsHome
      ? raw.homeScore > raw.awayScore
      : raw.awayScore > raw.homeScore;

  const leanAbbr  = leanTeamIsHome ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;
  const undogAbbr = leanTeamIsHome ? ctx.awayTeamAbbr : ctx.homeTeamAbbr;

  // ── Thesis result ──────────────────────────────────────────────────────
  // Full evaluation logic is deferred — this is a structural placeholder.
  const thesisResult: OutcomeReview["thesisResult"] = leanWon
    ? {
        result:      "right",
        explanation:
          `${leanAbbr} won as projected (${raw.homeScore}–${raw.awayScore}). ` +
          `Full script evaluation pending Outcome Review Engine integration.`,
      }
    : {
        result:      "wrong",
        explanation:
          `${undogAbbr} won — model lean was incorrect ` +
          `(final: ${raw.homeScore}–${raw.awayScore}). ` +
          `Root cause evaluation pending Outcome Review Engine integration.`,
        brokenBy:    ["lean team lost"],
      };

  return {
    gamePk:        raw.gamePk,
    date:          raw.date,
    homeTeamAbbr:  ctx.homeTeamAbbr,
    awayTeamAbbr:  ctx.awayTeamAbbr,
    finalScore:    { home: raw.homeScore, away: raw.awayScore },
    thesisResult,

    // TODO: evaluate each pocket against play-by-play inning data
    pressurePocketResults: pregame.pressurePockets.map(p => ({
      inningWindow: p.inningWindow,
      outcome:      "quiet" as const,
      description:  "Pocket evaluation pending Outcome Review Engine integration.",
    })),

    // TODO: extract from full play-by-play
    keyEvents: [],

    // TODO: generate from outcome + pregame comparison
    modelLesson:
      "Model lesson pending Outcome Review Engine integration.",
  };
}
