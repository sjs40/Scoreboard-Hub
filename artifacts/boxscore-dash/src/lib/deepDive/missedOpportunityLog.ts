/**
 * deepDive/missedOpportunityLog.ts
 *
 * Identifies the top 2-4 high-leverage at-bats where a team failed to score.
 *
 * Requires play-by-play. Boxscore fallback returns an empty opportunities array
 * — callers should still show totalLOB.
 *
 * A play qualifies as a "missed opportunity" when:
 *   1. It is a traditional at-bat (not a SB, balk, etc.)
 *   2. At least one runner is in scoring position (2B or 3B) OR bases are loaded
 *   3. There are 0 or 1 outs BEFORE the play
 *   4. The play produces 0 RBI
 *
 * Pre-play base state is derived via matchup.postOn* state-tracking (accurate for
 * stationary runners that don't appear in the runners[] array).
 *
 * Each qualifying play is scored via leverageScore() and the top MAX_CHANCES
 * plays are kept per team.
 */

import type { TeamBoxscore, Play } from "@/types";
import type { TeamMissedOpportunities, MissedOpportunity } from "./types";
import {
  isAtBat, buildPrePlayStates, describeBaseOutState, leverageScore,
} from "./helpers";
import type { BaseLabel } from "./helpers";

// ─── Configuration ────────────────────────────────────────────────────────────

const MAX_CHANCES = 4;   // max missed opportunities per team to surface
const MAX_OUTS    = 1;   // outs threshold — only surface 0-out and 1-out situations

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildResult(play: Play): string {
  const event = play.result.event;
  const name  = play.matchup.batter.fullName.split(" ").pop() ?? play.matchup.batter.fullName;
  return `${event} (${name})`;
}

function buildWhyItMattered(
  bases: BaseLabel[],
  outs: number,
  inning: number,
): string {
  const on2  = bases.includes("2B");
  const on3  = bases.includes("3B");
  const late = inning >= 7;

  if (bases.length === 3) {
    return late ? "Bases loaded with a chance to extend in a key spot" : "Bases loaded — left all three";
  }
  if (on3 && outs === 0) return "Runner on third with nobody out — and no score";
  if (on2 && on3)         return "Two runners in scoring position came up empty";
  if (on3 && late)        return "Potential tying/go-ahead run on third late in the game";
  if (on2 && late)        return "Scoring-position chance in a late inning went unscored";
  if (outs === 0 && bases.length >= 2) return "Two on, nobody out — failure to convert";
  return "Runners stranded in a scoring situation";
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function computeTeamMissedOpportunities(
  team: TeamBoxscore,
  isAway: boolean,
  plays?: Play[],
): TeamMissedOpportunities {
  const result: TeamMissedOpportunities = {
    teamId: team.teamId,
    abbr:   team.abbr,
    opportunities: [],
    totalLOB: team.lob,
  };

  if (!plays || plays.length === 0) return result;

  const prePlayStates = buildPrePlayStates(plays);
  const candidates: MissedOpportunity[] = [];

  for (let i = 0; i < plays.length; i++) {
    const play = plays[i];
    const { halfInning, inning } = play.about;
    const event = play.result.event;
    const { bases, outs } = prePlayStates[i];

    // Filter to this team's at-bats
    const teamBatting = isAway ? halfInning === "top" : halfInning === "bottom";
    if (!teamBatting) continue;

    // Must be a traditional at-bat
    if (!isAtBat(event)) continue;

    // Only 0-out and 1-out situations (high leverage)
    if (outs > MAX_OUTS) continue;

    // Must have at least RISP (2nd or 3rd base) or bases loaded
    const hasRISP = bases.some((b) => b === "2B" || b === "3B");
    if (!hasRISP) continue;

    // Missed chance = 0 RBI on this at-bat
    if (play.result.rbi > 0) continue;

    const lvg = leverageScore(bases, outs, inning);

    candidates.push({
      inning,
      halfInning,
      baseOutState: describeBaseOutState(bases, outs),
      result:       buildResult(play),
      runsScored:   0,
      shortWhyItMattered: buildWhyItMattered(bases, outs, inning),
      leverageScore: lvg,
      batterId:     play.matchup.batter.id,
      batterName:   play.matchup.batter.fullName,
    });
  }

  candidates.sort((a, b) => b.leverageScore - a.leverageScore);
  result.opportunities = candidates.slice(0, MAX_CHANCES);

  return result;
}
