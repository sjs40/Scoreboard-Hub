/**
 * gameOverview/helpers.ts
 * Pure helper functions used across the analytics modules.
 * All functions are side-effect-free and easy to unit-test.
 */

import type { TeamBoxscore, InningLine, BoxscorePlayer } from "@/types";

// ─── Batting aggregation ──────────────────────────────────────────────────────

/** Sum batting totals across a roster. Used when team-level fields are not in TeamBoxscore. */
export interface AggBatting {
  hr: number;
  bb: number;
  k: number;
  totalBases: number;
  hbp: number;
}

export function sumBatting(batters: BoxscorePlayer[]): AggBatting {
  return batters.reduce(
    (acc, b) => {
      const s = b.batting;
      if (!s) return acc;
      return {
        hr:         acc.hr         + s.hr,
        bb:         acc.bb         + s.bb,
        k:          acc.k          + s.k,
        totalBases: acc.totalBases + s.totalBases,
        hbp:        acc.hbp,        // BattingStats doesn't carry HBP — stays 0
      };
    },
    { hr: 0, bb: 0, k: 0, totalBases: 0, hbp: 0 },
  );
}

// ─── Baserunner proxy ─────────────────────────────────────────────────────────

/**
 * Estimate total baserunners created: hits + walks.
 * HBP is rarely tracked per-team in the boxscore info section so excluded.
 */
export function teamBaserunners(team: TeamBoxscore): number {
  const agg = sumBatting(team.batters);
  return team.hits + agg.bb;
}

// ─── Inning-level control helpers ─────────────────────────────────────────────

/**
 * Fraction of completed innings where the given team was leading (0–1).
 * Tied innings contribute 0 to either team.
 * Example: team led after 7 of 9 innings → 0.778.
 */
export function inningsLeadingShare(
  innings: InningLine[],
  isAway: boolean,
): number {
  if (innings.length === 0) return 0.5;

  let awayTotal = 0;
  let homeTotal = 0;
  let inningsLed = 0;

  for (const inn of innings) {
    awayTotal += inn.away.runs ?? 0;
    homeTotal += inn.home.runs ?? 0;
    if (awayTotal !== homeTotal) {
      if (isAway  && awayTotal > homeTotal) inningsLed++;
      if (!isAway && homeTotal > awayTotal) inningsLed++;
    }
  }

  return inningsLed / innings.length;
}

/**
 * Runs scored in innings fromInning+ (default: 7th onwards, i.e. "late game").
 * Used to reward teams that stayed productive or scored decisive late runs.
 */
export function lateGameRuns(
  innings: InningLine[],
  isAway: boolean,
  fromInning = 7,
): number {
  return innings
    .filter((inn) => inn.num >= fromInning)
    .reduce((sum, inn) => sum + (isAway ? (inn.away.runs ?? 0) : (inn.home.runs ?? 0)), 0);
}

/**
 * Returns true if the given team was leading (strictly) after inning n.
 * Returns false if the inning hasn't been played or the game was tied.
 */
export function ledAfterInning(
  innings: InningLine[],
  n: number,
  isAway: boolean,
): boolean {
  let awayTotal = 0;
  let homeTotal = 0;
  for (const inn of innings) {
    awayTotal += inn.away.runs ?? 0;
    homeTotal += inn.home.runs ?? 0;
    if (inn.num === n) {
      return isAway ? awayTotal > homeTotal : homeTotal > awayTotal;
    }
  }
  return false;
}

// ─── Control score sub-components ─────────────────────────────────────────────

/**
 * Scoring efficiency: runs scored per baserunner created.
 * Range roughly 0.0–0.7; clamped to [0, 1] for normalisation.
 * 0.30+ is solid; 0.50+ is outstanding.
 */
export function scoringEfficiencyRatio(runs: number, baserunners: number): number {
  if (baserunners === 0) return runs > 0 ? 1.0 : 0.0;
  return Math.min(runs / baserunners, 1.0);
}

/**
 * Late-game control: 0–25 point contribution.
 * Rewards teams that led coming into the stretch, or scored late runs.
 *
 * Breakdown:
 *   +12 if led after 7th
 *   +10 if led after 8th
 *    +8 lateGameRuns * 2.5 capped at 8 (i.e., need ≥4 late runs for full points)
 */
export function lateGameControlPts(innings: InningLine[], isAway: boolean): number {
  const ledAfter7  = ledAfterInning(innings, 7, isAway) ? 12 : 0;
  const ledAfter8  = ledAfterInning(innings, 8, isAway) ? 10 : 0;
  const lateRunPts = Math.min(lateGameRuns(innings, isAway) * 2.5, 8);
  return Math.min(ledAfter7 + ledAfter8 + lateRunPts, 25);
}

/**
 * Baserunner pressure contribution: 0–25 pts.
 * Rewards teams that got more runners on base (hits + walks).
 *
 * Thresholds (per 9-inning game equivalent):
 *   ≥12 runners → 25 pts (excellent)
 *    8 runners → ~17 pts (average)
 *    4 runners → ~8 pts (below average)
 */
export function baserunnerPressurePts(baserunners: number): number {
  // linear: 0 → 0 pts, 12 → 25 pts, capped
  return Math.min(Math.round((baserunners / 12) * 25), 25);
}

/**
 * Scoring efficiency contribution: 0–25 pts.
 * efficiency = runs / baserunners (clamped 0–1).
 *
 * Thresholds:
 *   ≥0.50 → 25 pts (exceptional)
 *   0.30  → 15 pts (solid)
 *   0.15  → 7.5 pts (below average)
 *   0.0   → 0 pts
 */
export function scoringEfficiencyPts(runs: number, baserunners: number): number {
  const ratio = scoringEfficiencyRatio(runs, baserunners);
  return Math.min(Math.round((ratio / 0.5) * 25), 25);
}

// ─── Pressure normalisation ───────────────────────────────────────────────────

/**
 * Normalise a raw value to a 0–100 score using soft min/max thresholds.
 * Values below min → 0; at max → 100; linear in between.
 */
export function normalise(value: number, min: number, max: number): number {
  if (value <= min) return 0;
  if (value >= max) return 100;
  return Math.round(((value - min) / (max - min)) * 100);
}
