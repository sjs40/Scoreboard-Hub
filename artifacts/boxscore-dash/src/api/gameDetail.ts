import { getTeam } from "./teamMap";
import type {
  GameBoxscore,
  TeamBoxscore,
  BoxscorePlayer,
  BattingStats,
  PitchingStats,
  LinescoreData,
  GameStatus,
  Play,
} from "@/types";

const BASE = "https://statsapi.mlb.com/api/v1";

/** Parse "5.2" innings pitched string to decimal (5.2 → 5.667) */
export function parseIP(ip: string): number {
  const [whole, thirds] = ip.split(".").map(Number);
  return (whole ?? 0) + ((thirds ?? 0) / 3);
}

function parseBatting(raw: Record<string, number> | undefined): BattingStats | undefined {
  if (!raw || raw.atBats === undefined) return undefined;
  return {
    ab: raw.atBats ?? 0,
    h: raw.hits ?? 0,
    hr: raw.homeRuns ?? 0,
    rbi: raw.rbi ?? 0,
    bb: raw.baseOnBalls ?? 0,
    doubles: raw.doubles ?? 0,
    triples: raw.triples ?? 0,
    runs: raw.runs ?? 0,
    k: raw.strikeOuts ?? 0,
    totalBases: raw.totalBases ?? 0,
    stolenBases: raw.stolenBases ?? 0,
    lob: raw.leftOnBase ?? 0,
  };
}

function parsePitching(raw: Record<string, unknown> | undefined): PitchingStats | undefined {
  if (!raw || !raw.inningsPitched) return undefined;
  const ip = String(raw.inningsPitched);
  return {
    ip,
    ipDecimal: parseIP(ip),
    er: Number(raw.earnedRuns ?? 0),
    r: Number(raw.runs ?? 0),
    k: Number(raw.strikeOuts ?? 0),
    bb: Number(raw.baseOnBalls ?? 0),
    h: Number(raw.hits ?? 0),
    hr: Number(raw.homeRuns ?? 0),
    wins: Number(raw.wins ?? 0),
    losses: Number(raw.losses ?? 0),
    saves: Number(raw.saves ?? 0),
    holds: Number(raw.holds ?? 0),
    pitches: Number(raw.numberOfPitches ?? 0),
    strikes: Number(raw.strikes ?? 0),
    note: typeof raw.note === "string" && raw.note ? raw.note : undefined,
  };
}

/**
 * Parse RISP from the boxscore info section.
 * The info section contains text like "Team RISP:1-for-6."
 */
function parseRISP(
  info: Array<{ title?: string; fieldList?: Array<{ label?: string; value?: string }> }>
): { hits: number; ab: number } {
  for (const section of info ?? []) {
    for (const field of section.fieldList ?? []) {
      if (field.label === "Team RISP" && field.value) {
        const m = field.value.match(/(\d+)-for-(\d+)/);
        if (m) return { hits: Number(m[1]), ab: Number(m[2]) };
      }
    }
  }
  return { hits: 0, ab: 0 };
}

