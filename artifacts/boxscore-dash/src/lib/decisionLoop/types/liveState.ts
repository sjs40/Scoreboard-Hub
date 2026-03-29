/**
 * Live game state types.
 *
 * LiveState is the output of buildLiveState() — a snapshot of the game
 * as it unfolds, cross-referenced against the pregame thesis.
 *
 * Populated by the Live State Engine (future prompt).  Fields are typed now
 * so downstream consumers (UI components, ThesisTracking) can be written
 * against stable interfaces.
 */

import type { ThesisTrackingState } from "./pregame";
import type { DeteriorationWatch }  from "./pitcher";

// ─── Live pitcher state ───────────────────────────────────────────────────

export interface LivePitcherState {
  pitcherId?: number;
  pitcherName: string;
  currentPitchCount: number;

  /**
   * Real-time deterioration assessment — updated after each half-inning.
   * Upgrades the pregame DeteriorationWatch with live signals.
   */
  deterioration: DeteriorationWatch;

  /**
   * "pull_imminent" fires when:
   *  - pitch count ≥ 85 with runners on base, OR
   *  - 2+ walks + 1 HR in the current start, OR
   *  - manager has visited the mound this inning
   */
  pullRisk: "low" | "elevated" | "pull_imminent";
}

// ─── Live scoring context ─────────────────────────────────────────────────

export interface LiveScoringContext {
  homeScore: number;
  awayScore: number;
  inning: number;
  isTopInning: boolean;

  /**
   * How the current score compares to the pregame projection:
   *  - ahead:   the model's lean team is currently winning
   *  - behind:  the model's lean team is losing
   *  - tied:    game is tied (neutral for thesis)
   */
  leaderStatus: "ahead" | "behind" | "tied";

  /**
   * The live run environment compared to the projected total.
   * Helps identify whether the game is tracking toward a higher/lower run total
   * than expected at game time.
   */
  runEnvironmentStatus: "tracking" | "running_hot" | "running_cold";
}

// ─── Full live state snapshot ─────────────────────────────────────────────

/**
 * Full live game state — a snapshot taken each half-inning (or on significant
 * events) and used to update ThesisTrackingState and push live alerts.
 */
export interface LiveState {
  gamePk: number;

  /** ISO timestamp of this snapshot */
  snapshotAt: string;

  scoring: LiveScoringContext;

  homePitcher: LivePitcherState | null;
  awayPitcher: LivePitcherState | null;

  /**
   * Updated thesis tracking state — reflects how the current game state aligns
   * with the pregame thesis.
   */
  thesisTracking: ThesisTrackingState;

  /**
   * Key events since the last snapshot, e.g.
   * ["Home run by Alonso (2-run, 3rd inning)", "Starter pulled in 4th (68 pitches)"].
   * Used to populate the live feed and the thesis tracking explanation.
   */
  keyEvents: string[];
}
