/**
 * gameFeel.ts — Part 2: Game Feel / Closeness
 *
 * Computes a rule-based tension score (0–100) and a set of qualitative labels
 * describing how the game unfolded.
 *
 * Primary data source: linescore (inning-by-inning runs)
 * Secondary: play-by-play (for late-game runner context)
 */

import type { LinescoreData, Play } from "@/types";
import type { GameFeelResult, GameFeelLabel, GameFeelFlag } from "./types";

// ─── Rule weights ─────────────────────────────────────────────────────────────

const WEIGHTS = {
  tiedAfter5:       18,   // score tied entering 6th
  tiedAfter7:       15,   // score tied entering 8th
  tiedInNinth:      28,   // score tied at any point in inning 9+
  leadChangeAfter5: 15,   // per lead change after inning 5 (additive)
  tyingRunLate:     12,   // score tied in inning 8+ (from play-by-play)
  goAheadRunLate:   10,   // go-ahead scoring play in inning 8+ when diff ≤ 2
  diffOneInning7:    8,   // 1-run game at any point in inning 7+
  diffTwoInning7:    4,   // 2-run game at any point in inning 7+
  earlyBlowout:    -18,   // penalty: led by 5+ by inning 4, lead held
  minFloor1Run:    20,    // floor: any 1-run final always scores ≥ 20
  minFloor2Run:    10,    // floor: any 2-run final always scores ≥ 10
} as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildCumulativeScores(innings: LinescoreData["innings"]): Array<{ away: number; home: number }> {
  const scores: Array<{ away: number; home: number }> = [{ away: 0, home: 0 }];
  let awayTotal = 0;
  let homeTotal = 0;
  for (const inn of innings) {
    awayTotal += inn.away.runs ?? 0;
    homeTotal += inn.home.runs ?? 0;
    scores[inn.num] = { away: awayTotal, home: homeTotal };
  }
  return scores;
}

function leadState(s: { away: number; home: number }): -1 | 0 | 1 {
  if (s.away > s.home) return -1;
  if (s.home > s.away) return 1;
  return 0;
}

// ─── Main computation ─────────────────────────────────────────────────────────

