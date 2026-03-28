import { getTeam, DIVISION_MAP, DIVISION_ORDER } from "./teamMap";
import { fetchAllTeamRecentForm } from "./teamRecentForm";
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
 * Fetches team signal data using REAL last-10 run differential and form
 * computed from actual game results (fetchAllTeamRecentForm).
 *
 * Fallback: if the real game-log fetch fails, falls back to season-prorated
 * approximation from standings. The fallback is clearly marked in the returned
 * data via isApproximated=true and should not be treated as equivalent to real data.
 */
export async function fetchTeamSignalData(): Promise<TeamSignalData[]> {
  const season = new Date().getFullYear();

  // ── Fetch standings (needed for team list + season W/L record) ──
  const standingsRes = await fetch(
    `${BASE}/standings?leagueId=103,104&season=${season}&standingsTypes=regularSeason`
  );
  if (!standingsRes.ok) throw new Error(`MLB standings fetch failed: ${standingsRes.status}`);
  const standingsData = await standingsRes.json();
  const records: MLBStandingsRecord[] = standingsData.records ?? [];

  // ── Fetch REAL recent form (single bulk call, cached 15 min) ──
  let recentFormMap: Map<number, {
    last10Wins: number;
    last10Losses: number;
    runDiffLast10: number;
    currentStreak: string;
    gamesSampled: number;
    isApproximated: false;
  }> | null = null;

  try {
    const formData = await fetchAllTeamRecentForm();
    recentFormMap = new Map(formData.map((f) => [f.teamId, f]));

    // Debug: log a sample of real computed form so results are verifiable
    const sample = formData.slice(0, 3);
    console.log(
      "[TeamSignals] Real last-10 form sample:",
      sample.map((t) => `${t.abbr}: ${t.last10Wins}-${t.last10Losses} L${t.gamesSampled}, RD ${t.runDiffLast10 >= 0 ? "+" : ""}${t.runDiffLast10}, ${t.currentStreak}`)
    );
  } catch (err) {
    // DEGRADED MODE: real form fetch failed, will fall back to prorated approximation below
    console.warn("[TeamSignals] Real form fetch failed, using season-prorated fallback:", err);
  }

  // ── Build signal data, merging real form where available ──
  const result: TeamSignalData[] = [];

  for (const record of records) {
    for (const tr of record.teamRecords) {
      const team = getTeam(tr.team.id);
      const realForm = recentFormMap?.get(tr.team.id);

      let last10Wins: number;
      let last10Losses: number;
      let runDiffLast10: number;
      let streakCode: string;
      let gamesSampled: number;
      let isApproximated: boolean;

      if (realForm) {
        // ✓ Primary path: real computed values from actual game logs
        last10Wins = realForm.last10Wins;
        last10Losses = realForm.last10Losses;
        runDiffLast10 = realForm.runDiffLast10;
        streakCode = realForm.currentStreak;
        gamesSampled = realForm.gamesSampled;
        isApproximated = false;
      } else {
        // ✗ DEGRADED MODE FALLBACK: season-prorated approximation only
        // This is NOT equivalent to real last-10 data — use only when real fetch fails.
        const lastTen = tr.records.splitRecords.find((r) => r.type === "lastTen");
        last10Wins = lastTen?.wins ?? 5;
        last10Losses = lastTen?.losses ?? 5;
        const gp = tr.gamesPlayed || 1;
        runDiffLast10 = Math.round((tr.runDifferential / gp) * 10);
        streakCode = tr.streak?.streakCode ?? "W0";
        gamesSampled = 10; // assumed
        isApproximated = true;
      }

      const rating = computeRating(last10Wins, runDiffLast10, gamesSampled);
      const ratingLabel = getRatingLabel(rating);

      result.push({
        teamId: tr.team.id,
        team: team.name,
        abbr: team.abbr,
        last10Wins,
        last10Losses,
        streakCode,
        runDiffLast10,
        rating,
        ratingLabel,
        gamesSampled,
        isApproximated,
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
