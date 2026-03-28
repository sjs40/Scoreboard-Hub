export interface TeamInfo {
  abbr: string;
  name: string;
  divisionId: number;
  leagueId: number;
}

export const TEAM_MAP: Record<number, TeamInfo> = {
  108: { abbr: "LAA", name: "Los Angeles Angels",    divisionId: 200, leagueId: 103 },
  109: { abbr: "ARI", name: "Arizona Diamondbacks",  divisionId: 203, leagueId: 104 },
  110: { abbr: "BAL", name: "Baltimore Orioles",     divisionId: 201, leagueId: 103 },
  111: { abbr: "BOS", name: "Boston Red Sox",        divisionId: 201, leagueId: 103 },
  112: { abbr: "CHC", name: "Chicago Cubs",          divisionId: 205, leagueId: 104 },
  113: { abbr: "CIN", name: "Cincinnati Reds",       divisionId: 205, leagueId: 104 },
  114: { abbr: "CLE", name: "Cleveland Guardians",   divisionId: 202, leagueId: 103 },
  115: { abbr: "COL", name: "Colorado Rockies",      divisionId: 203, leagueId: 104 },
  116: { abbr: "DET", name: "Detroit Tigers",        divisionId: 202, leagueId: 103 },
  117: { abbr: "HOU", name: "Houston Astros",        divisionId: 200, leagueId: 103 },
  118: { abbr: "KC",  name: "Kansas City Royals",    divisionId: 202, leagueId: 103 },
  119: { abbr: "LAD", name: "Los Angeles Dodgers",   divisionId: 203, leagueId: 104 },
  120: { abbr: "WSH", name: "Washington Nationals",  divisionId: 204, leagueId: 104 },
  121: { abbr: "NYM", name: "New York Mets",         divisionId: 204, leagueId: 104 },
  133: { abbr: "ATH", name: "Athletics",             divisionId: 200, leagueId: 103 },
  134: { abbr: "PIT", name: "Pittsburgh Pirates",    divisionId: 205, leagueId: 104 },
  135: { abbr: "SD",  name: "San Diego Padres",      divisionId: 203, leagueId: 104 },
  136: { abbr: "SEA", name: "Seattle Mariners",      divisionId: 200, leagueId: 103 },
  137: { abbr: "SF",  name: "San Francisco Giants",  divisionId: 203, leagueId: 104 },
  138: { abbr: "STL", name: "St. Louis Cardinals",   divisionId: 205, leagueId: 104 },
  139: { abbr: "TB",  name: "Tampa Bay Rays",        divisionId: 201, leagueId: 103 },
  140: { abbr: "TEX", name: "Texas Rangers",         divisionId: 200, leagueId: 103 },
  141: { abbr: "TOR", name: "Toronto Blue Jays",     divisionId: 201, leagueId: 103 },
  142: { abbr: "MIN", name: "Minnesota Twins",       divisionId: 202, leagueId: 103 },
  143: { abbr: "PHI", name: "Philadelphia Phillies", divisionId: 204, leagueId: 104 },
  144: { abbr: "ATL", name: "Atlanta Braves",        divisionId: 204, leagueId: 104 },
  145: { abbr: "CWS", name: "Chicago White Sox",     divisionId: 202, leagueId: 103 },
  146: { abbr: "MIA", name: "Miami Marlins",         divisionId: 204, leagueId: 104 },
  147: { abbr: "NYY", name: "New York Yankees",      divisionId: 201, leagueId: 103 },
  158: { abbr: "MIL", name: "Milwaukee Brewers",     divisionId: 205, leagueId: 104 },
};

export const DIVISION_MAP: Record<number, string> = {
  201: "AL East",
  202: "AL Central",
  200: "AL West",
  204: "NL East",
  205: "NL Central",
  203: "NL West",
};

export const DIVISION_ORDER = [201, 202, 200, 204, 205, 203];

export function getTeam(id: number): TeamInfo {
  return TEAM_MAP[id] ?? { abbr: "???", name: "Unknown", divisionId: 0, leagueId: 0 };
}

export const MLB_TEAM_NAMES = Object.values(TEAM_MAP).map((t) => t.name).sort();