export function computeGameFeel(
  linescore: LinescoreData | null,
  plays: Play[]
): GameFeelResult {
  if (!linescore || linescore.innings.length === 0) {
    return {
      tensionScore: 50,
      primaryLabel: "Competitive",
      supportingFlags: [],
      summary: "Insufficient data to analyze game flow.",
    };
  }

  const cumulative = buildCumulativeScores(linescore.innings);
  const maxInning = linescore.innings.length;
  const finalAway = linescore.away.runs;
  const finalHome = linescore.home.runs;
  const finalDiff = Math.abs(finalAway - finalHome);

  let score = 0;

  // ── Rule: tied after 5 innings ──
  const afterInn5 = cumulative[Math.min(5, maxInning)];
  const tiedAfter5 = !!afterInn5 && afterInn5.away === afterInn5.home && maxInning >= 5;
  if (tiedAfter5) score += WEIGHTS.tiedAfter5;

  // ── Rule: tied after 7 innings ──
  const afterInn7 = cumulative[Math.min(7, maxInning)];
  const tiedAfter7 = !!afterInn7 && afterInn7.away === afterInn7.home && maxInning >= 7;
  if (tiedAfter7) score += WEIGHTS.tiedAfter7;

  // ── Rule: tied at any point in inning 9+ (walk-off territory) ──
  let tiedInNinth = false;
  for (let i = 9; i <= maxInning; i++) {
    const s = cumulative[i];
    if (s && s.away === s.home) { tiedInNinth = true; break; }
  }
  // Also check from play-by-play: a tie score at any inning 9+ play
  if (!tiedInNinth && plays.length > 0) {
    for (const p of plays) {
      if (p.about.inning >= 9 && p.result.awayScore === p.result.homeScore) {
        tiedInNinth = true; break;
      }
    }
  }
  if (tiedInNinth) score += WEIGHTS.tiedInNinth;

  // ── Rule: lead changes after inning 5 ──
  let leadChangesAfter5 = 0;
  if (maxInning > 5) {
    let prevLead = leadState(cumulative[5] ?? { away: 0, home: 0 });
    for (let i = 6; i <= maxInning; i++) {
      const cur = cumulative[i];
      if (!cur) break;
      const curLead = leadState(cur);
      if (curLead !== 0 && curLead !== prevLead && prevLead !== 0) {
        leadChangesAfter5++;
      }
      if (curLead !== 0) prevLead = curLead;
    }
  }
  score += leadChangesAfter5 * WEIGHTS.leadChangeAfter5;

  // ── Rule: score differential was 1 or 2 in inning 7+ ──
  let oneDiffLate = false;
  let twoDiffLate = false;
  for (let i = 7; i <= maxInning; i++) {
    const s = cumulative[i];
    if (!s) break;
    const diff = Math.abs(s.away - s.home);
    if (diff === 1) oneDiffLate = true;
    if (diff <= 2) twoDiffLate = true;
  }
  if (oneDiffLate) score += WEIGHTS.diffOneInning7;
  else if (twoDiffLate) score += WEIGHTS.diffTwoInning7;

  // ── Rule: tying / go-ahead run late (from play-by-play if available) ──
  // Fix: only fire for go-ahead when the game was genuinely close at that point (diff ≤ 2)
  let tyingRunLate = false;
  let goAheadRunLate = false;
  if (plays.length > 0) {
    const latePlays = plays.filter((p) => p.about.inning >= 8);
    for (const p of latePlays) {
      if (p.about.isScoringPlay) {
        const diffNow = Math.abs(p.result.awayScore - p.result.homeScore);
        if (p.result.awayScore === p.result.homeScore) {
          tyingRunLate = true;  // game tied by this scoring play
        }
        if (diffNow <= 2) {
          goAheadRunLate = true; // genuinely tight late scoring
        }
      }
    }
  } else {
    // Approximate from linescore: 1-run game at inning 8+ implies late pressure
    if (oneDiffLate && maxInning >= 8) {
      tyingRunLate = false;    // can't confirm from linescore alone
      goAheadRunLate = true;
    }
  }
  if (tyingRunLate) score += WEIGHTS.tyingRunLate;
  if (goAheadRunLate) score += WEIGHTS.goAheadRunLate;

  // ── Rule: early blowout penalty ──
  let earlyBlowout = false;
  const afterInn4 = cumulative[Math.min(4, maxInning)];
  if (afterInn4 && Math.abs(afterInn4.away - afterInn4.home) >= 5 && maxInning >= 4) {
    const earlyLeader = leadState(afterInn4);
    const finalLeader = leadState({ away: finalAway, home: finalHome });
    if (earlyLeader === finalLeader && earlyLeader !== 0) {
      earlyBlowout = true;
      score += WEIGHTS.earlyBlowout;
    }
  }

  // ── Floor: any close final score deserves a minimum tension floor ──
  if (finalDiff <= 1) score = Math.max(score, WEIGHTS.minFloor1Run);
  else if (finalDiff <= 2) score = Math.max(score, WEIGHTS.minFloor2Run);

  // ── Clamp to 0–100 ──
  score = Math.min(100, Math.max(0, score));

  // ── Primary label ──
  let primaryLabel: GameFeelLabel;
  if (score >= 75) primaryLabel = "Thriller";
  else if (score >= 46) primaryLabel = "Tight Game";
  else if (score >= 30) primaryLabel = "Competitive";
  else if (score >= 15) primaryLabel = "Mostly Controlled";
  else primaryLabel = "Not Really a Contest";

  // ── Supporting flags ──
  const supportingFlags: GameFeelFlag[] = [];

  // "Closer Than Final Score": final diff ≥ 3 but game was genuinely tense
  if (finalDiff >= 3 && score >= 46) {
    supportingFlags.push("Closer Than Final Score");
  }

  // "Closer Score Than Game": tight final but one team controlled it throughout
  if (finalDiff <= 2 && score < 32 && earlyBlowout) {
    supportingFlags.push("Closer Score Than Game");
  }

  // "Late Pressure": only when there was genuine competitive late-game action
  if ((tyingRunLate || goAheadRunLate) && score >= 30) {
    supportingFlags.push("Late Pressure");
  }

  // ── Summary ──
  const summary = buildSummary({
    label: primaryLabel,
    flags: supportingFlags,
    finalDiff,
    leadChanges: leadChangesAfter5,
    tiedAfter7,
    tiedInNinth,
    earlyBlowout,
    maxInning,
    goAheadRunLate,
  });

  console.debug(`[GameFeel] tension=${score}, label="${primaryLabel}", flags=${supportingFlags.join("|")}`);

  return { tensionScore: Math.round(score), primaryLabel, supportingFlags, summary };
}

