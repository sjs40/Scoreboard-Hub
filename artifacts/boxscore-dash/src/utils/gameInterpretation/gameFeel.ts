/**
 * gameFeel.ts — Part 2: Game Feel / Closeness
 *
 * Computes a rule-based tension score (0–100) and a set of qualitative labels
 * describing how the game unfolded.
 *
 * Primary data source: linescore (inning-by-inning runs)
 * Secondary: play-by-play (for late-game runner context)
 *
 * All rule weights are named constants for easy tuning.
 */

import type { LinescoreData, Play } from "@/types";
import type { GameFeelResult, GameFeelLabel, GameFeelFlag } from "./types";

// ─── Rule weights ─────────────────────────────────────────────────────────────

const WEIGHTS = {
  tiedAfter5: 20,
  tiedAfter7: 15,
  leadChangeAfter5: 15,      // per lead change (additive)
  tyingRunLate: 12,          // tying run on base in inning 8+
  goAheadRunLate: 10,        // go-ahead run at bat in inning 8+
  diffOneInning7plus: 8,
  diffTwoInning7plus: 5,
  earlyBlowout: -15,         // penalty: led by 5+ by inning 4 and controlled the game
} as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Build cumulative away/home score after each completed inning from linescore.
 * Returns array indexed 0..maxInning where index = inning number (1-based → [i]).
 * Index 0 is unused (game start, both 0-0).
 */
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

/** Returns the team leading at a given cumulative score (-1 away, 0 tied, 1 home) */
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
  // If no linescore data (scheduled/live without data), return neutral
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

  // ── Rule: lead changes after inning 5 ──
  let leadChangesAfter5 = 0;
  if (maxInning > 5) {
    let prevLead = leadState(cumulative[5] ?? { away: 0, home: 0 });
    for (let i = 6; i <= maxInning; i++) {
      const cur = cumulative[i];
      if (!cur) break;
      const curLead = leadState(cur);
      // A lead change requires moving from one side to the other (ties count as inflection)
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
  if (oneDiffLate) score += WEIGHTS.diffOneInning7plus;
  else if (twoDiffLate) score += WEIGHTS.diffTwoInning7plus;

  // ── Rule: tying / go-ahead run late (from play-by-play if available) ──
  let tyingRunLate = false;
  let goAheadRunLate = false;
  if (plays.length > 0) {
    const latePlays = plays.filter((p) => p.about.inning >= 8);
    for (const p of latePlays) {
      const awayLeads = p.result.awayScore > p.result.homeScore;
      const homeLeads = p.result.homeScore > p.result.awayScore;
      const tied = p.result.awayScore === p.result.homeScore;
      const isTop = p.about.halfInning === "top"; // away batting

      // Tying run on base: look at runner positions after this play
      const runnerBases = (p.runners ?? [])
        .map((r) => r.movement.end)
        .filter(Boolean);
      const anyRunnerOnBase = runnerBases.length > 0;

      // Go-ahead run: batter is the potential go-ahead if they're at bat when
      // the batting team is tied or 1 down
      if (isTop && (tied || awayLeads) && anyRunnerOnBase) tyingRunLate = true;
      if (!isTop && (tied || homeLeads) && anyRunnerOnBase) tyingRunLate = true;

      // Simpler check: was there a lead change or tie in a late play?
      if (p.about.isScoringPlay && p.about.inning >= 8) {
        if (tied) tyingRunLate = true;
        goAheadRunLate = true;
      }
    }
  } else {
    // Approximate from linescore: if 1-run game after inning 7, there was late pressure
    if (oneDiffLate && maxInning >= 8) {
      tyingRunLate = true;
      goAheadRunLate = true;
    }
  }
  if (tyingRunLate) score += WEIGHTS.tyingRunLate;
  if (goAheadRunLate) score += WEIGHTS.goAheadRunLate;

  // ── Rule: early blowout penalty ──
  // One team led by 5+ by inning 4 and that team's lead persisted
  let earlyBlowout = false;
  const afterInn4 = cumulative[Math.min(4, maxInning)];
  if (afterInn4 && Math.abs(afterInn4.away - afterInn4.home) >= 5 && maxInning >= 4) {
    // Check if the lead direction was maintained to the end
    const earlyLeader = leadState(afterInn4);
    const finalLeader = leadState({ away: finalAway, home: finalHome });
    if (earlyLeader === finalLeader && earlyLeader !== 0) {
      earlyBlowout = true;
      score += WEIGHTS.earlyBlowout;
    }
  }

  // ── Clamp to 0–100 ──
  score = Math.min(100, Math.max(0, score));

  // ── Primary label ──
  let primaryLabel: GameFeelLabel;
  if (score >= 75) primaryLabel = "Thriller";
  else if (score >= 55) primaryLabel = "Tight Game";
  else if (score >= 35) primaryLabel = "Competitive";
  else if (score >= 15) primaryLabel = "Mostly Controlled";
  else primaryLabel = "Not Really a Contest";

  // ── Supporting flags ──
  const supportingFlags: GameFeelFlag[] = [];

  // "Closer Than Final Score": final diff ≥ 3 but game was tense
  if (finalDiff >= 3 && score >= 55) {
    supportingFlags.push("Closer Than Final Score");
  }

  // "Closer Score Than Game": tight final but one team controlled most of it
  if (finalDiff <= 2 && score < 35 && earlyBlowout) {
    supportingFlags.push("Closer Score Than Game");
  }

  // "Late Pressure": tying/go-ahead run was in play in inning 8+
  if (tyingRunLate || goAheadRunLate) {
    supportingFlags.push("Late Pressure");
  }

  // ── One-sentence summary ──
  const summary = buildSummary(primaryLabel, supportingFlags, finalDiff, leadChangesAfter5, tiedAfter7);

  console.debug(`[GameFeel] tension=${score}, label="${primaryLabel}", flags=${supportingFlags.join("|")}`);

  return { tensionScore: Math.round(score), primaryLabel, supportingFlags, summary };
}

function buildSummary(
  label: GameFeelLabel,
  flags: GameFeelFlag[],
  finalDiff: number,
  leadChanges: number,
  tiedLate: boolean
): string {
  if (label === "Thriller") {
    if (flags.includes("Late Pressure")) {
      return "A nail-biter that came down to the final at-bats with the tying run in play.";
    }
    return tiedLate
      ? "A genuine thriller — the game was tied late and decided in the final innings."
      : `Back and forth all night with ${leadChanges} lead change${leadChanges !== 1 ? "s" : ""} after the 5th.`;
  }
  if (label === "Tight Game") {
    return flags.includes("Closer Than Final Score")
      ? `The final margin was ${finalDiff} runs but the game felt much closer than that.`
      : "A tightly contested game that stayed within reach most of the way.";
  }
  if (label === "Competitive") {
    return "A reasonably competitive game with moments of tension but no dramatic swings.";
  }
  if (label === "Mostly Controlled") {
    return flags.includes("Closer Score Than Game")
      ? "One team controlled the action even though the final score looked deceptively close."
      : "One team kept firm control for much of the game.";
  }
  return "One team dominated from early on — not much drama to speak of.";
}
