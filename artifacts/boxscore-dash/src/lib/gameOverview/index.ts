/**
 * gameOverview/index.ts
 * Single entry point for the Game Overview analytics layer.
 *
 * Usage:
 *   import { buildGameOverview } from "@/lib/gameOverview";
 *   const overview = buildGameOverview({ away, home, innings, plays, feelLabel });
 */

export type { GameOverviewInput, GameOverview } from "./types";
export type {
  GameSummaryStrip,
  TeamComparison,
  TeamComparisonRow,
  TeamGameControl,
  GameControlLabel,
  TeamPressureConversion,
  PressureConversionLabel,
  WinProfileResult,
  WinProfileTag,
} from "./types";

import type { GameOverviewInput, GameOverview } from "./types";
import { buildGameSummaryStrip }    from "./gameSummaryStrip";
import { buildTeamComparison }      from "./teamComparison";
import { buildGameControl }         from "./gameControl";
import { buildPressureConversion }  from "./pressureConversion";
import { buildWinProfileTags }      from "./winProfileTags";

/**
 * Aggregates all five analytics modules into a single GameOverview object.
 * All sub-builders are pure functions — no network calls here.
 *
 * @param input - Boxscore teams, linescore innings, optional play-by-play and feel label
 * @returns    - Fully populated GameOverview ready for UI consumption
 */
export function buildGameOverview(input: GameOverviewInput): GameOverview {
  return {
    gameSummaryStrip:    buildGameSummaryStrip(input),
    teamComparison:      buildTeamComparison(input),
    gameControl:         buildGameControl(input),
    pressureVsConversion: buildPressureConversion(input),
    winProfileTags:      buildWinProfileTags(input),
  };
}
