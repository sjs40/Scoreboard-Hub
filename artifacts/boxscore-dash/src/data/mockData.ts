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

export const MLB_TEAMS = [
  "Arizona Diamondbacks",
  "Atlanta Braves",
  "Baltimore Orioles",
  "Boston Red Sox",
  "Chicago Cubs",
  "Chicago White Sox",
  "Cincinnati Reds",
  "Cleveland Guardians",
  "Colorado Rockies",
  "Detroit Tigers",
  "Houston Astros",
  "Kansas City Royals",
  "Los Angeles Angels",
  "Los Angeles Dodgers",
  "Miami Marlins",
  "Milwaukee Brewers",
  "Minnesota Twins",
  "New York Mets",
  "New York Yankees",
  "Oakland Athletics",
  "Philadelphia Phillies",
  "Pittsburgh Pirates",
  "San Diego Padres",
  "San Francisco Giants",
  "Seattle Mariners",
  "St. Louis Cardinals",
  "Tampa Bay Rays",
  "Texas Rangers",
  "Toronto Blue Jays",
  "Washington Nationals",
];

export const TODAY_GAMES: Game[] = [
  {
    id: "1",
    awayTeam: "New York Yankees",
    awayTeamAbbr: "NYY",
    homeTeam: "Boston Red Sox",
    homeTeamAbbr: "BOS",
    startTime: "7:10 PM ET",
    status: "live",
    awayScore: 4,
    homeScore: 2,
    inning: "Bot 7th",
  },
  {
    id: "2",
    awayTeam: "Los Angeles Dodgers",
    awayTeamAbbr: "LAD",
    homeTeam: "San Francisco Giants",
    homeTeamAbbr: "SF",
    startTime: "4:05 PM ET",
    status: "live",
    awayScore: 1,
    homeScore: 3,
    inning: "Top 9th",
  },
  {
    id: "3",
    awayTeam: "Chicago Cubs",
    awayTeamAbbr: "CHC",
    homeTeam: "St. Louis Cardinals",
    homeTeamAbbr: "STL",
    startTime: "8:15 PM ET",
    status: "scheduled",
  },
  {
    id: "4",
    awayTeam: "Houston Astros",
    awayTeamAbbr: "HOU",
    homeTeam: "Texas Rangers",
    homeTeamAbbr: "TEX",
    startTime: "8:05 PM ET",
    status: "scheduled",
  },
  {
    id: "5",
    awayTeam: "Atlanta Braves",
    awayTeamAbbr: "ATL",
    homeTeam: "Philadelphia Phillies",
    homeTeamAbbr: "PHI",
    startTime: "7:05 PM ET",
    status: "scheduled",
  },
  {
    id: "6",
    awayTeam: "Seattle Mariners",
    awayTeamAbbr: "SEA",
    homeTeam: "Toronto Blue Jays",
    homeTeamAbbr: "TOR",
    startTime: "3:07 PM ET",
    status: "final",
    awayScore: 5,
    homeScore: 3,
  },
  {
    id: "7",
    awayTeam: "Cleveland Guardians",
    awayTeamAbbr: "CLE",
    homeTeam: "Detroit Tigers",
    homeTeamAbbr: "DET",
    startTime: "1:10 PM ET",
    status: "final",
    awayScore: 2,
    homeScore: 6,
  },
  {
    id: "8",
    awayTeam: "San Diego Padres",
    awayTeamAbbr: "SD",
    homeTeam: "Colorado Rockies",
    homeTeamAbbr: "COL",
    startTime: "2:10 PM ET",
    status: "final",
    awayScore: 8,
    homeScore: 4,
  },
  {
    id: "9",
    awayTeam: "Tampa Bay Rays",
    awayTeamAbbr: "TB",
    homeTeam: "Baltimore Orioles",
    homeTeamAbbr: "BAL",
    startTime: "9:40 PM ET",
    status: "scheduled",
  },
  {
    id: "10",
    awayTeam: "Minnesota Twins",
    awayTeamAbbr: "MIN",
    homeTeam: "Kansas City Royals",
    homeTeamAbbr: "KC",
    startTime: "8:10 PM ET",
    status: "scheduled",
  },
];

