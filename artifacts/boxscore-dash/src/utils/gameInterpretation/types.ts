/**
 * gameInterpretation/types.ts
 *
 * All typed output interfaces for the game interpretation engine.
 * These are consumed by UI components (GameDetailScreen) and the
 * aggregator (interpretGame).
 */

import type { GameBoxscore, Play } from "@/types";
import type { TeamRecentForm } from "@/api/teamRecentForm";

// ─── Input context ────────────────────────────────────────────────────────────

/** Optional contextual data for richer interpretation (e.g. "Why it Mattered") */
export interface GameContext {
  awayRecentForm?: TeamRecentForm;
  homeRecentForm?: TeamRecentForm;
}

/** Full input bundle for interpretGame() */
export interface InterpretGameInput {
  boxscore: GameBoxscore;
  plays: Play[]; // empty array if play-by-play unavailable
  context?: GameContext;
}

// ─── Part 1: Impact Players ───────────────────────────────────────────────────

export type PlayerRole = "hitter" | "pitcher";

export type HitterLabel = "Big Night" | "Impact Bat" | "Quietly Strong" | "Rough Night";
export type PitcherLabel = "Dominant Start" | "Shutdown Relief" | "Got Hit Hard";
export type ImpactLabel = HitterLabel | PitcherLabel;

export interface ImpactPlayer {
  playerId: number;
  playerName: string;
  teamId: number;
  teamName: string;
  teamAbbr: string;
  role: PlayerRole;
  impactScore: number;
  label: ImpactLabel;
  compactStatLine: string;  // e.g. "3-for-4, 2 HR, 5 RBI"
  shortReason: string;       // e.g. "Carried the offense with two home runs"
}

export interface ImpactPlayersResult {
  topPerformers: ImpactPlayer[]; // top 3 overall (mix of hitter/pitcher)
  toughNights: ImpactPlayer[];   // players with negative impact (up to 2)
}

// ─── Part 2: Game Feel ────────────────────────────────────────────────────────

export type GameFeelLabel =
  | "Thriller"
  | "Tight Game"
  | "Competitive"
  | "Mostly Controlled"
  | "Not Really a Contest";

export type GameFeelFlag =
  | "Closer Than Final Score"
  | "Closer Score Than Game"
  | "Late Pressure";

export interface GameFeelResult {
  tensionScore: number;           // 0–100
  primaryLabel: GameFeelLabel;
  supportingFlags: GameFeelFlag[];
  summary: string;                // one sentence
}

// ─── Part 3: Team Pressure ────────────────────────────────────────────────────

export type PressureNoteLabel =
  | "Threatened Often"
  | "Missed Chances"
  | "Efficient Scoring"
  | "Timely Hitting"
  | "Couldn't Cash In"
  | "Wasteful";

export interface TeamPressureStats {
  lob: number;
  hits: number;
  runs: number;
  rispHits: number;
  rispAB: number;
  rispPct: string; // formatted e.g. ".167"
}

export interface TeamPressureNote {
  teamId: number;
  teamName: string;
  teamAbbr: string;
  noteLabel: PressureNoteLabel;
  shortExplanation: string;
  supportingStats: TeamPressureStats;
}

export interface TeamPressureResult {
  away: TeamPressureNote;
  home: TeamPressureNote;
}

// ─── Part 4: Turning Point ────────────────────────────────────────────────────

export type TurningPointEvent =
  | "Go-Ahead RBI"
  | "Multi-Run HR"
  | "Key Strikeout"
  | "Insurance Runs"
  | "Missed Chance";

export interface TurningPoint {
  inning: number;
  halfInning: "top" | "bottom";
  playerName: string;
  teamName: string;
  eventType: TurningPointEvent;
  eventDescription: string;
  shortWhyItMattered: string;
}

// ─── Part 5: Why This Game Mattered ──────────────────────────────────────────

export type GameMatterTag =
  | "Division Battle"
  | "Streak Snapped"
  | "Rubber Match"
  | "Bounce-Back Win"
  | "Statement Win"
  | "Ace Duel"
  | "Needed Win"
  | "Momentum Builder";

export interface WhyItMatteredResult {
  tag: GameMatterTag;
  shortExplanation: string;
}

// ─── Part 6: Most Surprising Stat ────────────────────────────────────────────

export interface SurprisingStat {
  title: string;       // e.g. "Won Despite Being Outhit"
  statLine: string;    // e.g. "NYY outhit 11-6 but won 4-3"
  shortExplanation: string;
}

// ─── Aggregated output ────────────────────────────────────────────────────────

export interface GameInterpretation {
  gamePk: number;
  gameFeel: GameFeelResult;
  impactPlayers: ImpactPlayersResult;
  teamPressure: TeamPressureResult;
  turningPoint: TurningPoint | null;
  whyItMattered: WhyItMatteredResult | null;
  mostSurprisingStat: SurprisingStat | null;
}
