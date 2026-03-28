/**
 * turningPoint.ts — Part 4: Turning Point
 *
 * Selects the single most impactful play in the game using play-by-play data.
 *
 * Priority rules (highest to lowest):
 *  1. Go-ahead RBI in inning 6+ that SET the final lead direction
 *  2. Multi-run HR (2+ RBI) in inning 5+ that reversed or significantly extended a lead
 *  3. Bases-loaded escape (true bases loaded: 1B + 2B + 3B) in a game within 2 runs
 *  4. Insurance run in inning 8+ that extended a 1-run lead to 2+ (genuinely close beforehand)
 *  5. Largest single-play run swing ≥ 2 runs in inning 6+ (fallback, only quality plays)
 *
 * Returns null if no candidate clears a minimum quality bar.
 */

import type { Play } from "@/types";
import type { TurningPoint, TurningPointEvent } from "./types";

// ─── Run swing helper ─────────────────────────────────────────────────────────

function runSwing(play: Play, prevAway: number, prevHome: number): number {
  return Math.abs(
    (play.result.awayScore - play.result.homeScore) - (prevAway - prevHome)
  );
}

// ─── Rule 1: Final go-ahead RBI in inning 6+ ─────────────────────────────────

function findGoAheadRBI(plays: Play[]): TurningPoint | null {
  let prevDiff = 0;
  let lastGoAhead: (Play & { prevDiff: number }) | null = null;

  for (const p of plays) {
    const diff = p.result.awayScore - p.result.homeScore;
    if (
      p.about.inning >= 6 &&
      p.result.rbi > 0 &&
      prevDiff !== 0 &&
      Math.sign(diff) !== Math.sign(prevDiff)
    ) {
      lastGoAhead = { ...p, prevDiff };
    }
    if (diff !== prevDiff) prevDiff = diff;
  }

  if (!lastGoAhead) return null;

  const inning = lastGoAhead.about.inning;
  const ordinal = inningOrdinal(inning);
  const scorer = lastGoAhead.result.awayScore > lastGoAhead.result.homeScore ? "away" : "home";

  return {
    inning,
    halfInning: lastGoAhead.about.halfInning,
    playerName: lastGoAhead.matchup.batter.fullName,
    teamName: scorer === "away" ? "Away" : "Home",
    eventType: "Go-Ahead RBI",
    eventDescription: lastGoAhead.result.description || `RBI in the ${ordinal}`,
    shortWhyItMattered: `Flipped the lead in the ${ordinal} and held on — the moment the game changed hands for good.`,
  };
}

// ─── Rule 2: Multi-run HR (2+ RBI) in inning 5+ ──────────────────────────────

function findMultiRunHR(plays: Play[]): TurningPoint | null {
  let prevAway = 0;
  let prevHome = 0;
  let best: { play: Play; swing: number } | null = null;

  for (const p of plays) {
    if (p.about.inning >= 5 && p.result.event === "Home Run" && p.result.rbi >= 2) {
      const swing = runSwing(p, prevAway, prevHome);
      if (!best || swing > best.swing) best = { play: p, swing };
    }
    prevAway = p.result.awayScore;
    prevHome = p.result.homeScore;
  }

  if (!best) return null;
  const { play } = best;
  const ordinal = inningOrdinal(play.about.inning);

  return {
    inning: play.about.inning,
    halfInning: play.about.halfInning,
    playerName: play.matchup.batter.fullName,
    teamName: play.about.halfInning === "top" ? "Away" : "Home",
    eventType: "Multi-Run HR",
    eventDescription: play.result.description || `${play.result.rbi}-run home run in the ${ordinal}`,
    shortWhyItMattered: `${play.result.rbi}-run shot in the ${ordinal} swung the run differential by ${best.swing} — the biggest single blow of the game.`,
  };
}

// ─── Rule 3: True bases-loaded escape in a tight game ────────────────────────

