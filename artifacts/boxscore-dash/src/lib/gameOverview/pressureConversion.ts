/**
 * gameOverview/pressureConversion.ts
 * Per-team metric pairing:
 *   pressureScore    (0–100) — how much offensive threat did they create?
 *   conversionScore  (0–100) — how efficiently did they turn chances into runs?
 *
 * Pressure inputs: hits, walks, LOB, RISP AB.
 * Conversion inputs: runs, RISP hits/AB, runs-per-baserunner.
 */

import type { TeamBoxscore } from "@/types";
import type { GameOverviewInput, TeamPressureConversion, PressureConversionLabel } from "./types";
import { sumBatting, scoringEfficiencyRatio, normalise } from "./helpers";

// ─── Pressure score (0–100) ───────────────────────────────────────────────────

/**
 * Pressure = volume of baserunner opportunities created.
 * Inputs:
 *   - total baserunners (hits + walks)      — normalised to [4, 16]
 *   - RISP at-bats                          — normalised to [1, 10]
 *   - high LOB count (≥7) signals pressure  — bonus +10
 *
 * Typical game: ~8 baserunners, ~5 RISP AB → pressureScore ≈ 50.
 */
function computePressureScore(
  baserunners: number,
  rispAB: number,
  lob: number,
): number {
  const runnerScore = normalise(baserunners, 4, 16);   // 0–100
  const rispScore   = normalise(rispAB, 1, 10);         // 0–100
  const lobBonus    = lob >= 7 ? 10 : 0;               // high LOB implies lots of chances

  // Weighted blend: baserunners (60%), RISP opportunities (30%), LOB bonus (10%)
  return Math.min(
    Math.round(runnerScore * 0.60 + rispScore * 0.30 + lobBonus),
    100,
  );
}

// ─── Conversion score (0–100) ─────────────────────────────────────────────────

/**
 * Conversion = how efficiently did chances become runs?
 * Inputs:
 *   - runs per baserunner ratio
 *   - RISP conversion rate (rispHits / rispAB)
 *
 * Weights: efficiency ratio (50%), RISP rate (50%).
 * A team that scores 3 runs on 5 baserunners with 2/5 RISP → ~70.
 */
function computeConversionScore(
  runs: number,
  baserunners: number,
  rispHits: number,
  rispAB: number,
): number {
  // Runs-per-baserunner: normalise [0, 0.5] → [0, 100]
  const effRatio = scoringEfficiencyRatio(runs, baserunners);
  const effScore = Math.min(Math.round((effRatio / 0.5) * 100), 100);

  // RISP rate: normalise [0, 0.50] → [0, 100]
  const rispRate  = rispAB > 0 ? rispHits / rispAB : null;
  const rispScore = rispRate !== null
    ? Math.min(Math.round((rispRate / 0.5) * 100), 100)
    : effScore;  // fallback: mirror efficiency if RISP data unavailable

  return Math.round(effScore * 0.5 + rispScore * 0.5);
}

// ─── Label assignment ──────────────────────────────────────────────────────────

/**
 * Map the (pressure, conversion) pair to one of the defined label strings.
 *
 * Thresholds:
 *   High pressure   ≥ 60
 *   Moderate        40–59
 *   Low             < 40
 *   High conversion ≥ 60
 *   Low conversion  < 40
 */
function assignLabel(pressureScore: number, conversionScore: number): PressureConversionLabel {
  const highPressure = pressureScore >= 60;
  const modPressure  = pressureScore >= 40;
  const highConv     = conversionScore >= 60;

  if (highPressure && highConv)  return "High Pressure • High Conversion";
  if (highPressure && !highConv) return "High Pressure • Low Conversion";
  if (modPressure  && highConv)  return "Moderate Pressure • High Conversion";
  if (modPressure  && !highConv) return "Moderate Pressure • Low Conversion";
  // Low pressure
  return highConv ? "Low Pressure • Efficient" : "Low Pressure • Unproductive";
}

// ─── Per-team builder ──────────────────────────────────────────────────────────

function buildTeamPressureConversion(team: TeamBoxscore): TeamPressureConversion {
  const agg             = sumBatting(team.batters);
  const baserunners     = team.hits + agg.bb;
  const pressureScore   = computePressureScore(baserunners, team.rispAB, team.lob);
  const conversionScore = computeConversionScore(team.runs, baserunners, team.rispHits, team.rispAB);
  const label           = assignLabel(pressureScore, conversionScore);

  return {
    teamId:          team.teamId,
    teamName:        team.teamName,
    abbr:            team.abbr,
    pressureScore,
    conversionScore,
    label,
  };
}

// ─── Public builder ───────────────────────────────────────────────────────────

export function buildPressureConversion(
  input: GameOverviewInput,
): [TeamPressureConversion, TeamPressureConversion] {
  return [
    buildTeamPressureConversion(input.away),
    buildTeamPressureConversion(input.home),
  ];
}
