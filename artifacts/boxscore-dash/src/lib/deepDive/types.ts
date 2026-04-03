/**
 * deepDive/types.ts
 * All typed outputs for the Deep Dive analytics layer.
 * Every interface is render-ready — no further transformation needed by UI.
 */

import type { TeamBoxscore, InningLine, Play } from "@/types";

// ─── Input ────────────────────────────────────────────────────────────────────

export interface DeepDiveInput {
  away: TeamBoxscore;
  home: TeamBoxscore;
  innings: InningLine[];
  plays?: Play[];   // optional — enables 2-out/late/menOn splits and missed opportunities
  isLive?: boolean; // when true, suppresses premature "Short Outing" for starters still pitching
}

// ─── 1. Situational Hitting ───────────────────────────────────────────────────

/** A single situational hitting split. display is "2-for-7" or "—". */
export interface SituationalSplit {
  hits: number;
  ab: number;
  display: string;   // "2-for-7" | "—" when data unavailable
  available: boolean;
}

export interface TeamSituationalHitting {
  teamId: number;
  abbr: string;
  /** Runners in scoring position (2nd or 3rd). Sourced from boxscore (always available). */
  risp: SituationalSplit;
  /** At-bats with 2 outs. Requires play-by-play. */
  twoOut: SituationalSplit;
  /** At-bats in innings 7+. Requires play-by-play. */
  late: SituationalSplit;
  /** At-bats with at least one runner on base. Requires play-by-play. */
  menOn: SituationalSplit;
  /** At-bats with bases empty. Requires play-by-play. */
  basesEmpty: SituationalSplit;
  /** One-liner: "Failed in key spots", "Timely late hitting", etc. */
  interpretation: string;
}

// ─── 2. Pitching Breakdown ────────────────────────────────────────────────────

export interface PitcherLineSummary {
  playerId: number;
  name: string;
  /** "W", "L", "S", "H", or undefined */
  note: string | undefined;
  ip: string;
  ipDecimal: number;
  h: number;
  er: number;
  k: number;
  bb: number;
  hr: number;
  pitches: number;
}

export interface BullpenSummary {
  /** Sum of all reliever IP (decimal). */
  totalIPDecimal: number;
  totalIP: string;
  h: number;
  er: number;
  k: number;
  bb: number;
  /** Individual reliever lines (starter excluded). */
  pitchers: PitcherLineSummary[];
}

export type PitchingTag =
  | "Starter Dominance"   // starter ≥6 IP, ≤2 ER
  | "Quality Start"       // starter ≥6 IP, ≤3 ER
  | "Quality Start Wasted"// starter quality start but team lost
  | "Short Outing"        // starter <5 IP
  | "Bullpen Held"        // relievers finished with ≤1 ER after starter left
  | "Bullpen Leak"        // relievers gave up ≥3 ER
  | "Late Collapse";      // bullpen ER in innings 7+ ≥3

export interface TeamPitchingBreakdown {
  teamId: number;
  abbr: string;
  /** First pitcher listed; null only when no pitching data at all. */
  starter: PitcherLineSummary | null;
  bullpen: BullpenSummary;
  tags: PitchingTag[];
  /** One-line summary for the card footer. */
  summary: string;
}

// ─── 3. Advanced Team Stats ───────────────────────────────────────────────────

export interface TeamAdvancedStats {
  teamId: number;
  abbr: string;
  /** (H + BB) / (AB + BB) — plate discipline proxy */
  obp: number;
  /** TB / AB */
  slg: number;
  /** OBP + SLG */
  ops: number;
  /** BB / (AB + BB) — kept for interpretation logic */
  bbRate: number;
  /** K / (AB + BB) — kept for interpretation logic */
  kRate: number;
  /** Raw walk count */
  bb: number;
  /** Raw strikeout count */
  k: number;
  /** Total plate appearances (AB + BB proxy) */
  bf: number;
  /** Total hits */
  h: number;
  extraBaseHits: number;
  totalBases: number;
  /** Formatted for display: "OBP .334 · SLG .421 · OPS .755" */
  displayLine: string;
  interpretation: string;
}

