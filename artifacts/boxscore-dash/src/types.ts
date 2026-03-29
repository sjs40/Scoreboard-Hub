export type GameStatus = "live" | "scheduled" | "final";

export interface Game {
  id: string;
  awayTeam: string;
  awayTeamAbbr: string;
  homeTeam: string;
  homeTeamAbbr: string;
  startTime: string;
  status: GameStatus;
  awayScore?: number;
  homeScore?: number;
  inning?: string;
  inningNum?: number;
}

export interface StandingsEntry {
  team: string;
  abbr: string;
  wins: number;
  losses: number;
  gamesBack: number | "-";
}

export interface Division {
  name: string;
  teams: StandingsEntry[];
}

export interface TeamSignalData {
  teamId: number;
  team: string;
  abbr: string;
  last10Wins: number;
  last10Losses: number;
  streakCode: string;
  runDiffLast10: number;
  rating: number;
  ratingLabel: string;
  /** Actual number of games sampled (≤10, may be less early in season) */
  gamesSampled: number;
  /** True when built from real game-log data; false = season prorated fallback */
  isApproximated: boolean;
}

export type HotSignal = "Very Hot" | "Hot";
export type ColdSignal = "Sliding" | "Cold";
export type WatchlistAlertType = "Buy Low Candidate" | "Overheated" | "Close Watch";

export interface WatchlistAlert {
  team: string;
  abbr: string;
  alertType: WatchlistAlertType;
  explanation: string;
}

// ─── Game Detail / Boxscore ───────────────────────────────────────────────────

export interface BattingStats {
  ab: number;
  h: number;
  hr: number;
  rbi: number;
  bb: number;
  doubles: number;
  triples: number;
  runs: number;
  k: number;
  totalBases: number;
  stolenBases: number;
  lob: number; // individual left on base
}

export interface PitchingStats {
  ip: string;
  ipDecimal: number;
  er: number;
  r: number;
  k: number;
  bb: number;
  h: number;
  hr: number;
  wins: number;
  losses: number;
  saves: number;
  holds: number;
  pitches: number;
  strikes: number;
  note?: string;
}

export interface BoxscorePlayer {
  id: number;
  name: string;
  jerseyNumber?: string;
  position: string;
  batting?: BattingStats;
  pitching?: PitchingStats;
  isStarter: boolean;
  order?: number;
}

export interface TeamBoxscore {
  teamId: number;
  teamName: string;
  abbr: string;
  runs: number;
  hits: number;
  errors: number;
  lob: number;      // team left on base (from teamStats)
  rispHits: number; // team RISP hits (parsed from info section)
  rispAB: number;   // team RISP at-bats
  batters: BoxscorePlayer[];
  pitchers: BoxscorePlayer[];
}

export interface InningLine {
  num: number;
  ordinalNum: string;
  away: { runs?: number };
  home: { runs?: number };
}

export interface LinescoreData {
  innings: InningLine[];
  away: { runs: number; hits: number; errors: number };
  home: { runs: number; hits: number; errors: number };
  currentInning?: number;
  isTopInning?: boolean;
}

export interface GameBoxscore {
  gamePk: number;
  away: TeamBoxscore;
  home: TeamBoxscore;
  linescore: LinescoreData | null;
  status: GameStatus;
}

// ─── Play-by-Play ─────────────────────────────────────────────────────────────

export interface Play {
  about: {
    atBatIndex: number;
    inning: number;
    halfInning: "top" | "bottom";
    isTopInning: boolean;
    isScoringPlay: boolean;
  };
  result: {
    event: string;          // "Home Run", "Single", "Strikeout", "Walk", ...
    description: string;
    rbi: number;
    awayScore: number;
    homeScore: number;
  };
  matchup: {
    batter: { id: number; fullName: string };
    pitcher: { id: number; fullName: string };
    /** Who's on base AFTER this play resolves (used to compute pre-play state for next play). */
    postOnFirst:  { id: number; fullName: string } | null;
    postOnSecond: { id: number; fullName: string } | null;
    postOnThird:  { id: number; fullName: string } | null;
  };
  /** Out count AFTER this play (0–3). For non-out plays equals the pre-play out count. */
  count: { outs: number };
  runners: Array<{
    movement: { start: string | null; end: string | null; isOut: boolean };
    details: { runner: { id: number; fullName: string }; event: string };
  }>;
}

// ─── Player Spotlight ─────────────────────────────────────────────────────────

export type SpotlightBadge =
  | "Impact Bat"
  | "Power Night"
  | "Dominant Start"
  | "Lockdown Relief";

export interface SpotlightPlayer {
  id: number;
  name: string;
  teamAbbr: string;
  type: "hitter" | "pitcher";
  badge: SpotlightBadge;
  statLine: string;
  reasonLine: string;
  score: number;
}
