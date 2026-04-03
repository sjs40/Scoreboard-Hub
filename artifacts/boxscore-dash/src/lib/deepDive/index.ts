/**
 * deepDive/index.ts
 *
 * Aggregation entry point for all Deep Dive analytics.
 * Call buildDeepDive(input) once and receive the full GameDeepDive object.
 *
 * All computation is synchronous and pure — no network calls.
 * Pass plays to unlock full situational hitting + missed opportunity analysis.
 */

import type { DeepDiveInput, GameDeepDive } from "./types";
import { computeTeamSituationalHitting } from "./situationalHitting";
import { computeTeamPitchingBreakdown } from "./pitchingBreakdown";
import { computeTeamAdvancedStats } from "./advancedTeamStats";
import { computeTeamMissedOpportunities } from "./missedOpportunityLog";
import { buildHitterLookup, buildPitcherLookup } from "./playerDeepDive";

export type { GameDeepDive } from "./types";
export type {
  TeamSituationalHitting, SituationalSplit,
  TeamPitchingBreakdown, PitcherLineSummary, BullpenSummary, PitchingTag,
  TeamAdvancedStats,
  TeamMissedOpportunities, MissedOpportunity,
  HitterDeepDive, PitcherDeepDive,
  HitterInterpretation, PitcherInterpretation,
  DeepDiveInput,
} from "./types";

export function buildDeepDive(input: DeepDiveInput): GameDeepDive {
  const { away, home, plays } = input;

  return {
    situationalHitting: [
      computeTeamSituationalHitting(away, true,  plays),
      computeTeamSituationalHitting(home, false, plays),
    ],

    pitchingBreakdown: [
      computeTeamPitchingBreakdown(away, home.runs, input.isLive),
      computeTeamPitchingBreakdown(home, away.runs, input.isLive),
    ],

    advancedTeamStats: [
      computeTeamAdvancedStats(away),
      computeTeamAdvancedStats(home),
    ],

    missedOpportunities: [
      computeTeamMissedOpportunities(away, true,  plays),
      computeTeamMissedOpportunities(home, false, plays),
    ],

    getHitterDeepDive:  buildHitterLookup(away, home),
    getPitcherDeepDive: buildPitcherLookup(away, home),
  };
}
