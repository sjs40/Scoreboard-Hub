/**
 * gameOverview/gameControl.ts
 * Computes a 0–100 control score for each team, reflecting how much
 * they dominated the game rather than just who won.
 *
 * Formula (max 100 pts):
 *   35 pts  inningsLeadingShare   — fraction of innings where this team led
 *   25 pts  scoringEfficiency     — runs per baserunner
 *   25 pts  lateGameControl       — led after 7th/8th, scored late runs
 *   15 pts  baserunnerPressure    — raw volume of baserunners created
 *
 * Note: both teams are scored independently — scores don't need to sum to 100.
 */

import type { TeamBoxscore } from "@/types";
import type { GameOverviewInput, TeamGameControl, GameControlLabel } from "./types";
import {
  inningsLeadingShare,
  baserunnerPressurePts,
  scoringEfficiencyPts,
  lateGameControlPts,
  teamBaserunners,
} from "./helpers";

// ─── Label assignment ──────────────────────────────────────────────────────────

/** Interpret the 0–100 control score as a human-readable label. */
function controlLabel(score: number): GameControlLabel {
  if (score >= 70) return "Controlled Game";
  if (score >= 55) return "Slight Edge";
  if (score >= 45) return "Even";
  return "Outplayed but survived";
}

// ─── Short explanation ─────────────────────────────────────────────────────────

function shortExplanation(
  team: TeamBoxscore,
  score: number,
  inningShare: number,
  efficiency: number,
  lateCtrl: number,
): string {
  if (score >= 70) {
    if (inningShare >= 0.75) return `${team.abbr} led most of the way and closed it out`;
    if (efficiency >= 20)    return `${team.abbr} were clinical — converted their chances`;
    return `${team.abbr} controlled both sides of the game`;
  }
  if (score >= 55) {
    if (lateCtrl >= 15) return `${team.abbr} had a slight edge, especially late`;
    return `${team.abbr} were in front for most of the game`;
  }
  if (score >= 45) {
    return `${team.abbr} were competitive throughout but didn't dominate`;
  }
  // Low score
  if (team.runs > 0) return `${team.abbr} were outplayed but found a way to score`;
  return `${team.abbr} were outplayed in most areas`;
}

// ─── Per-team control score builder ───────────────────────────────────────────

function buildTeamControl(
  team: TeamBoxscore,
  isAway: boolean,
  input: GameOverviewInput,
): TeamGameControl {
  const { innings } = input;

  const baserunners = teamBaserunners(team);

  // Sub-component contributions
  const inningShare   = inningsLeadingShare(innings, isAway);
  const inningPts     = Math.round(inningShare * 35);          // 0–35 pts

  const basePts       = Math.round(baserunnerPressurePts(baserunners) * (15 / 25)); // rescaled to 0–15
  const effPts        = scoringEfficiencyPts(team.runs, baserunners);               // 0–25 pts
  const lateCtrl      = lateGameControlPts(innings, isAway);                        // 0–25 pts

  const controlScore  = Math.min(inningPts + basePts + effPts + lateCtrl, 100);
  const label         = controlLabel(controlScore);

  return {
    teamId:   team.teamId,
    teamName: team.teamName,
    abbr:     team.abbr,
    controlScore,
    label,
    shortExplanation: shortExplanation(team, controlScore, inningShare, effPts, lateCtrl),
    components: {
      inningsLeadingShare: inningShare,
      baserunnerPressure:  basePts,
      scoringEfficiency:   effPts,
      lateGameControl:     lateCtrl,
    },
  };
}

// ─── Public builder ───────────────────────────────────────────────────────────

export function buildGameControl(
  input: GameOverviewInput,
): [TeamGameControl, TeamGameControl] {
  return [
    buildTeamControl(input.away, true,  input),
    buildTeamControl(input.home, false, input),
  ];
}
