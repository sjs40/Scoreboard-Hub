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
}

export interface PitchingStats {
  ip: string;       // "5.0", "6.2"
  ipDecimal: number; // 5.0, 6.667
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
  note?: string;    // "(W, 3-1)", "(L, 0-1)", "(S, 4)"
}

export interface BoxscorePlayer {
  id: number;
  name: string;
  jerseyNumber?: string;
  position: string;
  batting?: BattingStats;
  pitching?: PitchingStats;
  isStarter: boolean; // first batter listed or first pitcher
  order?: number;     // batting order position (1-9)
}

export interface TeamBoxscore {
  teamId: number;
  teamName: string;
  abbr: string;
  runs: number;
  hits: number;
  errors: number;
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
  statLine: string;   // "2-4, 2 HR, 5 RBI"
  reasonLine: string; // "2 HR, 5 RBI in win"
  score: number;
}