// ─── Summary builder (specific, not generic) ──────────────────────────────────

interface SummaryInput {
  label: GameFeelLabel;
  flags: GameFeelFlag[];
  finalDiff: number;
  leadChanges: number;
  tiedAfter7: boolean;
  tiedInNinth: boolean;
  earlyBlowout: boolean;
  maxInning: number;
  goAheadRunLate: boolean;
}

function buildSummary(d: SummaryInput): string {
  const { label, flags, finalDiff, leadChanges, tiedAfter7, tiedInNinth, earlyBlowout, maxInning } = d;

  if (label === "Thriller") {
    if (tiedInNinth) {
      return `Tied in the ${maxInning > 9 ? maxInning + "th" : "9th"} — a walk-off finish decided this one in the final frame.`;
    }
    if (tiedAfter7 && leadChanges > 0) {
      return `Still tied after seven and flipped ${leadChanges} time${leadChanges !== 1 ? "s" : ""} in the stretch — as tight as it gets.`;
    }
    if (leadChanges >= 2) {
      return `Lead changed ${leadChanges} times after the 5th — a genuine back-and-forth battle through the final out.`;
    }
    return "The tying run was in play deep into the game — a nail-biter settled in the closing innings.";
  }

  if (label === "Tight Game") {
    if (tiedInNinth) {
      return "Tied late and decided by a single run — neither side had a comfortable moment down the stretch.";
    }
    if (flags.includes("Closer Than Final Score")) {
      return `The final margin of ${finalDiff} doesn't tell the full story — the game was within reach for most of the night.`;
    }
    if (tiedAfter7) {
      return "Still tied entering the 8th, then settled in the final couple of innings.";
    }
    return `Stayed within one or two runs through the late innings — a tight game throughout.`;
  }

  if (label === "Competitive") {
    if (leadChanges > 0) {
      return `The lead swapped ${leadChanges} time${leadChanges !== 1 ? "s" : ""} after the 5th but ultimately one side pulled away without a last-inning scare.`;
    }
    return "A reasonably competitive game — no dramatic late swings, but both sides had their moments.";
  }

  if (label === "Mostly Controlled") {
    if (flags.includes("Closer Score Than Game")) {
      return `One team had firm control for most of the game — the tight final margin is a bit misleading.`;
    }
    if (finalDiff <= 1) {
      return `The 1-run margin looks tight but the winner kept the upper hand for most of the game.`;
    }
    return "One team maintained an edge throughout — the outcome was in little doubt past the early innings.";
  }

  // "Not Really a Contest"
  if (earlyBlowout) {
    return "The lead built early and never looked in danger — a comfortable wire-to-wire win.";
  }
  return `A lopsided result — the ${finalDiff}-run margin reflects a game that was rarely competitive.`;
}
