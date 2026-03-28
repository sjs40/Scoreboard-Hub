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
