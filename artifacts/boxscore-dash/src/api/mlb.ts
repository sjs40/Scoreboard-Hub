import { getTeam, DIVISION_MAP, DIVISION_ORDER } from "./teamMap";
import type { Game, Division, StandingsEntry, TeamSignalData } from "@/types";
import { computeRating, getRatingLabel } from "@/utils/ratings";

const BASE = "https://statsapi.mlb.com/api/v1";

/** Returns today's date string in ET timezone as YYYY-MM-DD */
function getTodayET(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Returns yesterday's date string in ET timezone as YYYY-MM-DD */
function getYesterdayET(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() - 86_400_000));
}

function formatGameTime(utcDate: string): string {
  return new Date(utcDate).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone: "America/New_York",
  });
}

/** Shared game-fetcher for any date string (YYYY-MM-DD) */
async function fetchGamesForDate(date: string): Promise<Game[]> {
  const res = await fetch(
    `${BASE}/schedule?sportId=1&hydrate=linescore&date=${date}`
  );
  if (!res.ok) throw new Error(`MLB schedule fetch failed: ${res.status}`);

  const data = await res.json();
  const dates: Array<{ games: MLBGame[] }> = data.dates ?? [];
  if (dates.length === 0) return [];

  return dates[0].games.map((g) => {
    const awayTeam = getTeam(g.teams.away.team.id);
    const homeTeam = getTeam(g.teams.home.team.id);
    const state = g.status.abstractGameState;
    const ls = g.linescore;

    let status: Game["status"] = "scheduled";
    if (state === "Live") status = "live";
    else if (state === "Final") status = "final";

    let inning: string | undefined;
    let inningNum: number | undefined;
    if (ls) {
      inningNum = ls.currentInning;
      if (status === "live") {
        const half = ls.isTopInning ? "Top" : "Bot";
        inning = `${half} ${ls.currentInningOrdinal}`;
      }
    }

    const hasScore = g.teams.away.score !== undefined;

    return {
      id: String(g.gamePk),
      awayTeam: awayTeam.name,
      awayTeamAbbr: awayTeam.abbr,
      homeTeam: homeTeam.name,
      homeTeamAbbr: homeTeam.abbr,
      startTime: formatGameTime(g.gameDate),
      status,
      awayScore: hasScore ? g.teams.away.score : undefined,
      homeScore: hasScore ? g.teams.home.score : undefined,
      inning,
      inningNum,
    };
  });
}

export async function fetchTodayGames(): Promise<Game[]> {
  return fetchGamesForDate(getTodayET());
}

export async function fetchYesterdayGames(): Promise<Game[]> {
  return fetchGamesForDate(getYesterdayET());
}

export async function fetchStandings(): Promise<Division[]> {
  const season = new Date().getFullYear();
  const res = await fetch(
    `${BASE}/standings?leagueId=103,104&season=${season}&standingsTypes=regularSeason`
  );
  if (!res.ok) throw new Error(`MLB standings fetch failed: ${res.status}`);

  const data = await res.json();
  const records: MLBStandingsRecord[] = data.records ?? [];

  const divMap: Record<number, StandingsEntry[]> = {};

  for (const record of records) {
    const divId = record.division.id;
    const entries: StandingsEntry[] = record.teamRecords.map((tr) => {
      const team = getTeam(tr.team.id);
      return {
        team: team.name,
        abbr: team.abbr,
        wins: tr.leagueRecord.wins,
        losses: tr.leagueRecord.losses,
        gamesBack: tr.gamesBack === "-" ? "-" : parseFloat(tr.gamesBack),
      };
    });
    divMap[divId] = entries;
  }

  return DIVISION_ORDER.filter((id) => divMap[id]).map((id) => ({
    name: DIVISION_MAP[id],
    teams: divMap[id],
  }));
}

/**
 * Fetches standings and transforms each team record into signal data.
 * Run differential over last 10 is approximated by prorating the season
 * run differential: Math.round(seasonRunDiff / gamesPlayed * 10).
 * This is the best estimate available from the public MLB Stats API
 * without making 30 separate per-team game-log requests.
 */
export async function fetchTeamSignalData(): Promise<TeamSignalData[]> {
  const season = new Date().getFullYear();
  const res = await fetch(
    `${BASE}/standings?leagueId=103,104&season=${season}&standingsTypes=regularSeason`
  );
  if (!res.ok) throw new Error(`MLB standings fetch failed: ${res.status}`);

  const data = await res.json();
  const records: MLBStandingsRecord[] = data.records ?? [];
  const result: TeamSignalData[] = [];

  for (const record of records) {
    for (const tr of record.teamRecords) {
      const team = getTeam(tr.team.id);

      const lastTen = tr.records.splitRecords.find((r) => r.type === "lastTen");
      const last10Wins = lastTen?.wins ?? 5;
      const last10Losses = lastTen?.losses ?? 5;

      // Prorate season run differential to a last-10 estimate
      const gp = tr.gamesPlayed || 1;
      const runDiffLast10 = Math.round((tr.runDifferential / gp) * 10);

      const rating = computeRating(last10Wins, runDiffLast10);
      const ratingLabel = getRatingLabel(rating);

      result.push({
        teamId: tr.team.id,
        team: team.name,
        abbr: team.abbr,
        last10Wins,
        last10Losses,
        streakCode: tr.streak?.streakCode ?? "W0",
        runDiffLast10,
        rating,
        ratingLabel,
      });
    }
  }

  return result;
}

// ─── MLB API shape types ─────────────────────────────────────────────────────

interface MLBGame {
  gamePk: number;
  gameDate: string;
  status: { abstractGameState: string };
  teams: {
    away: { team: { id: number; name: string }; score?: number };
    home: { team: { id: number; name: string }; score?: number };
  };
  linescore?: {
    currentInning: number;
    currentInningOrdinal: string;
    isTopInning: boolean;
  };
}

interface MLBStandingsRecord {
  division: { id: number };
  teamRecords: Array<{
    team: { id: number; name: string };
    leagueRecord: { wins: number; losses: number };
    gamesBack: string;
    gamesPlayed: number;
    runDifferential: number;
    streak?: { streakCode: string };
    records: {
      splitRecords: Array<{ type: string; wins: number; losses: number }>;
    };
  }>;
}
