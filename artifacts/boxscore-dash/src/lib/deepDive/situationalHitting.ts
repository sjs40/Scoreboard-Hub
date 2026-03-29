/**
 * deepDive/situationalHitting.ts
 *
 * Computes per-team situational hitting splits.
 *
 * Data sources:
 *   RISP         → boxscore (rispHits / rispAB on TeamBoxscore) — always available
 *   2-out        → play-by-play required
 *   late (7+)    → play-by-play required
 *   menOn        → play-by-play required
 *   basesEmpty   → play-by-play required
 *
 * When plays are not provided, twoOut/late/menOn/basesEmpty return available=false.
 */

import type { TeamBoxscore, Play } from "@/types";
import type { SituationalSplit, TeamSituationalHitting } from "./types";
import { isAtBat, isHit, buildPrePlayStates } from "./helpers";

// ─── Thresholds ───────────────────────────────────────────────────────────────

/** RISP rate threshold below which we call it "Failed in key spots" */
const FAILED_RISP_THRESHOLD = 0.20;
/** RISP rate threshold above which we call it "Clutch performance" */
const CLUTCH_RISP_THRESHOLD = 0.40;
/** Late-hitting rate above which "Timely late hitting" fires */
const LATE_HIT_THRESHOLD = 0.30;
/** Men-on rate above which "Productive with men on" fires */
const MEN_ON_THRESHOLD = 0.28;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeSplit(hits: number, ab: number, available: boolean): SituationalSplit {
  return {
    hits,
    ab,
    display: available && ab > 0 ? `${hits}-for-${ab}` : "—",
    available,
  };
}

/**
 * Accumulate split stats from play-by-play.
 * Returns separate buckets for twoOut, late, menOn, basesEmpty.
 */
function accumulatePlaySplits(
  plays: Play[],
  isAwayBatting: boolean,
): {
  twoOut: { h: number; ab: number };
  late:   { h: number; ab: number };
  menOn:  { h: number; ab: number };
  empty:  { h: number; ab: number };
} {
  const twoOut = { h: 0, ab: 0 };
  const late   = { h: 0, ab: 0 };
  const menOn  = { h: 0, ab: 0 };
  const empty  = { h: 0, ab: 0 };

  const prePlayStates = buildPrePlayStates(plays);

  for (let i = 0; i < plays.length; i++) {
    const play = plays[i];
    const { halfInning, inning } = play.about;
    const event = play.result.event;
    const { bases, outs } = prePlayStates[i];

    // Filter to this team's plate appearances
    const teamBatting = isAwayBatting
      ? halfInning === "top"
      : halfInning === "bottom";
    if (!teamBatting) continue;

    // Only traditional at-bats (not stolen bases, wild pitches, etc.)
    if (!isAtBat(event)) continue;

    const hit = isHit(event) ? 1 : 0;
    const hasMenOn = bases.length > 0;

    // 2-out bucket (outs === 2 before this play — third out of the inning)
    if (outs === 2) {
      twoOut.h += hit;
      twoOut.ab += 1;
    }

    // Late-inning bucket (7th inning onwards)
    if (inning >= 7) {
      late.h += hit;
      late.ab += 1;
    }

    // Men on / bases empty buckets (using accurate pre-play state)
    if (hasMenOn) {
      menOn.h += hit;
      menOn.ab += 1;
    } else {
      empty.h += hit;
      empty.ab += 1;
    }
  }

  return { twoOut, late, menOn, empty };
}

// ─── Interpretation ───────────────────────────────────────────────────────────

function selectInterpretation(
  rispHits: number, rispAB: number,
  lateH: number, lateAB: number,
  menOnH: number, menOnAB: number,
): string {
  const rispRate = rispAB > 0 ? rispHits / rispAB : 0;
  const lateRate = lateAB > 0 ? lateH / lateAB : 0;
  const menOnRate = menOnAB > 0 ? menOnH / menOnAB : 0;

  if (rispAB >= 4 && rispRate <= FAILED_RISP_THRESHOLD) return "Failed in key spots";
  if (lateAB >= 3 && lateRate >= LATE_HIT_THRESHOLD)   return "Timely late hitting";
  if (menOnAB >= 5 && menOnRate >= MEN_ON_THRESHOLD)   return "Productive with men on";
  if (rispAB >= 4 && rispRate >= CLUTCH_RISP_THRESHOLD) return "Clutch RISP hitting";
  if (menOnAB >= 5 && menOnRate < 0.20)                 return "Empty pressure";
  return "Mixed situational results";
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function computeTeamSituationalHitting(
  team: TeamBoxscore,
  isAway: boolean,
  plays?: Play[],
): TeamSituationalHitting {
  const risp = makeSplit(team.rispHits, team.rispAB, true);

  if (!plays || plays.length === 0) {
    // Boxscore-only fallback: only RISP is available
    const interp = selectInterpretation(team.rispHits, team.rispAB, 0, 0, 0, 0);
    return {
      teamId:    team.teamId,
      abbr:      team.abbr,
      risp,
      twoOut:    makeSplit(0, 0, false),
      late:      makeSplit(0, 0, false),
      menOn:     makeSplit(0, 0, false),
      basesEmpty: makeSplit(0, 0, false),
      interpretation: interp,
    };
  }

  const { twoOut, late, menOn, empty } = accumulatePlaySplits(plays, isAway);

  return {
    teamId: team.teamId,
    abbr:   team.abbr,
    risp,
    twoOut:    makeSplit(twoOut.h, twoOut.ab, true),
    late:      makeSplit(late.h, late.ab, true),
    menOn:     makeSplit(menOn.h, menOn.ab, true),
    basesEmpty: makeSplit(empty.h, empty.ab, true),
    interpretation: selectInterpretation(
      team.rispHits, team.rispAB,
      late.h, late.ab,
      menOn.h, menOn.ab,
    ),
  };
}