// ─── 4. Missed Opportunity Log ────────────────────────────────────────────────

export interface MissedOpportunity {
  inning: number;
  halfInning: "top" | "bottom";
  /** Human-readable base-out state, e.g. "Bases loaded, 1 out" */
  baseOutState: string;
  /** What happened, e.g. "Strikeout (Giménez)" */
  result: string;
  runsScored: number;
  /** e.g. "Potential go-ahead run left on third" */
  shortWhyItMattered: string;
  /** Internal scoring — higher = more critical. Used for ranking. */
  leverageScore: number;
  /** MLB player ID for the batter — used for highlight matching. */
  batterId: number;
  /** Full batter name — used for slug matching when player_id isn't available. */
  batterName: string;
  /** Matched video clip URL (set after highlight matching, optional). */
  videoUrl?: string;
  thumbnailUrl?: string;
  videoTitle?: string;
}

export interface TeamMissedOpportunities {
  teamId: number;
  abbr: string;
  /** Top 2-4 missed chances, sorted by leverageScore descending. */
  opportunities: MissedOpportunity[];
  totalLOB: number;
}

// ─── 5. Player Deep Dive ──────────────────────────────────────────────────────

export type HitterInterpretation =
  | "Carried Offense"
  | "Big RBI Night"
  | "Quietly Productive"
  | "Empty Line"
  | "Struggled";

export type PitcherInterpretation =
  | "Dominant Start"
  | "Solid Outing"
  | "Serviceable"
  | "Quality Start Wasted"
  | "High-Leverage Relief"
  | "Damage Outing"
  | "Mop-Up";

export interface HitterDeepDive {
  playerId: number;
  name: string;
  teamAbbr: string;
  /** "2-4, HR, 3 RBI" — compact display line */
  line: string;
  rbi: number;
  runs: number;
  extraBaseHits: number;
  strikeouts: number;
  lob: number;
  /** "1-for-3 with RISP" or null when unavailable */
  rispContribution: string | null;
  /** Percentage of team runs this player directly drove in (rbi / teamRuns * 100) */
  contributionPct: number;
  interpretation: HitterInterpretation;
}

export interface PitcherDeepDive {
  playerId: number;
  name: string;
  teamAbbr: string;
  role: "starter" | "reliever";
  ip: string;
  ipDecimal: number;
  h: number;
  er: number;
  k: number;
  bb: number;
  hrAllowed: number;
  /** K/BB ratio, or null when bb === 0 */
  kBBRatio: number | null;
  /** Inherited runners who were stranded. Not available from boxscore — always 0; reserved for future play-by-play enrichment. */
  inheritedRunnersStranded: number;
  /** Inherited runners who scored. Not available from boxscore — always 0; reserved for future play-by-play enrichment. */
  inheritedRunnersScored: number;
  interpretation: PitcherInterpretation;
}

// ─── 6. Aggregated Output ─────────────────────────────────────────────────────

export interface GameDeepDive {
  situationalHitting: [TeamSituationalHitting, TeamSituationalHitting];   // [away, home]
  pitchingBreakdown: [TeamPitchingBreakdown, TeamPitchingBreakdown];
  advancedTeamStats: [TeamAdvancedStats, TeamAdvancedStats];
  missedOpportunities: [TeamMissedOpportunities, TeamMissedOpportunities];
  /**
   * On-demand player lookups. Lazy so callers only compute what they render.
   * Pass teamRuns (total runs scored) to compute contributionPct.
   */
  getHitterDeepDive: (player: { id: number; name: string; abbr: string; teamRuns: number }) => HitterDeepDive | null;
  getPitcherDeepDive: (player: { id: number; name: string; abbr: string }) => PitcherDeepDive | null;
}
