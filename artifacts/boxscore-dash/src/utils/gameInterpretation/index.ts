/**
 * gameInterpretation/index.ts
 *
 * Top-level aggregator. Calls all 6 sub-utilities and returns a single
 * typed GameInterpretation object.
 *
 * Usage:
 *   const interp = await interpretGame({ boxscore, plays, context });
 *
 * The `plays` array can be empty if play-by-play data is unavailable —
 * the engine degrades gracefully (turningPoint returns null, gameFeel
 * falls back to linescore-only analysis).
 *
 * The `context` object is optional. Without it, "why it mattered" tags
 * that require recent form data won't fire, but division-based and
 * structural tags still work.
 */

import { computeImpactPlayers } from "./impactPlayers";
import { computeGameFeel } from "./gameFeel";
import { computeTeamPressure } from "./teamPressure";
import { findTurningPoint } from "./turningPoint";
import { computeWhyItMattered } from "./whyItMattered";
import { findSurprisingStat } from "./surprisingStat";

export type {
  GameInterpretation,
  InterpretGameInput,
  GameContext,
  ImpactPlayer,
  ImpactPlayersResult,
  GameFeelResult,
  GameFeelLabel,
  GameFeelFlag,
  TeamPressureResult,
  TeamPressureNote,
  TurningPoint,
  WhyItMatteredResult,
  SurprisingStat,
} from "./types";

/**
 * Synchronous interpretation engine — all inputs are pre-fetched.
 * Runs all 6 interpretation steps and returns the aggregated result.
 */
export function interpretGame(
  input: import("./types").InterpretGameInput
): import("./types").GameInterpretation {
  const { boxscore, plays, context } = input;

  console.debug(`[InterpretGame] gamePk=${boxscore.gamePk}, plays=${plays.length}`);

  const gameFeel = computeGameFeel(boxscore.linescore, plays);
  const impactPlayers = computeImpactPlayers(boxscore);
  const teamPressure = computeTeamPressure(boxscore);
  const turningPoint = findTurningPoint(plays);
  const whyItMattered = computeWhyItMattered(boxscore, context);
  const mostSurprisingStat = findSurprisingStat(boxscore);

  return {
    gamePk: boxscore.gamePk,
    gameFeel,
    impactPlayers,
    teamPressure,
    turningPoint,
    whyItMattered,
    mostSurprisingStat,
  };
}