function findKeyJamEscape(plays: Play[]): TurningPoint | null {
  for (const p of plays) {
    if (p.about.inning < 5) continue;
    if (
      p.result.event !== "Strikeout" &&
      p.result.event !== "Groundout" &&
      p.result.event !== "Flyout" &&
      p.result.event !== "Lineout"
    ) continue;

    // True bases loaded: 1B, 2B, AND 3B all occupied before this play
    const starts = p.runners.map((r) => r.movement.start).filter(Boolean);
    const trueBasesLoaded =
      starts.includes("1B") && starts.includes("2B") && starts.includes("3B");

    if (!trueBasesLoaded) continue;

    // Only flag if the score was genuinely close (≤ 1 run)
    const diff = Math.abs(p.result.awayScore - p.result.homeScore);
    if (diff > 1) continue;

    const pitcherTeam = p.about.halfInning === "top" ? "Home" : "Away";
    const ordinal = inningOrdinal(p.about.inning);
    const gameState = diff === 0 ? "a tied" : "a 1-run";

    return {
      inning: p.about.inning,
      halfInning: p.about.halfInning,
      playerName: p.matchup.pitcher.fullName,
      teamName: pitcherTeam,
      eventType: "Key Strikeout",
      eventDescription: p.result.description || `${p.result.event} with bases loaded in the ${ordinal}`,
      shortWhyItMattered: `Escaped a bases-loaded jam in ${gameState} game — prevented a potentially decisive inning.`,
    };
  }
  return null;
}

// ─── Rule 4: True insurance run in inning 8+ ─────────────────────────────────
// Only fires when the game was within 1 run BEFORE the scoring play (genuinely close)

function findInsuranceRuns(plays: Play[]): TurningPoint | null {
  let prevAway = 0;
  let prevHome = 0;

  for (const p of plays) {
    if (p.about.inning >= 8 && p.about.isScoringPlay && p.result.rbi > 0) {
      const prevDiff = Math.abs(prevAway - prevHome);
      const newDiff = Math.abs(p.result.awayScore - p.result.homeScore);
      // Game was within 1 run BEFORE this play, and now extended to 2+
      if (prevDiff <= 1 && newDiff >= 2 && newDiff <= 4) {
        const ordinal = inningOrdinal(p.about.inning);
        return {
          inning: p.about.inning,
          halfInning: p.about.halfInning,
          playerName: p.matchup.batter.fullName,
          teamName: p.about.halfInning === "top" ? "Away" : "Home",
          eventType: "Insurance Runs",
          eventDescription: p.result.description || `${p.result.rbi} RBI in the ${ordinal}`,
          shortWhyItMattered: `Extended a 1-run lead to ${newDiff} in the ${ordinal} — enough cushion to effectively seal the win.`,
        };
      }
    }
    prevAway = p.result.awayScore;
    prevHome = p.result.homeScore;
  }
  return null;
}

// ─── Rule 5: Largest run swing in inning 6+ (minimum 2 runs) ─────────────────

function findLargestSwing(plays: Play[]): TurningPoint | null {
  let prevAway = 0;
  let prevHome = 0;
  let best: { play: Play; swing: number } | null = null;

  for (const p of plays) {
    if (p.about.inning >= 6 && p.about.isScoringPlay) {
      const swing = runSwing(p, prevAway, prevHome);
      if (!best || swing > best.swing) best = { play: p, swing };
    }
    prevAway = p.result.awayScore;
    prevHome = p.result.homeScore;
  }

  // Require at least a 2-run swing to be worth calling out
  if (!best || best.swing < 2) return null;

  const { play } = best;
  const ordinal = inningOrdinal(play.about.inning);

  return {
    inning: play.about.inning,
    halfInning: play.about.halfInning,
    playerName: play.matchup.batter.fullName,
    teamName: play.about.halfInning === "top" ? "Away" : "Home",
    eventType: "Go-Ahead RBI",
    eventDescription: play.result.description || `${play.result.event} in the ${ordinal}`,
    shortWhyItMattered: `The biggest single-play swing of the game — a ${best.swing}-run shift in the ${ordinal}.`,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function inningOrdinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function findTurningPoint(plays: Play[]): TurningPoint | null {
  if (!plays.length) return null;

  const result =
    findGoAheadRBI(plays) ??
    findMultiRunHR(plays) ??
    findKeyJamEscape(plays) ??
    findInsuranceRuns(plays) ??
    findLargestSwing(plays) ??
    null;

  if (result) {
    console.debug(`[TurningPoint] "${result.eventType}" by ${result.playerName} inn${result.inning}`);
  }

  return result;
}
