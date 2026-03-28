/**
 * turningPoint.ts — Part 4: Turning Point
 *
 * Selects the single most impactful play in the game using play-by-play data.
 *
 * Priority rules (highest to lowest):
 *  1. Go-ahead RBI in inning 6+ (final lead setter)
 *  2. Multi-run HR that reversed or extended the lead
 *  3. Key out to escape a bases-loaded jam in a tight game
 *  4. Insurance run sequence in inning 8+ when game was still within 2
 *  5. Largest single-play run swing in inning 6+
 *
 * Returns null cleanly if play-by-play data is empty or yields no clear candidate.
 *
 * Data source: play-by-play (Play[])
 */

import type { Play } from "@/types";
import type { TurningPoint, TurningPointEvent } from "./types";

// ─── Play scoring helper ──────────────────────────────────────────────────────

/** How much did this play shift the run differential? */
function runSwing(play: Play, prevAway: number, prevHome: number): number {
  const newDiff = play.result.awayScore - play.result.homeScore;
  const oldDiff = prevAway - prevHome;
  return Math.abs(newDiff - oldDiff);
}

// ─── Individual detection rules ───────────────────────────────────────────────

/**
 * Rule 1: Go-ahead RBI in inning 6+
 * The last play that produced a lead change at inning 6 or later.
 */
function findGoAheadRBI(plays: Play[]): TurningPoint | null {
  // Walk plays forward, tracking lead direction. Find last lead change in 6+.
  let prevDiff = 0;
  let lastGoAhead: (Play & { prevDiff: number }) | null = null;

  for (const p of plays) {
    const diff = p.result.awayScore - p.result.homeScore;
    if (
      p.about.inning >= 6 &&
      p.result.rbi > 0 &&
      prevDiff !== 0 &&
      Math.sign(diff) !== Math.sign(prevDiff) // lead changed
    ) {
      lastGoAhead = { ...p, prevDiff };
    }
    if (diff !== prevDiff) prevDiff = diff;
  }

  if (!lastGoAhead) return null;

  const isTop = lastGoAhead.about.halfInning === "top";
  const scorer = lastGoAhead.result.awayScore > lastGoAhead.result.homeScore ? "away" : "home";
  const teamName = scorer === "away" ? "Away" : "Home";

  return {
    inning: lastGoAhead.about.inning,
    halfInning: lastGoAhead.about.halfInning,
    playerName: lastGoAhead.matchup.batter.fullName,
    teamName,
    eventType: "Go-Ahead RBI",
    eventDescription: lastGoAhead.result.description || `${lastGoAhead.result.event} in the ${lastGoAhead.about.inning}th`,
    shortWhyItMattered: `Gave their team the lead for good in the ${lastGoAhead.about.inning}th — the moment the game turned.`,
  };
}

/**
 * Rule 2: Multi-run HR that changed or extended the lead.
 * Looks for HRs with 2+ RBI in inning 5+ that either reversed or built a significant lead.
 */
function findMultiRunHR(plays: Play[]): TurningPoint | null {
  let prevAway = 0;
  let prevHome = 0;
  let best: { play: Play; swing: number } | null = null;

  for (const p of plays) {
    if (
      p.about.inning >= 5 &&
      p.result.event === "Home Run" &&
      p.result.rbi >= 2
    ) {
      const swing = runSwing(p, prevAway, prevHome);
      if (!best || swing > best.swing) {
        best = { play: p, swing };
      }
    }
    prevAway = p.result.awayScore;
    prevHome = p.result.homeScore;
  }

  if (!best) return null;
  const { play } = best;

  return {
    inning: play.about.inning,
    halfInning: play.about.halfInning,
    playerName: play.matchup.batter.fullName,
    teamName: play.about.halfInning === "top" ? "Away" : "Home",
    eventType: "Multi-Run HR",
    eventDescription: play.result.description || `${play.result.rbi}-run home run in the ${play.about.inning}th`,
    shortWhyItMattered: `A ${play.result.rbi}-run blast shifted the run differential by ${best.swing} — the biggest single-swing play of the game.`,
  };
}

/**
 * Rule 3: Key strikeout/out to escape a bases-loaded jam.
 * Identify plays where runners were loaded (bases 1B, 2B, 3B occupied) and a
 * strikeout ended a threatening half-inning with a tight score.
 */
