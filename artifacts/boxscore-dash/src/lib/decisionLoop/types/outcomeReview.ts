/**
 * Outcome review types.
 *
 * OutcomeReview is the post-game output of buildOutcomeReview() — a structured
 * debrief that evaluates the pregame thesis against what actually happened.
 *
 * The review powers the "Model Scorecard" feature and closes the decision loop
 * by creating a feedback signal for future model calibration.
 *
 * Populated by the Outcome Review Engine (future prompt).  Types are defined
 * now so the scorecard UI and historical store can be written ahead of time.
 */

import type { ThesisResult } from "./pregame";

// ─── Key game events (populated from play-by-play) ───────────────────────

export interface KeyGameEvent {
  inning: number;
  isTopInning: boolean;

  /**
   * Category of event — used to filter for thesis-relevant moments:
   *  - scoring_play:  run(s) scored
   *  - pitching_change:  starter removed
   *  - momentum_shift:  3+ run swing in a single inning
   *  - pressure_pocket_hit:  event occurred during a predicted pressure pocket
   */
  category:
    | "scoring_play"
    | "pitching_change"
    | "momentum_shift"
    | "pressure_pocket_hit";

  description: string;
}

// ─── Pressure pocket evaluation ───────────────────────────────────────────

export interface PressurePocketResult {
  inningWindow: string;

  /**
   * Whether a significant event occurred during this predicted window:
   *  - fired:       a key event happened in this window (validates the prediction)
   *  - quiet:       nothing significant — pocket did not materialize
   */
  outcome: "fired" | "quiet";

  description: string;
}

// ─── Full outcome review bundle ───────────────────────────────────────────

/**
 * Complete post-game review for a single game.
 * Stored in the history layer and surfaced in the ModelScorecard.
 */
export interface OutcomeReview {
  gamePk: number;
  date: string;

  homeTeamAbbr: string;
  awayTeamAbbr: string;
  finalScore: { home: number; away: number };

  /**
   * How the pregame thesis held up:
   *  - right:        lean team won and the primary driver played out
   *  - partly_right: lean team won but the script was wrong (e.g. expected duel, got slugfest)
   *  - wrong:        lean team lost
   */
  thesisResult: ThesisResult;

  /**
   * Evaluation of each predicted pressure pocket.
   * Tells the model (and the user) whether those inning windows were
   * correctly identified as high-risk.
   */
  pressurePocketResults: PressurePocketResult[];

  /**
   * The 3–5 most thesis-relevant events from the game.
   * Used in the Outcome Review card and ModelScorecard detail view.
   */
  keyEvents: KeyGameEvent[];

  /**
   * One-sentence lesson for the model's self-evaluation, e.g.
   * "Starter projected as durable exited in 4th — low starter score was
   * correctly flagged but deterioration threshold needs tightening."
   *
   * Populated by the Outcome Review Engine; stub value until then.
   */
  modelLesson: string;
}