function buildTeam(
  rawTeam: Record<string, unknown>,
  batterIds: number[],
  pitcherIds: number[]
): TeamBoxscore {
  const teamId = (rawTeam.team as { id: number })?.id ?? 0;
  const info = getTeam(teamId);
  const teamStats = (rawTeam.teamStats as {
    batting: Record<string, number>;
    fielding: Record<string, number>;
  }) ?? {};
  const players = rawTeam.players as Record<string, MLBPlayer>;
  const rawInfo = rawTeam.info as Array<{
    title?: string;
    fieldList?: Array<{ label?: string; value?: string }>;
  }> ?? [];

  const { hits: rispHits, ab: rispAB } = parseRISP(rawInfo);

  const batters: BoxscorePlayer[] = batterIds
    .map((id, idx) => {
      const p = players[`ID${id}`];
      if (!p) return null;
      const batting = parseBatting(p.stats?.batting as Record<string, number> | undefined);
      return {
        id,
        name: p.person?.fullName ?? "Unknown",
        jerseyNumber: p.jerseyNumber,
        position: p.position?.abbreviation ?? "?",
        batting,
        isStarter: idx < 9,
        order: idx + 1,
      };
    })
    .filter(Boolean) as BoxscorePlayer[];

  const pitchers: BoxscorePlayer[] = pitcherIds
    .map((id, idx) => {
      const p = players[`ID${id}`];
      if (!p) return null;
      const pitching = parsePitching(p.stats?.pitching as Record<string, unknown> | undefined);
      return {
        id,
        name: p.person?.fullName ?? "Unknown",
        jerseyNumber: p.jerseyNumber,
        position: "P",
        pitching,
        isStarter: idx === 0,
      };
    })
    .filter(Boolean) as BoxscorePlayer[];

  return {
    teamId,
    teamName: info.name,
    abbr: info.abbr,
    runs: teamStats.batting?.runs ?? 0,
    hits: teamStats.batting?.hits ?? 0,
    errors: teamStats.fielding?.errors ?? 0,
    lob: teamStats.batting?.leftOnBase ?? 0,
    rispHits,
    rispAB,
    batters,
    pitchers,
  };
}

export async function fetchBoxscore(gamePk: string | number): Promise<GameBoxscore> {
  const [boxRes, lsRes] = await Promise.all([
    fetch(`${BASE}/game/${gamePk}/boxscore`),
    fetch(`${BASE}/game/${gamePk}/linescore`),
  ]);

  if (!boxRes.ok) throw new Error(`Boxscore fetch failed: ${boxRes.status}`);
  const box = await boxRes.json();

  let linescore: LinescoreData | null = null;
  if (lsRes.ok) {
    const ls = await lsRes.json();
    linescore = {
      innings: (ls.innings ?? []).map((inn: MLBInning) => ({
        num: inn.num,
        ordinalNum: inn.ordinalNum,
        away: { runs: inn.away?.runs },
        home: { runs: inn.home?.runs },
      })),
      away: {
        runs: ls.teams?.away?.runs ?? 0,
        hits: ls.teams?.away?.hits ?? 0,
        errors: ls.teams?.away?.errors ?? 0,
      },
      home: {
        runs: ls.teams?.home?.runs ?? 0,
        hits: ls.teams?.home?.hits ?? 0,
        errors: ls.teams?.home?.errors ?? 0,
      },
      currentInning: ls.currentInning,
      isTopInning: ls.isTopInning,
    };
  }

  const away = buildTeam(box.teams.away, box.teams.away.batters ?? [], box.teams.away.pitchers ?? []);
  const home = buildTeam(box.teams.home, box.teams.home.batters ?? [], box.teams.home.pitchers ?? []);

  const hasScores = away.runs !== undefined && home.runs !== undefined;
  const status: GameStatus = hasScores ? "final" : "scheduled";

  return { gamePk: Number(gamePk), away, home, linescore, status };
}

/**
 * Fetch play-by-play data for a game.
 * Returns all plays including scoring plays, events, and runner movements.
 * Returns empty array on failure so callers can degrade gracefully.
 */