export const STANDINGS: Division[] = [
  {
    name: "AL East",
    teams: [
      { team: "Baltimore Orioles", abbr: "BAL", wins: 14, losses: 8, gamesBack: "-" },
      { team: "New York Yankees", abbr: "NYY", wins: 12, losses: 10, gamesBack: 2 },
      { team: "Toronto Blue Jays", abbr: "TOR", wins: 11, losses: 11, gamesBack: 3 },
      { team: "Tampa Bay Rays", abbr: "TB", wins: 10, losses: 12, gamesBack: 4 },
      { team: "Boston Red Sox", abbr: "BOS", wins: 9, losses: 13, gamesBack: 5 },
    ],
  },
  {
    name: "AL Central",
    teams: [
      { team: "Cleveland Guardians", abbr: "CLE", wins: 15, losses: 7, gamesBack: "-" },
      { team: "Minnesota Twins", abbr: "MIN", wins: 12, losses: 10, gamesBack: 3 },
      { team: "Kansas City Royals", abbr: "KC", wins: 11, losses: 11, gamesBack: 4 },
      { team: "Detroit Tigers", abbr: "DET", wins: 10, losses: 12, gamesBack: 5 },
      { team: "Chicago White Sox", abbr: "CWS", wins: 5, losses: 17, gamesBack: 10 },
    ],
  },
  {
    name: "AL West",
    teams: [
      { team: "Houston Astros", abbr: "HOU", wins: 13, losses: 9, gamesBack: "-" },
      { team: "Texas Rangers", abbr: "TEX", wins: 12, losses: 10, gamesBack: 1 },
      { team: "Seattle Mariners", abbr: "SEA", wins: 11, losses: 11, gamesBack: 2 },
      { team: "Los Angeles Angels", abbr: "LAA", wins: 8, losses: 14, gamesBack: 5 },
      { team: "Oakland Athletics", abbr: "OAK", wins: 6, losses: 16, gamesBack: 7 },
    ],
  },
  {
    name: "NL East",
    teams: [
      { team: "Atlanta Braves", abbr: "ATL", wins: 16, losses: 6, gamesBack: "-" },
      { team: "Philadelphia Phillies", abbr: "PHI", wins: 13, losses: 9, gamesBack: 3 },
      { team: "New York Mets", abbr: "NYM", wins: 11, losses: 11, gamesBack: 5 },
      { team: "Miami Marlins", abbr: "MIA", wins: 8, losses: 14, gamesBack: 8 },
      { team: "Washington Nationals", abbr: "WSH", wins: 7, losses: 15, gamesBack: 9 },
    ],
  },
  {
    name: "NL Central",
    teams: [
      { team: "Milwaukee Brewers", abbr: "MIL", wins: 14, losses: 8, gamesBack: "-" },
      { team: "Chicago Cubs", abbr: "CHC", wins: 13, losses: 9, gamesBack: 1 },
      { team: "St. Louis Cardinals", abbr: "STL", wins: 11, losses: 11, gamesBack: 3 },
      { team: "Pittsburgh Pirates", abbr: "PIT", wins: 9, losses: 13, gamesBack: 5 },
      { team: "Cincinnati Reds", abbr: "CIN", wins: 7, losses: 15, gamesBack: 7 },
    ],
  },
  {
    name: "NL West",
    teams: [
      { team: "Los Angeles Dodgers", abbr: "LAD", wins: 17, losses: 5, gamesBack: "-" },
      { team: "San Diego Padres", abbr: "SD", wins: 13, losses: 9, gamesBack: 4 },
      { team: "San Francisco Giants", abbr: "SF", wins: 11, losses: 11, gamesBack: 6 },
      { team: "Arizona Diamondbacks", abbr: "ARI", wins: 10, losses: 12, gamesBack: 7 },
      { team: "Colorado Rockies", abbr: "COL", wins: 4, losses: 18, gamesBack: 13 },
    ],
  },
];
