/**
 * Live game state types.
 *
 * LiveState is the output of buildLiveState() — a snapshot of the game
 * as it unfolds, cross-referenced against the pregame thesis.
 *
 * LiveGameRaw is the input struct.  Simple fields (score, inning) are always
 * required; rich fields (pitchers, innings, plays) are optional and unlock
 * the full Live State Engine when populated from a GameBoxscore fetch.
 *
 * Convenience factory: buildLiveGameRaw(boxscore, plays?) in liveStateUtils.ts
 */

import type { ThesisTrackingState }   from "./pregame";
import type { DeteriorationWatch }    from "./pitcher";
import type {
  LiveScriptTracker,
  LiveEdgeMovement,
  LiveBullpenState,
  ActivePressurePocket,
  LiveDeteriorationState,
  LeverageAlert,
  NextInningWatchpoint,
} from "./liveEngine";
import type { BoxscorePlayer, InningLine, Play } from "@/types";

// ─── Live game raw input ──────────────────────────────────────────────────

/**
 * Minimal live game data required by buildLiveState().
 *
 * Tier 1 (always required): homeScore, awayScore, inning, isTopInning
 * Tier 2 (enables full engine): homePitchers, awayPitchers, innings
 * Tier 3 (enables runner/leverage context): plays
 */
export interface LiveGameRaw {
  gamePk: number;
  homeScore: number;
  awayScore: number;
  inning: number;
  isTopInning: boolean;

  // ─── Simple compat fields (fallback when boxscore not available) ───────
  homePitcherName?: string;
  awayPitcherName?: string;
  homePitchCount?: number;
  awayPitchCount?: number;
  /** Short play descriptions — used when structured plays are not available */
  recentPlays?: string[];

  // ─── Rich boxscore data (Tier 2 — enables full engine) ────────────────
  /** Pitcher list from TeamBoxscore — starter first, relievers in order of appearance */
  homePitchers?: BoxscorePlayer[];
  awayPitchers?: BoxscorePlayer[];
  /** Per-inning scoring from linescore.innings */
  innings?: InningLine[];

  // ─── Play-by-play (Tier 3 — enables runner/leverage context) ──────────
  plays?: Play[];
}

// ─── Live pitcher state ───────────────────────────────────────────────────

export interface LivePitcherState {
  pitcherId?: number;
  pitcherName: string;
  currentPitchCount: number;

  /**
   * Pregame-derived deterioration — carried over from PregameIntelligence.
   * Serves as the baseline; upgraded by liveDeterioration when in-game data is available.
   */
  deterioration: DeteriorationWatch;

  /**
   * Live deterioration state derived from in-game stats.
   * More specific than the pregame assessment.  null when rich data is unavailable.
   */
  liveDeterioration: LiveDeteriorationState | null;

  /**
   * Pull risk classification.  Elevated when:
   *  - pitch count ≥ 75, OR
   *  - 2+ ER and 2+ BB in the same start, OR
   *  - liveDeterioration.status === "danger"
   * Pull_imminent when:
   *  - pitch count ≥ 90, OR
   *  - 3+ ER in ≤ 4 IP, OR
   *  - liveDeterioration.status === "pull_soon"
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
   * How the lean team's current position compares to the pregame thesis:
   *  - ahead:  model's lean team is currently winning
   *  - behind: model's lean team is losing
   *  - tied:   game is tied (neutral for thesis)
   */
  leaderStatus: "ahead" | "behind" | "tied";

  /**
   * Live run environment vs. expected game total:
   *  - running_hot:  pace materially above projected total
   *  - tracking:     on pace with projected total
   *  - running_cold: pace materially below projected total
   */
  runEnvironmentStatus: "tracking" | "running_hot" | "running_cold";

  /** Total runs scored so far (both teams combined) */
  totalRunsScored: number;
}

// ─── Full live state snapshot ─────────────────────────────────────────────

/**
 * Full live game state snapshot — all 7 engine components plus pitcher state,
 * scoring context, and thesis tracking.  Taken each half-inning or on
 * significant events.
 *
 * Components may be null/suppressed when their signal threshold isn't reached.
 * This is intentional — prefer no output over weak output.
 */
export interface LiveState {
  gamePk: number;
  /** ISO timestamp of this snapshot */
  snapshotAt: string;

  scoring: LiveScoringContext;
  homePitcher: LivePitcherState | null;
  awayPitcher: LivePitcherState | null;

  /** Updated thesis tracking — reflects alignment with the pregame thesis. */
  thesisTracking: ThesisTrackingState;

  /**
   * Key events from this game.
   * e.g. ["Home run by Alonso (2-run, 3rd)", "Starter pulled in 4th (72 pitches)"]
   */
  keyEvents: string[];

  // ─── Live State Engine Components (7) ────────────────────────────────────

  /** 1. How the pregame script is evolving */
  scriptTracker: LiveScriptTracker;

  /** 2. Direction of model edge since pregame */
  edgeMovement: LiveEdgeMovement;

  /** 3. Per-team bullpen depletion from live usage */
  homeBullpenState: LiveBullpenState;
  awayBullpenState: LiveBullpenState;

  /** 4. Which pregame pressure pocket is currently active/upcoming (null if none relevant) */
  activePressurePocket: ActivePressurePocket | null;

  /** 5. Live pitcher deterioration — null when rich data unavailable */
  homeDeterioration: LiveDeteriorationState | null;
  awayDeterioration: LiveDeteriorationState | null;

  /** 6. High-signal leverage alert (null when suppressed) */
  leverageAlert: LeverageAlert | null;

  /** 7. One concise next-inning watch note (null if nothing meaningful) */
  nextInningWatchpoint: NextInningWatchpoint | null;
}
