/**
 * preview/fetch.ts
 *
 * Data fetching for the preview model.
 * Separates all network I/O from computation.
 *
 * Key design decisions:
 *  - Reuses existing fetchAllTeamRecentForm() (cached, efficient)
 *  - Adds a new standings fetch for season-level run diff per team
 *  - Adds a schedule fetch with probablePitcher hydration
 *  - All failures are caught and surfaced as explicit fallbacks, never silently swallowed
 */

import { fetchAllTeamRecentForm } from "@/api/teamRecentForm";
import { getTeam } from "@/api/teamMap";
import type { TeamRecentForm } from "@/api/teamRecentForm";
import type { TeamSeasonRecord, PreviewPitcher } from "./types";
import { NO_PROBABLE_PITCHER } from "./types";

const BASE = "https://statsapi.mlb.com/api/v1";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Format a UTC game date string to a readable ET time for display. */
export function formatPreviewGameTime(utcDate: string): string {
  return new Date(utcDate).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone: "America/New_York",
  });
}

/** Return today's date in ET as YYYY-MM-DD. */
function getTodayET(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// ─── Season records ──────────────────────────────────────────────────────────

/**
 * Fetch season run differential and games played for all MLB teams.
 * Returns a Map<teamId, TeamSeasonRecord> for fast lookup.
 *
 * Source: MLB standings API — the only endpoint that reliably provides
 * runDifferential at the team level in a single call.
 */
export async function fetchSeasonRecords(): Promise<Map<number, TeamSeasonRecord>> {
  const season = new Date().getFullYear();
  const res = await fetch(
    `${BASE}/standings?leagueId=103,104&season=${season}&standingsTypes=regularSeason`
  );
  if (!res.ok) throw new Error(`Standings fetch failed: ${res.status}`);

  const data = await res.json();
  const map = new Map<number, TeamSeasonRecord>();

  for (const record of data.records ?? []) {
    for (const tr of record.teamRecords ?? []) {
      map.set(tr.team.id, {
        teamId: tr.team.id,
        gamesPlayed: tr.gamesPlayed ?? 0,
        runDifferential: tr.runDifferential ?? 0,
      });
    }
  }

  return map;
}

// ─── Recent form ─────────────────────────────────────────────────────────────

/**
 * Wraps fetchAllTeamRecentForm() in a try/catch so callers get an empty
 * Map on failure rather than a thrown error (preview still works, just with
 * season-only data and explicit fallback notes).
 */
export async function fetchRecentFormSafe(): Promise<Map<number, TeamRecentForm>> {
  try {
    const forms = await fetchAllTeamRecentForm();
    return new Map(forms.map((f) => [f.teamId, f]));
  } catch (err) {
    // FALLBACK: recent form unavailable — season data only will be used
    console.warn("[Preview] Recent form fetch failed, falling back to season data:", err);
    return new Map();
  }
}

// ─── Probable pitchers ────────────────────────────────────────────────────────

/**
 * Parse a probable pitcher object from the MLB schedule API response.
 *
 * The MLB schedule API with hydrate=probablePitcher returns basic pitcher info.
 * Season stats are NOT included in this hydration level — they require a
 * separate per-pitcher stats call. For v1, we use what's available and
 * mark pitcher stats as null when absent.
 *
 * FUTURE: Add hydrate=probablePitcher(stats(group=pitching)) to get ERA/WHIP
 * directly if the MLB API starts supporting it reliably.
 */
function parseProbablePitcher(raw: MLBProbablePitcher | null | undefined): PreviewPitcher | null {
  if (!raw || !raw.id) return null;

  // Extract season stats if they came back with the hydration (often they do
  // include a stats array when the API returns richer pitcher objects).
  const pitchingStats = extractPitchingStats(raw);

  return {
    id: raw.id,
    fullName: raw.fullName ?? "Unknown",
    era: pitchingStats?.era ?? null,
    wins: pitchingStats?.wins ?? null,
    losses: pitchingStats?.losses ?? null,
    inningsPitchedDecimal: pitchingStats?.ipDecimal ?? null,
    k9: pitchingStats?.k9 ?? null,
    whip: pitchingStats?.whip ?? null,
    note: raw.note ?? null,
    dataSource: "api",
  };
}

/**
 * Attempt to extract pitching stats from the nested MLB API pitcher response.
 * The structure varies — the API sometimes embeds stats, sometimes doesn't.
 * We try both common shapes and return null if neither is found.
 */
function extractPitchingStats(raw: MLBProbablePitcher): {
  era: number | null;
  wins: number | null;
  losses: number | null;
  ipDecimal: number | null;
  k9: number | null;
  whip: number | null;
} | null {
  // Shape 1: pitcher.stats is an array of stat groups
  const statsArray = raw.stats as unknown as Array<{
    type: { displayName: string };
    group: { displayName: string };
    stats: Record<string, unknown>;
  }> | undefined;

  if (Array.isArray(statsArray)) {
    const pitchingGroup = statsArray.find(
      (s) =>
        s.group?.displayName === "pitching" &&
        (s.type?.displayName === "season" || s.type?.displayName === "statsSingleSeason")
    );
    if (pitchingGroup?.stats) {
      return parsePitchingStatsObject(pitchingGroup.stats);
    }
  }

  // Shape 2: pitcher has a direct seasonStats or stats field at the top level
  const direct = (raw as unknown as Record<string, unknown>).seasonStats as Record<string, unknown> | undefined;
  if (direct) {
    return parsePitchingStatsObject(direct);
  }

  // No stats available — this is normal for pitchers announced without stats
  return null;
}

function parsePitchingStatsObject(stats: Record<string, unknown>): {
  era: number | null;
  wins: number | null;
  losses: number | null;
  ipDecimal: number | null;
  k9: number | null;
  whip: number | null;
} {
  const era    = stats.era    !== undefined ? parseFloat(String(stats.era))    : null;
  const wins   = stats.wins   !== undefined ? Number(stats.wins)               : null;
  const losses = stats.losses !== undefined ? Number(stats.losses)             : null;
  const ip     = stats.inningsPitched !== undefined ? String(stats.inningsPitched) : null;
  const k      = stats.strikeOuts     !== undefined ? Number(stats.strikeOuts)     : null;
  const bb     = stats.baseOnBalls    !== undefined ? Number(stats.baseOnBalls)    : null;
  const h      = stats.hits           !== undefined ? Number(stats.hits)            : null;

  // Parse IP string "123.2" → decimal (123 + 2/3 = 123.667)
  let ipDecimal: number | null = null;
  if (ip) {
    const [whole, thirds] = ip.split(".").map(Number);
    ipDecimal = (whole ?? 0) + ((thirds ?? 0) / 3);
  }

  // K/9 proxy: (K / IP) * 9
  const k9 = k !== null && ipDecimal !== null && ipDecimal > 0
    ? parseFloat(((k / ipDecimal) * 9).toFixed(1))
    : null;

  // WHIP: (BB + H) / IP
  const whip = bb !== null && h !== null && ipDecimal !== null && ipDecimal > 0
    ? parseFloat(((bb + h) / ipDecimal).toFixed(2))
    : null;

  return {
    era: era !== null && !isNaN(era) ? era : null,
    wins,
    losses,
    ipDecimal,
    k9,
    whip,
  };
}

// ─── Scheduled games fetch ────────────────────────────────────────────────────

/** Raw game shape from the MLB schedule API response. */
interface MLBScheduledGame {
  gamePk: number;
  gameDate: string;
  status: { abstractGameState: string };
  teams: {
    away: {
      team: { id: number; name: string };
      probablePitcher?: MLBProbablePitcher;
    };
    home: {
      team: { id: number; name: string };
      probablePitcher?: MLBProbablePitcher;
    };
  };
  venue?: { name: string };
}

interface MLBProbablePitcher {
  id: number;
  fullName?: string;
  note?: string;
  stats?: unknown;
  // May appear as a direct field when the API returns fuller hydration
  seasonStats?: Record<string, unknown>;
}

/**
 * Scheduled game data as returned by this fetch layer.
 * Keeps fetching and model concerns separate — no TrueTeamStrength here.
 */
export interface ScheduledGameRaw {
  gamePk: number;
  gameDate: string;     // raw UTC ISO string
  homeTeamId: number;
  awayTeamId: number;
  homeTeamName: string;
  awayTeamName: string;
  homeTeamAbbr: string;
  awayTeamAbbr: string;
  venueName: string | null;
  homeProbablePitcher: PreviewPitcher | null;
  awayProbablePitcher: PreviewPitcher | null;
}

/**
 * Fetch today's scheduled (upcoming) games with probable pitchers.
 *
 * Uses hydrate=probablePitcher which is the most reliable hydration level.
 * Filters to games whose abstractGameState is "Preview" (not yet started).
 * If the API doesn't provide pitcher stats in this hydration level, those
 * fields will be null — this is expected and handled downstream.
 *
 * @param date Optional YYYY-MM-DD string — defaults to today ET.
 */
export async function fetchScheduledGamesRaw(date?: string): Promise<ScheduledGameRaw[]> {
  const d = date ?? getTodayET();
  const res = await fetch(
    `${BASE}/schedule?sportId=1&date=${d}&hydrate=probablePitcher(note)`
  );
  if (!res.ok) throw new Error(`Schedule fetch failed: ${res.status}`);

  const data = await res.json();
  const dates: Array<{ games: MLBScheduledGame[] }> = data.dates ?? [];
  if (dates.length === 0) return [];

  const results: ScheduledGameRaw[] = [];

  for (const g of dates[0].games) {
    // Only include games that haven't started yet (Preview state)
    if (g.status.abstractGameState !== "Preview") continue;

    const homeInfo = getTeam(g.teams.home.team.id);
    const awayInfo = getTeam(g.teams.away.team.id);

    results.push({
      gamePk: g.gamePk,
      gameDate: g.gameDate,
      homeTeamId: g.teams.home.team.id,
      awayTeamId: g.teams.away.team.id,
      homeTeamName: homeInfo.name,
      awayTeamName: awayInfo.name,
      homeTeamAbbr: homeInfo.abbr,
      awayTeamAbbr: awayInfo.abbr,
      venueName: g.venue?.name ?? null,
      homeProbablePitcher: parseProbablePitcher(g.teams.home.probablePitcher) ??
        // FALLBACK: no pitcher announced — return the explicit TBD sentinel
        (g.teams.home.probablePitcher === undefined ? null : NO_PROBABLE_PITCHER),
      awayProbablePitcher: parseProbablePitcher(g.teams.away.probablePitcher) ??
        (g.teams.away.probablePitcher === undefined ? null : NO_PROBABLE_PITCHER),
    });
  }

  return results;
}
