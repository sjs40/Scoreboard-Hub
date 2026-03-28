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
  inningNum?: number; // numeric inning for smart sorting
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
  streakCode: string; // e.g. "W4", "L2"
  /** Prorated from season run diff: Math.round(runDiff / gamesPlayed * 10) */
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
