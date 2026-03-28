/**
 * gameOverview/types.ts
 * All TypeScript types for the Game Overview analytics layer.
 * Keep these separate from UI so they can be consumed anywhere.
 */

import type { TeamBoxscore, InningLine, Play } from "@/types";

// ─── Input ────────────────────────────────────────────────────────────────────

export interface GameOverviewInput {
  away: TeamBoxscore;
  home: TeamBoxscore;
  innings: InningLine[];
  plays?: Play[];            // optional play-by-play for richer analysis
  feelLabel?: string;        // pre-computed label from gameFeel engine (optional)
}

// ─── 1. Game Summary Strip ────────────────────────────────────────────────────

export interface GameSummaryStrip {
  winner: "away" | "home" | "tie";
  winnerName: string;
  finalScore: { away: number; home: number };
  feelLabel: string;          // "Thriller", "Tight Game", etc. (or derived)
  keyStat: string;            // e.g. "Won despite being outhit 3–7"
  keyTakeaway: string;        // e.g. "A's were more efficient in scoring spots"
}

// ─── 2. Team Comparison ───────────────────────────────────────────────────────

export interface TeamComparisonRow {
  teamId: number;
  teamName: string;
  abbr: string;
  runs: number;
  hits: number;
  errors: number;
  lob: number;
  risp: string;               // "2-for-7" or "—" if not available
  homeRuns: number;
  walks: number;
  strikeOuts: number;
  totalBases: number;
}

export interface TeamComparison {
  away: TeamComparisonRow;
  home: TeamComparisonRow;
  insight: string;            // e.g. "Won despite being outhit", "Power gap decided it"
}

// ─── 3. Game Control Score ────────────────────────────────────────────────────

export type GameControlLabel =
  | "Controlled Game"
  | "Slight Edge"
  | "Even"
  | "Outplayed but survived";

export interface TeamGameControl {
  teamId: number;
  teamName: string;
  abbr: string;
  controlScore: number;        // 0–100
  label: GameControlLabel;
  shortExplanation: string;
  components: {
    inningsLeadingShare: number;     // 0–1 fraction of innings led
    baserunnerPressure: number;      // 0–25 pts
    scoringEfficiency: number;       // 0–25 pts
    lateGameControl: number;         // 0–25 pts
  };
}

// ─── 4. Pressure vs. Conversion ──────────────────────────────────────────────

export type PressureConversionLabel =
  | "High Pressure • Low Conversion"
  | "High Pressure • Wasteful"
  | "High Pressure • High Conversion"
  | "Moderate Pressure • High Conversion"
  | "Moderate Pressure • Low Conversion"
  | "Low Pressure • Efficient"
  | "Low Pressure • Unproductive";

export interface TeamPressureConversion {
  teamId: number;
  teamName: string;
  abbr: string;
  pressureScore: number;         // 0–100 relative intensity
  conversionScore: number;       // 0–100 relative efficiency
  label: PressureConversionLabel;
}

// ─── 5. Win Profile Tags ──────────────────────────────────────────────────────

export type WinProfileTag =
  | "Timely Hitting"
  | "Power Driven"
  | "Starter Dominance"
  | "Bullpen Win"
  | "Opponent Mistakes"
  | "Late Execution"
  | "Efficient Scoring"
  | "Grinding Win";

export interface WinProfileResult {
  winner: TeamBoxscore | null;
  loser: TeamBoxscore | null;
  winnerTags: WinProfileTag[];
  loserTags: WinProfileTag[];   // consolation tags for the losing team when clearly supported
}

// ─── 6. Aggregated Output ─────────────────────────────────────────────────────

export interface GameOverview {
  gameSummaryStrip: GameSummaryStrip;
  teamComparison: TeamComparison;
  gameControl: [TeamGameControl, TeamGameControl];   // [away, home]
  pressureVsConversion: [TeamPressureConversion, TeamPressureConversion];
  winProfileTags: WinProfileResult;
}
