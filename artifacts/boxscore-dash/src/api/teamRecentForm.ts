/**
 * teamRecentForm.ts
 *
 * Computes true last-10 run differential and form for all MLB teams from
 * actual completed game results, using a single bulk schedule fetch.
 *
 * Strategy:
 *  - One API call: GET /schedule for the last 45 days, all game types (R, S)
 *  - Parse every Final game, group results by teamId
 *  - Sort each team's games most-recent first, take up to 10
 *  - Compute wins, losses, run differential, and streak from actual scores
 *  - Cache in sessionStorage (15 min) + in-memory (same-tab reuse)
 */

import { getTeam } from "./teamMap";

export interface TeamRecentForm {
  teamId: number;
  team: string;
  abbr: string;
  last10Wins: number;
  last10Losses: number;
  runDiffLast10: number;
  currentStreak: string; // "W4", "L2", "T1"
  gamesSampled: number;  // ≤ 10; may be less at start of season
  isApproximated: false; // always false — this is the real computed value
  /** Total runs scored across the sampled games (divide by gamesSampled for per-game) */
  l10RunsScored: number;
  /** Total runs allowed across the sampled games (divide by gamesSampled for per-game) */
  l10RunsAllowed: number;
}

interface GameResult {
  date: string;
  runsFor: number;
  runsAgainst: number;
}

// ─── Cache ────────────────────────────────────────────────────────────────────

const CACHE_KEY = "mlb_team_recent_form_v2";
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

// In-memory layer avoids repeated JSON.parse on the same page session
let inMemory: { data: TeamRecentForm[]; timestamp: number } | null = null;

function readCache(): TeamRecentForm[] | null {
  // In-memory hit (fastest)
  if (inMemory && Date.now() - inMemory.timestamp < CACHE_TTL_MS) {
    return inMemory.data;
  }
  // sessionStorage fallback (survives hard refreshes within the tab session)
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { timestamp, data } = JSON.parse(raw) as {
      timestamp: number;
      data: TeamRecentForm[];
    };
    if (Date.now() - timestamp > CACHE_TTL_MS) return null;
    inMemory = { data, timestamp }; // warm in-memory from storage
    return data;
  } catch {
    return null;
  }
}

function writeCache(data: TeamRecentForm[]): void {
  const entry = { timestamp: Date.now(), data };
  inMemory = entry;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    /* ignore quota / private-mode storage errors */
  }
}

// ─── Form computation ─────────────────────────────────────────────────────────

/**
 * Given a team's game results sorted most-recent first,
 * compute wins/losses/runDiff/streak over the last 10 games.
 */
function computeFormFromResults(results: GameResult[]): Omit<TeamRecentForm, "teamId" | "team" | "abbr" | "isApproximated"> {
  const sample = results.slice(0, 10);
  let wins = 0;
  let losses = 0;
  let runDiff = 0;
  let runsScored = 0;
  let runsAllowed = 0;

  for (const g of sample) {
    runsScored  += g.runsFor;
    runsAllowed += g.runsAgainst;
    runDiff += g.runsFor - g.runsAgainst;
    if (g.runsFor > g.runsAgainst) wins++;
    else if (g.runsFor < g.runsAgainst) losses++;
    // ties: count in run diff + gamesSampled but not in W/L
  }

  // Streak: walk from most-recent game, count consecutive same outcome
  const getOutcome = (g: GameResult) =>
    g.runsFor > g.runsAgainst ? "W" : g.runsFor < g.runsAgainst ? "L" : "T";

  let streakType = results.length > 0 ? getOutcome(results[0]) : "W";
  let streakCount = 0;
  for (const g of results) {
    if (getOutcome(g) === streakType) streakCount++;
    else break;
  }
  const currentStreak = `${streakType}${streakCount}`;

  return {
    last10Wins: wins,
    last10Losses: losses,
    runDiffLast10: runDiff,
    currentStreak,
    gamesSampled: sample.length,
    l10RunsScored:  runsScored,
    l10RunsAllowed: runsAllowed,
  };
}

// ─── API fetch ────────────────────────────────────────────────────────────────

function getDateString(daysAgo: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() - daysAgo * 86_400_000));
}

/**
 * Fetches all completed games for all MLB teams over the past 45 days.
 * Uses a single schedule API call — much more efficient than 30 per-team calls.
 * Includes both regular season (R) and spring training (S) game types so that
 * early-season data is available even before 10 regular-season games have been played.
 */
export async function fetchAllTeamRecentForm(): Promise<TeamRecentForm[]> {
  // Return cached data if still fresh
  const cached = readCache();
  if (cached) return cached;

  const startDate = getDateString(45);
  const endDate = getDateString(0);
  const url = `https://statsapi.mlb.com/api/v1/schedule?sportId=1&startDate=${startDate}&endDate=${endDate}&gameType=R,S`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Team form schedule fetch failed: ${res.status}`);

  const data = await res.json();

  // Build per-team result lists: Map<teamId, GameResult[]>
  const teamResults = new Map<number, GameResult[]>();

  for (const date of data.dates ?? []) {
    for (const game of date.games) {
      // Only use Final games with actual scores — skip postponed, suspended, etc.
      if (game.status.abstractGameState !== "Final") continue;
      const awayScore: number | undefined = game.teams.away.score;
      const homeScore: number | undefined = game.teams.home.score;
      if (awayScore === undefined || homeScore === undefined) continue;

      const awayId: number = game.teams.away.team.id;
      const homeId: number = game.teams.home.team.id;
      const dateStr: string = date.date;

      // Record the result for both teams
      for (const [teamId, runsFor, runsAgainst] of [
        [awayId, awayScore, homeScore],
        [homeId, homeScore, awayScore],
      ] as [number, number, number][]) {
        if (!teamResults.has(teamId)) teamResults.set(teamId, []);
        teamResults.get(teamId)!.push({ date: dateStr, runsFor, runsAgainst });
      }
    }
  }

  // Sort each team's results most-recent first, compute form
  const result: TeamRecentForm[] = [];

  for (const [teamId, games] of teamResults.entries()) {
    const sorted = games.sort((a, b) => b.date.localeCompare(a.date));
    const form = computeFormFromResults(sorted);
    const info = getTeam(teamId);

    result.push({
      teamId,
      team: info.name,
      abbr: info.abbr,
      ...form,
      isApproximated: false,
    });
  }

  writeCache(result);
  return result;
}

/** Invalidate cache on demand (e.g., if we know games just completed) */
export function invalidateRecentFormCache(): void {
  inMemory = null;
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch { /* ignore */ }
}
