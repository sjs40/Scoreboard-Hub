/**
 * preview/bullpen.ts
 *
 * Bullpen Strength Differential model for upcoming game previews.
 *
 * PURPOSE:
 *   Estimate each team's late-game bullpen quality and freshness
 *   heading into an upcoming game.
 *
 * DATA SOURCES:
 *   Season skill:  MLB Stats API /teams/{id}/stats — aggregate team ERA/WHIP
 *                  (includes starters — best available proxy without roster splits)
 *   Recent skill:  teamRecentForm.l10RunsAllowed (already computed in the
 *                  TrueTeamStrength layer — reused here, no extra fetch)
 *   Freshness:     MLB Stats API schedule for last 4 days with linescore hydration
 *                  → back-to-back detection, close game count, extra innings flag
 *
 * MISSING DATA / FALLBACKS:
 *   - Bullpen-only ERA: The free MLB Stats API does NOT separate bullpen ERA
 *     from starter ERA in a simple aggregate endpoint. Team ERA is used as a
 *     proxy. Confidence is marked "medium" in most cases because of this.
 *   - Per-reliever pitch counts: Would require fetching game boxscores for each
 *     game AND filtering by reliever role (IP < 2.0 heuristic). At 15 games/day
 *     this means 45+ additional API calls — not included in v1. Instead, we use
 *     game-level signals (close margin, extra innings, back-to-back) as proxies
 *     for aggregate bullpen usage.
 *   - Closer/top-reliever availability: Cannot identify the specific closer without
 *     roster + position data, which requires /teams/{id}/roster?rosterType=40Man
 *     plus per-player position filtering. Included as a placeholder note in
 *     usageNotes when freshness signals are severe.
 *   - Early season (< earlySeasonGPThreshold games): Season ERA carries very
 *     little signal. The model reduces its weight and leans on recent form.
 *
 * CONFIDENCE RULES:
 *   "high"   → season ERA available + recent form available + 3+ recent games fetched
 *   "medium" → any two of the above available
 *   "low"    → only one data source available (early season, fetch failures)
 */

import { BULLPEN_WEIGHTS, LEAGUE_AVG } from "./weights";
import type {
  TeamRecentGameResult,
  BullpenSeasonStats,
  BullpenPreviewScore,
  BullpenDifferential,
} from "./types";
import type { TeamRecentForm } from "@/api/teamRecentForm";

const BASE = "https://statsapi.mlb.com/api/v1";