export async function fetchPlayByPlay(gamePk: string | number): Promise<Play[]> {
  try {
    const res = await fetch(`${BASE}/game/${gamePk}/playByPlay`);
    if (!res.ok) return [];
    const data = await res.json();
    // Map raw MLB API plays to our typed Play shape
    return (data.allPlays ?? []).map((p: MLBPlay) => ({
      about: {
        atBatIndex: p.about?.atBatIndex ?? 0,
        inning: p.about?.inning ?? 0,
        halfInning: p.about?.halfInning ?? "top",
        isTopInning: p.about?.isTopInning ?? true,
        isScoringPlay: p.about?.isScoringPlay ?? false,
      },
      result: {
        event: p.result?.event ?? "",
        description: p.result?.description ?? "",
        rbi: p.result?.rbi ?? 0,
        awayScore: p.result?.awayScore ?? 0,
        homeScore: p.result?.homeScore ?? 0,
      },
      // count.outs = outs AFTER this play (for non-out plays = pre-play outs)
      count: { outs: p.count?.outs ?? 0 },
      matchup: {
        batter: {
          id: p.matchup?.batter?.id ?? 0,
          fullName: p.matchup?.batter?.fullName ?? "",
        },
        pitcher: {
          id: p.matchup?.pitcher?.id ?? 0,
          fullName: p.matchup?.pitcher?.fullName ?? "",
        },
        postOnFirst:  p.matchup?.postOnFirst  ? { id: p.matchup.postOnFirst.id  ?? 0, fullName: p.matchup.postOnFirst.fullName  ?? "" } : null,
        postOnSecond: p.matchup?.postOnSecond ? { id: p.matchup.postOnSecond.id ?? 0, fullName: p.matchup.postOnSecond.fullName ?? "" } : null,
        postOnThird:  p.matchup?.postOnThird  ? { id: p.matchup.postOnThird.id  ?? 0, fullName: p.matchup.postOnThird.fullName  ?? "" } : null,
      },
      runners: (p.runners ?? []).map((r: MLBRunner) => ({
        movement: {
          start: r.movement?.start ?? null,
          end: r.movement?.end ?? null,
          isOut: r.movement?.isOut ?? false,
        },
        details: {
          runner: {
            id: r.details?.runner?.id ?? 0,
            fullName: r.details?.runner?.fullName ?? "",
          },
          event: r.details?.event ?? "",
        },
      })),
    }));
  } catch {
    // Graceful degradation — play-by-play is optional for the interpretation engine
    return [];
  }
}

/**
 * Fetch boxscores for multiple games in parallel (capped at 6 to be safe).
 * Used by the spotlight system.
 */
export async function fetchMultipleBoxscores(gamePks: string[]): Promise<GameBoxscore[]> {
  const limited = gamePks.slice(0, 6);
  const results = await Promise.allSettled(limited.map(fetchBoxscore));
  return results
    .filter((r): r is PromiseFulfilledResult<GameBoxscore> => r.status === "fulfilled")
    .map((r) => r.value);
}

// ─── MLB API raw shapes ───────────────────────────────────────────────────────

interface MLBPlayer {
  person?: { fullName?: string };
  jerseyNumber?: string;
  position?: { abbreviation?: string };
  stats?: {
    batting?: Record<string, number>;
    pitching?: Record<string, unknown>;
  };
}

interface MLBInning {
  num: number;
  ordinalNum: string;
  away?: { runs?: number };
  home?: { runs?: number };
}

interface MLBPlay {
  about?: {
    atBatIndex?: number;
    inning?: number;
    halfInning?: "top" | "bottom";
    isTopInning?: boolean;
    isScoringPlay?: boolean;
  };
  /** Out count AFTER the play resolves (0–3). */
  count?: { balls?: number; strikes?: number; outs?: number };
  result?: {
    event?: string;
    description?: string;
    rbi?: number;
    awayScore?: number;
    homeScore?: number;
  };
  matchup?: {
    batter?: { id?: number; fullName?: string };
    pitcher?: { id?: number; fullName?: string };
    /** Base occupancy AFTER the play resolves. */
    postOnFirst?:  { id?: number; fullName?: string } | null;
    postOnSecond?: { id?: number; fullName?: string } | null;
    postOnThird?:  { id?: number; fullName?: string } | null;
  };
  runners?: MLBRunner[];
}

interface MLBRunner {
  movement?: { start?: string | null; end?: string | null; isOut?: boolean };
  details?: {
    runner?: { id?: number; fullName?: string };
    event?: string;
  };
}
