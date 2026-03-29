/**
 * Pregame intelligence types.
 *
 * PregameThesis is generated from the existing preview model outputs (edge indicator,
 * game script, starter advantage, bullpen differential, matchup spotlight).
 *
 * ThesisTrackingState is updated live as the game progresses.
 * ThesisResult is written at game completion.
 *
 * PregameIntelligence is the full aggregated output of buildPregameIntelligence().
 */

import type { BullpenBoard }     from "./bullpen";
import type { LineupFragility }  from "./lineup";
import type { PitcherShape }     from "./pitcher";
import type { SwingPoint }       from "./swingPoints";

// ─── Core pregame thesis ───────────────────────────────────────────────────

export interface PregameThesis {
  /**
   * One or two sentences capturing the main narrative direction — which side
   * has the edge and why the model believes it.
   */
  coreThesis: string;

  /**
   * The single most likely scenario that would invalidate the thesis before the
   * 4th inning.  Used for live tracking triggers.
   */
  whatBreaksIt: string;

  /**
   * The specific early-game signal (typically innings 1–3) that would confirm
   * or undermine the thesis direction.
   */
  whatToWatchEarly: string;

  /** Mirrors projection.confidence — model-wide signal clarity. */
  confidence: "high" | "medium" | "low";

  /**
   * Short reader-facing driver labels, e.g. ["SP: Clear Edge", "Pitching Duel",
   * "Moderate Lean → BOS"].  Populated from edge indicator, game script archetype,
   * and key matchup spotlight.
   */
  driverTags: string[];
}

// ─── Live thesis tracking (updated by the live state engine) ──────────────

export interface ThesisTrackingState {
  status: "on_track" | "under_pressure" | "broken";

  /**
   * Human-readable explanation of current status relative to the pregame thesis.
   * Should reference live game context (score, inning, pitching changes).
   */
  explanation: string;

  /**
   * The specific triggers that caused the current status update, e.g.
   * ["starter pulled in 4th", "3-run home run by underdog team"].
   */
  triggers: string[];
}

// ─── Post-game thesis result ───────────────────────────────────────────────

export interface ThesisResult {
  result: "right" | "partly_right" | "wrong";

  /**
   * Two-sentence post-game narrative: what happened and whether the model
   * thesis held up.
   */
  explanation: string;

  /**
   * Specific events that broke the thesis, if applicable.
   * e.g. ["starter lost command in 2nd", "unexpected home run opened it up"]
   */
  brokenBy?: string[];
}

// ─── Full pregame intelligence bundle ─────────────────────────────────────

/**
 * The complete pregame intelligence output for a single game.
 * Fields marked `null` require additional API data not yet available (lineup
 * data, per-reliever usage logs); they will be filled in as those data sources
 * are integrated.
 */
export interface PregameIntelligence {
  gamePk: number;

  /** The headline narrative and what to watch. */
  thesis: PregameThesis;

  /**
   * 2–3 conditional swing points: "If X happens, Y follows."
   * Derived from starter durability, bullpen freshness, and the game script archetype.
   */
  swingPoints: SwingPoint[];

  /**
   * Inning windows where the game state is most likely to change sharply —
   * derived from starter durability and bullpen freshness.
   */
  pressurePockets: import("./lineup").PressurePocket[];

  /** Pitcher archetypes and vulnerability profiles for each starter (null = TBD). */
  homePitcherShape: PitcherShape | null;
  awayPitcherShape: PitcherShape | null;

  /**
   * Lineup fragility profiles — null until lineup data is available.
   * Populated by the lineup data integration layer (future prompt).
   */
  homeLineupFragility: LineupFragility | null;
  awayLineupFragility: LineupFragility | null;

  /**
   * Full bullpen boards — null until per-reliever usage data is integrated.
   * Populated by the bullpen data integration layer (future prompt).
   */
  homeBullpenBoard: BullpenBoard | null;
  awayBullpenBoard: BullpenBoard | null;
}