// ─── Internal helpers ─────────────────────────────────────────────────────────

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Return a date N days ago as YYYY-MM-DD (in local / NY time zone). */
function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Return today as YYYY-MM-DD (ET). */
function todayET(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// ─── Fetch: team aggregate pitching stats ─────────────────────────────────────

/**
 * Fetch aggregate team pitching stats for the season.
 *
 * Uses /teams/{id}/stats?stats=season&group=pitching&gameType=R
 *
 * This endpoint returns combined stats for ALL pitchers (starters + relievers).
 * We accept this as a proxy for overall pitching quality, including bullpen,
 * because isolating bullpen-only ERA would require a per-player roster + stats
 * approach that is prohibitively expensive.
 *
 * EARLY SEASON NOTE: If gamesPlayed < earlySeasonGPThreshold, the caller
 * should reduce the season skill weight (small sample — ERA can be wildly
 * unrepresentative after 3-5 games).
 */
export async function fetchTeamBullpenStats(
  teamId: number,
  season: number,
): Promise<BullpenSeasonStats | null> {
  try {
    const res = await fetch(
      `${BASE}/teams/${teamId}/stats?stats=season&group=pitching&gameType=R&season=${season}`
    );
    if (!res.ok) return null;

    const data = await res.json();
    const splits = data.stats?.[0]?.splits ?? [];
    if (!splits.length) return null;

    // The endpoint returns a single team-level aggregate split
    const stat = splits[0].stat as Record<string, unknown>;
    const gp   = splits[0].team?.gamesPlayed ?? splits.length;

    return {
      era:        stat.era   !== undefined ? parseFloat(String(stat.era))   : null,
      whip:       stat.whip  !== undefined ? parseFloat(String(stat.whip))  : null,
      gamesPlayed: typeof gp === "number" ? gp : 0,
      saves:      stat.saves       !== undefined ? Number(stat.saves)       : null,
      blownSaves: stat.blownSaves  !== undefined ? Number(stat.blownSaves)  : null,
    };
  } catch {
    return null;
  }
}

// ─── Fetch: recent team game results ─────────────────────────────────────────

/**
 * Fetch the last N days of completed games for a team.
 *
 * Uses the schedule API with linescore hydration to determine:
 *   - Whether the team played yesterday (back-to-back signal)
 *   - How many of the last 3 games were close (margin ≤ 3 runs → heavy bullpen)
 *   - Whether any game went to extra innings (heavy bullpen game)
 *
 * PROXY NOTE: This approximates bullpen workload from game-level signals
 * rather than per-reliever pitch counts. A blowout win or loss (margin > 5)
 * suggests the top relievers were NOT needed — moderate bullpen use.
 * A 1-run finish suggests the closer and setup men were likely deployed.
 *
 * @param teamId  MLB team ID
 * @param lastDays Number of past days to look back (default 4)
 */
export async function fetchTeamRecentGames(
  teamId: number,
  lastDays = 4,
): Promise<TeamRecentGameResult[]> {
  try {
    const startDate = daysAgo(lastDays);
    const endDate   = todayET();

    const res = await fetch(
      `${BASE}/schedule?sportId=1&teamId=${teamId}&startDate=${startDate}&endDate=${endDate}&hydrate=linescore&gameType=R`
    );
    if (!res.ok) return [];

    const data = await res.json();
    const dates: Array<{
      date: string;
      games: Array<{
        status: { abstractGameState: string };
        teams: {
          home: { team: { id: number }; score?: number };
          away: { team: { id: number }; score?: number };
        };
        linescore?: {
          currentInning?: number;
          scheduledInnings?: number;
          teams?: {
            home?: { runs?: number };
            away?: { runs?: number };
          };
        };
      }>;
    }> = data.dates ?? [];

    const results: TeamRecentGameResult[] = [];

    for (const dateEntry of dates) {
      for (const g of dateEntry.games) {
        // Only include completed games
        if (g.status.abstractGameState !== "Final") continue;

        const isHome = g.teams.home.team.id === teamId;
        const ls = g.linescore;
        const homeRuns = ls?.teams?.home?.runs ?? 0;
        const awayRuns = ls?.teams?.away?.runs ?? 0;
        const runsScored  = isHome ? homeRuns : awayRuns;
        const runsAllowed = isHome ? awayRuns : homeRuns;
        const margin = Math.abs(runsScored - runsAllowed);
        const innings = ls?.currentInning ?? ls?.scheduledInnings ?? 9;
        const extraInnings = innings > 9;

        results.push({
          date: dateEntry.date,
          wasHome: isHome,
          runsScored,
          runsAllowed,
          marginOfVictory: runsScored >= runsAllowed ? margin : -margin,
          extraInnings,
          innings,
          status: "Final",
        });
      }
    }

    // Sort ascending by date so we can detect yesterday easily
    return results.sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

// ─── Pure freshness scorer ────────────────────────────────────────────────────

/**
 * Compute raw freshness score [-15, +15] and usage notes from recent game results.
 *
 * Freshness penalties:
 *   - Back-to-back (played yesterday): -5 pts
 *   - Close game (margin ≤ 3) in last 3: -3 pts each, max -9
 *   - Extra-inning game in last 3: -5 pts
 *   Full rest (no game yesterday): +5 pts
 *
 * All thresholds configurable in BULLPEN_WEIGHTS.
 */
function computeFreshnessRaw(
  recentGames: TeamRecentGameResult[],
): { rawFreshness: number; notes: string[] } {
  const W = BULLPEN_WEIGHTS;
  const notes: string[] = [];
  let rawFreshness = 0;

  const yesterday = daysAgo(1);

  // Last 3 completed games
  const last3 = recentGames.slice(-3);

  // Back-to-back detection
  const playedYesterday = last3.some((g) => g.date === yesterday);
  if (playedYesterday) {
    rawFreshness += W.backToBackPenalty;
    notes.push("Played yesterday — bullpen may be tired");
  } else if (last3.length > 0) {
    rawFreshness += W.restDayBonus;
    notes.push("Full rest day — bullpen refreshed");
  }

  // Close games (high bullpen usage signal)
  let closeGameCount = 0;
  for (const g of last3) {
    if (Math.abs(g.marginOfVictory) <= W.closeGameMarginThresh) {
      closeGameCount++;
    }
  }
  if (closeGameCount > 0) {
    const penalty = Math.max(closeGameCount * W.closeGamePenalty, W.closeGameMaxPenalty);
    rawFreshness += penalty;
    notes.push(
      `${closeGameCount} close game${closeGameCount > 1 ? "s" : ""} in last ${last3.length} — heavier bullpen usage expected`
    );
  }

  // Extra innings (clearest heavy-bullpen signal)
  const hadExtraInnings = last3.some((g) => g.extraInnings);
  if (hadExtraInnings) {
    rawFreshness += W.extraInningsPenalty;
    notes.push("Extra-inning game in last 3 — top relievers likely tired");
  }

  // Note when we can't track individual closer availability
  if (rawFreshness <= -8) {
    notes.push(
      "Note: closer/top-reliever individual availability not tracked — above signals are game-level proxies"
    );
  }

  return {
    rawFreshness: clamp(rawFreshness, W.freshnessMin, W.freshnessMax),
    notes,
  };
}

// ─── Pure bullpen scorer ──────────────────────────────────────────────────────

/**
 * Score a team's bullpen from pre-fetched data.
 *
 * This is a pure function — no network calls.
 *
 * Score centered at 50 (league-average bullpen), clamped [10, 90].
 *
 * Component breakdown:
 *   1. seasonSkillScore — team aggregate ERA vs. league avg (±20 pts)
 *                         Reduced if < earlySeasonGPThreshold games played
 *   2. recentSkillScore — L10 runs allowed/G vs. league avg (±15 pts)
 *   3. freshnessScore   — back-to-back, close games, extra innings (±15 pts)
 */
export function scoreBullpen(
  teamId: number,
  seasonStats: BullpenSeasonStats | null,
  recentForm: TeamRecentForm | null,
  recentGames: TeamRecentGameResult[],
): BullpenPreviewScore {
  const W  = BULLPEN_WEIGHTS;
  const LA = LEAGUE_AVG;

  let totalScore = 50;
  const explanationParts: string[] = [];

  // ── Season skill ──────────────────────────────────────────────────────────
  //
  // Team aggregate ERA (all pitchers combined).
  // PROXY: Not bullpen-only — but the best single-call proxy available.
  // Reduced weight when < earlySeasonGPThreshold games played (small sample).

  let seasonSkillScore = 0;
  let hasSeasonData = false;

  if (seasonStats?.era !== null && seasonStats?.era !== undefined) {
    hasSeasonData = true;
    const earlySeasonMultiplier =
      seasonStats.gamesPlayed < W.earlySeasonGPThreshold ? W.earlySeasonScaleFactor : 1.0;

    seasonSkillScore = clamp(
      (LA.bullpenEra - seasonStats.era) * W.seasonSkillPointsPerRun * earlySeasonMultiplier,
      W.seasonSkillMin,
      W.seasonSkillMax,
    );
    totalScore += seasonSkillScore;

    const sampleNote = earlySeasonMultiplier < 1 ? " (early season, reduced weight)" : "";
    explanationParts.push(
      `Team ERA ${seasonStats.era.toFixed(2)}${sampleNote} (${seasonSkillScore >= 0 ? "+" : ""}${seasonSkillScore.toFixed(1)} pts)`
    );
  }

  // ── Recent skill ──────────────────────────────────────────────────────────
  //
  // L10 runs allowed per game from the existing teamRecentForm data.
  // This is holistic (all pitchers) but is fresh real data and a strong signal
  // for "how many runs is this team allowing right now?"

  let recentSkillScore = 0;
  let hasRecentData = false;

  if (recentForm && recentForm.gamesSampled > 0) {
    hasRecentData = true;
    const l10AllowedPerG = recentForm.l10RunsAllowed / recentForm.gamesSampled;
    recentSkillScore = clamp(
      (LA.runsPerGame - l10AllowedPerG) * W.recentSkillPointsPerRun,
      W.recentSkillMin,
      W.recentSkillMax,
    );
    totalScore += recentSkillScore;
    explanationParts.push(
      `L${recentForm.gamesSampled} allows ${l10AllowedPerG.toFixed(1)} R/G (${recentSkillScore >= 0 ? "+" : ""}${recentSkillScore.toFixed(1)} pts)`
    );
  }

  // ── Freshness ─────────────────────────────────────────────────────────────

  const { rawFreshness, notes: usageNotes } = computeFreshnessRaw(recentGames);
  totalScore += rawFreshness;

  if (rawFreshness !== 0) {
    explanationParts.push(
      `Freshness ${rawFreshness >= 0 ? "+" : ""}${rawFreshness.toFixed(0)} pts`
    );
  }

  // ── freshnessScore display (separate from composite bullpenScore) ──────────
  //
  // Scale raw freshness [-15, +15] to a 0-100 display scale centered at 50.
  const freshnessScore = clamp(
    Math.round(W.freshnessDisplayCenter + rawFreshness * W.freshnessDisplayScale),
    10,
    90,
  );

  // ── Final score and confidence ─────────────────────────────────────────────
  const bullpenScore = clamp(Math.round(totalScore), 10, 90);

  const dataSources = [hasSeasonData, hasRecentData, recentGames.length >= 2].filter(Boolean).length;

  let confidence: "high" | "medium" | "low";
  if (dataSources >= 3) confidence = "high";
  else if (dataSources >= 2) confidence = "medium";
  else confidence = "low";

  // Confidence always capped at "medium" because team ERA includes starters —
  // we can never be "high" confidence on bullpen-only quality with this model.
  // Downgrade "high" → "medium" due to this structural limitation.
  if (confidence === "high") confidence = "medium";

  const explanation = explanationParts.length > 0
    ? explanationParts.join("; ") + "."
    : "Insufficient data for bullpen scoring.";

  return {
    teamId,
    bullpenScore,
    freshnessScore,
    confidence,
    explanation,
    usageNotes,
  };
}

// ─── Async entry point ────────────────────────────────────────────────────────

/**
 * Fetch all bullpen data for one team and compute its BullpenPreviewScore.
 * Never throws — wraps all errors in a neutral fallback score.
 *
 * @param teamId     MLB team ID
 * @param recentForm Pre-fetched L10 form (from the main preview context pipeline)
 */
export async function fetchAndScoreBullpen(
  teamId: number,
  recentForm: TeamRecentForm | null,
): Promise<BullpenPreviewScore> {
  const season = new Date().getFullYear();

  const [seasonStats, recentGames] = await Promise.all([
    fetchTeamBullpenStats(teamId, season).catch(() => null),
    fetchTeamRecentGames(teamId).catch(() => [] as TeamRecentGameResult[]),
  ]);

  return scoreBullpen(teamId, seasonStats, recentForm, recentGames);
}

// ─── Differential ─────────────────────────────────────────────────────────────

/**
 * Compare two teams' bullpen scores and determine the advantage.
 *
 * Edge label logic:
 *   "Even"          — bullpenScore gap < evenGap (3 pts)
 *   "Usage Concern" — either team's bullpenScore <= usageConcernMaxScore
 *                     AND freshness difference is a major driver
 *   "Fresh Edge"    — freshnessScore gap >= freshnessEdgeMinFreshGap AND
 *                     freshness is the main differentiator
 *   "Skill Edge"    — season/recent skill gap is the main differentiator
 */
export function computeBullpenDifferential(
  homeBullpen: BullpenPreviewScore,
  awayBullpen: BullpenPreviewScore,
  homeTeamId: number,
  awayTeamId: number,
): BullpenDifferential {
  const W = BULLPEN_WEIGHTS;
  const gap = homeBullpen.bullpenScore - awayBullpen.bullpenScore;
  const absGap = Math.abs(gap);
  const freshnessGap = Math.abs(homeBullpen.freshnessScore - awayBullpen.freshnessScore);

  const edgeTeamId = gap > 0 ? homeTeamId : awayTeamId;

  let edgeLabel: BullpenDifferential["edgeLabel"];
  let explanation: string;

  if (absGap < W.evenGap) {
    edgeLabel = "Even";
    explanation = `Bullpens are evenly matched heading into this game (gap: ${absGap.toFixed(0)} pts).`;
  } else if (
    (homeBullpen.bullpenScore <= W.usageConcernMaxScore ||
      awayBullpen.bullpenScore <= W.usageConcernMaxScore) &&
    freshnessGap >= W.freshnessEdgeMinFreshGap
  ) {
    edgeLabel = "Usage Concern";
    const concernedTeam = homeBullpen.freshnessScore < awayBullpen.freshnessScore ? "home" : "away";
    explanation = `The ${concernedTeam} bullpen shows usage concerns — heavier workload in recent days may impact late-game performance.`;
  } else if (freshnessGap >= W.freshnessEdgeMinFreshGap && freshnessGap > absGap * 0.5) {
    edgeLabel = "Fresh Edge";
    const edgeSide = gap > 0 ? "home" : "away";
    explanation = `The ${edgeSide} bullpen has a freshness advantage — better-rested relievers heading in (gap: ${absGap.toFixed(0)} pts).`;
  } else {
    edgeLabel = "Skill Edge";
    const edgeSide = gap > 0 ? "home" : "away";
    explanation = `The ${edgeSide} bullpen holds a skill-based edge — better season/recent performance metrics (gap: ${absGap.toFixed(0)} pts).`;
  }

  return {
    homeBullpen,
    awayBullpen,
    edgeTeamId,
    edgeMagnitude: absGap,
    edgeLabel,
    explanation,
  };
}
