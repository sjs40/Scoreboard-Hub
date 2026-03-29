/**
 * Outcome review types.
 *
 * OutcomeReview is the post-game output of buildOutcomeReview() — a structured
 * debrief that evaluates the pregame thesis against what actually happened and
 * surfaces what it means for tomorrow.
 *
 * IMPORTANT: OutcomeReview is strictly additive to the existing interpretation
 * layer (GameInterpretation, GameSummaryStrip, GameOverview).  It does NOT
 * duplicate gameFeel, impactPlayers, teamPressure, or turningPoint.
 * Its job is loop closure: "was the thesis right and what changes tomorrow?"
 *
 * Stored in the history layer and surfaced in the ModelScorecard.
 */

import type { ThesisResult } from "./pregame";

// ─── Pressure pocket evaluation ───────────────────────────────────────────

export interface PressurePocketResult {
  inningWindow: string;
  /**
   *  fired:  a significant event occurred in this window (validates the prediction)
   *  quiet:  nothing significant — pocket did not materialize
   */
  outcome: "fired" | "quiet";
  description: string;
}

// ─── Key game events ──────────────────────────────────────────────────────

export interface KeyGameEvent {
  inning: number;
  isTopInning: boolean;
  /**
   *  scoring_play:        run(s) scored
   *  pitching_change:     starter removed
   *  momentum_shift:      3+ run swing in a single inning
   *  pressure_pocket_hit: event occurred during a predicted pressure pocket
   */
  category:
    | "scoring_play"
    | "pitching_change"
    | "momentum_shift"
    | "pressure_pocket_hit";
  description: string;
}

// ─── What changed ─────────────────────────────────────────────────────────

/**
 * Compact summary of what most diverged from the pregame view.
 * 1–3 bullets — suppressed if nothing meaningful diverged.
 */
export interface WhatChanged {
  bullets: string[];
}

// ─── Carryover effects ────────────────────────────────────────────────────

/**
 * Per-game carryover notes relevant to tomorrow.
 * Each note is typed so the UI can apply appropriate iconography.
 *
 *  bullpen_stress:   bullpen was stretched — capacity reduced tomorrow
 *  closer_limited:   closer or setup arm likely unavailable tomorrow
 *  starter_coverage: starter covered deep innings — bullpen preserved for tomorrow
 *  bullpen_fresh:    bullpen barely used — full availability carries into tomorrow
 *  lineup_note:      lineup-level observation with tomorrow relevance (rare)
 */
export type CarryoverType =
  | "bullpen_stress"
  | "closer_limited"
  | "starter_coverage"
  | "bullpen_fresh"
  | "lineup_note";

export interface CarryoverEffect {
  type: CarryoverType;
  /** Which team this carryover applies to ("home" | "away") */
  side: "home" | "away";
  note: string;
}

// ─── Bullpen tomorrow impact ──────────────────────────────────────────────

/**
 *  low:      0–1 relievers used or < 1.5 relief IP — fresh for tomorrow
 *  moderate: 2 relievers used or 1.5–2.5 relief IP — some capacity reduction
 *  high:     3+ relievers or > 2.5 relief IP — notable tomorrow impact
 */
export type BullpenTomorrowImpactLabel = "low" | "moderate" | "high";

export interface BullpenTomorrowImpact {
  label: BullpenTomorrowImpactLabel;
  /** One-sentence explanation of tomorrow's bullpen situation */
  explanation: string;
  /**
   * Relievers who may be limited tomorrow.
   * Empty when per-reliever detail is unavailable.
   */
  affectedRelievers: string[];
}

// ─── Full outcome review bundle ───────────────────────────────────────────

/**
 * Complete post-game review for a single game.
 * Stored in the history layer and surfaced in the ModelScorecard.
 *
 * DOES NOT DUPLICATE: gameFeel, impactPlayers, teamPressure, turningPoint,
 * whyItMattered, mostSurprisingStat — those are already in GameInterpretation.
 * FOCUSES ON: thesis accountability + tomorrow relevance (loop closure).
 */
export interface OutcomeReview {
  gamePk:       number;
  date:         string;
  homeTeamAbbr: string;
  awayTeamAbbr: string;
  finalScore:   { home: number; away: number };

  /**
   * How the pregame thesis held up:
   *  right        — lean team won and the primary script played out
   *  partly_right — lean team won but the script diverged, or close loss
   *  wrong        — lean team lost in a non-close game
   */
  thesisResult: ThesisResult;

  /**
   * 1–3 compact bullets on what most diverged from the pregame view.
   * Suppressed (empty bullets) when the game played out as predicted.
   */
  whatChanged: WhatChanged;

  /**
   * Evaluation of each pregame pressure pocket.
   * Tells the model (and user) whether the inning windows were correctly identified.
   */
  pressurePocketResults: PressurePocketResult[];

  /**
   * The 3–5 most thesis-relevant events from the game.
   * Focused on thesis-impacting moments, not general highlights.
   */
  keyEvents: KeyGameEvent[];

  /**
   * Carryover notes relevant for tomorrow — one entry per meaningful signal.
   * Empty when the game has no significant tomorrow-facing implications.
   */
  carryoverEffects: CarryoverEffect[];

  /**
   * Per-team tomorrow bullpen impact summary.
   */
  homeBullpenTomorrow: BullpenTomorrowImpact;
  awayBullpenTomorrow: BullpenTomorrowImpact;

  /**
   * One-sentence model self-evaluation — what this result says about the
   * pregame model's accuracy and what to refine.
   */
  modelLesson: string;
}