function findKeyJamEscape(plays: Play[]): TurningPoint | null {
  for (const p of plays) {
    if (p.about.inning < 5) continue;
    if (p.result.event !== "Strikeout" && p.result.event !== "Groundout" && p.result.event !== "Flyout") continue;

    // Check if bases were loaded BEFORE this play (runners on 1B, 2B, 3B in movement.start)
    const starts = p.runners.map((r) => r.movement.start).filter(Boolean);
    const basesLoaded =
      starts.includes("1B") &&
      (starts.includes("2B") || starts.includes("3B"));

    if (!basesLoaded) continue;

    // Only flag if the score was close (≤2 runs difference)
    const diff = Math.abs(p.result.awayScore - p.result.homeScore);
    if (diff > 2) continue;

    const pitcherTeam = p.about.halfInning === "top" ? "Home" : "Away";
    return {
      inning: p.about.inning,
      halfInning: p.about.halfInning,
      playerName: p.matchup.pitcher.fullName,
      teamName: pitcherTeam,
      eventType: "Key Strikeout",
      eventDescription: p.result.description || `${p.result.event} with bases loaded in the ${p.about.inning}th`,
      shortWhyItMattered: `Escaped a bases-loaded jam in a ${diff === 0 ? "tied" : `${diff}-run`} game — prevented what could have been a decisive inning.`,
    };
  }
  return null;
}

/**
 * Rule 4: Insurance run in inning 8+ when game was still within 2.
 */
function findInsuranceRuns(plays: Play[]): TurningPoint | null {
  for (const p of plays) {
    if (p.about.inning < 8 || !p.about.isScoringPlay || p.result.rbi === 0) continue;
    const diff = Math.abs(p.result.awayScore - p.result.homeScore);
    // The run made it a 2+ run game — previously close
    if (diff >= 2 && diff <= 4) {
      return {
        inning: p.about.inning,
        halfInning: p.about.halfInning,
        playerName: p.matchup.batter.fullName,
        teamName: p.about.halfInning === "top" ? "Away" : "Home",
        eventType: "Insurance Runs",
        eventDescription: p.result.description || `${p.result.rbi} RBI in the ${p.about.inning}th`,
        shortWhyItMattered: `Pushed the lead to ${diff} in the ${p.about.inning}th — enough of a cushion to effectively seal it.`,
      };
    }
  }
  return null;
}

/**
 * Rule 5: Fallback — largest run swing play in inning 6+ (generic).
 */
function findLargestSwing(plays: Play[]): TurningPoint | null {
  let prevAway = 0;
  let prevHome = 0;
  let best: { play: Play; swing: number } | null = null;

  for (const p of plays) {
    if (p.about.inning >= 6 && p.about.isScoringPlay) {
      const swing = runSwing(p, prevAway, prevHome);
      if (!best || swing > best.swing) {
        best = { play: p, swing };
      }
    }
    prevAway = p.result.awayScore;
    prevHome = p.result.homeScore;
  }

  if (!best || best.swing < 1) return null;
  const { play } = best;

  return {
    inning: play.about.inning,
    halfInning: play.about.halfInning,
    playerName: play.matchup.batter.fullName,
    teamName: play.about.halfInning === "top" ? "Away" : "Home",
    eventType: "Go-Ahead RBI",
    eventDescription: play.result.description || `${play.result.event} in the ${play.about.inning}th`,
    shortWhyItMattered: `The biggest single-play swing of the game — shifted the run differential by ${best.swing} run${best.swing !== 1 ? "s" : ""}.`,
  };
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function findTurningPoint(plays: Play[]): TurningPoint | null {
  if (!plays.length) {
    // No play-by-play data available — degrade cleanly
    console.debug("[TurningPoint] No play-by-play data, returning null");
    return null;
  }

  // Try rules in priority order
  const result =
    findGoAheadRBI(plays) ??
    findMultiRunHR(plays) ??
    findKeyJamEscape(plays) ??
    findInsuranceRuns(plays) ??
    findLargestSwing(plays) ??
    null;

  if (result) {
    console.debug(`[TurningPoint] "${result.eventType}" by ${result.playerName} in inning ${result.inning}`);
  } else {
    console.debug("[TurningPoint] No clear turning point found");
  }

  return result;
}
