/**
 * gameOverview/winProfileTags.ts
 * Generates up to 2 win profile tags for the winning team (and optionally the loser).
 *
 * Each tag has a conservative guard to prevent false positives.
 * Tags are scored; the top 2 (highest-confidence) are returned.
 */

import type { TeamBoxscore, InningLine } from "@/types";
import type { GameOverviewInput, WinProfileResult, WinProfileTag } from "./types";
import { sumBatting, lateGameRuns, ledAfterInning } from "./helpers";

// ─── Individual tag evaluators ────────────────────────────────────────────────

interface TagCandidate {
  tag: WinProfileTag;
  score: number;   // confidence / strength — higher = return first
}

/**
 * Evaluate all possible win-profile tags for a team.
 * Returns only those whose guards pass, ordered by score.
 */
function evaluateTags(
  team: TeamBoxscore,
  opponent: TeamBoxscore,
  innings: InningLine[],
  isAway: boolean,
): TagCandidate[] {
  const agg     = sumBatting(team.batters);
  const oppAgg  = sumBatting(opponent.batters);

  const candidates: TagCandidate[] = [];

  // Timely Hitting — good RISP rate with meaningful sample
  if (team.rispAB >= 4 && team.rispHits / team.rispAB >= 0.35) {
    candidates.push({ tag: "Timely Hitting", score: team.rispHits / team.rispAB * 100 });
  }

  // Power Driven — HRs were a primary scoring vehicle
  // Guard: ≥2 HRs, OR ≥1 HR and HRs drove in ≥40% of runs
  if (agg.hr >= 2 || (agg.hr === 1 && team.runs > 0 && (agg.hr * 3) / team.runs >= 0.40)) {
    candidates.push({ tag: "Power Driven", score: agg.hr * 20 });
  }

  // Starter Dominance — starter went deep (≥6 IP) and was sharp (≤2 ER)
  const starter = team.pitchers[0];
  if (starter?.pitching && starter.pitching.ipDecimal >= 6.0 && starter.pitching.er <= 2) {
    candidates.push({
      tag: "Starter Dominance",
      // bonus for deeper starts
      score: Math.round((starter.pitching.ipDecimal - 6) * 20 + (2 - starter.pitching.er) * 15),
    });
  }

  // Bullpen Win — starter didn't go deep (<5 IP) but team still won
  // Guard: starter lasted <5 IP AND the lead was held (team wins)
  if (starter?.pitching && starter.pitching.ipDecimal < 5.0 && team.runs > opponent.runs) {
    candidates.push({ tag: "Bullpen Win", score: Math.round((5 - starter.pitching.ipDecimal) * 10) });
  }

  // Opponent Mistakes — opponent had ≥2 errors, and that contributed to the win
  if (opponent.errors >= 2) {
    candidates.push({ tag: "Opponent Mistakes", score: opponent.errors * 15 });
  }

  // Late Execution — scored ≥2 runs in innings 7+
  const lateRuns = lateGameRuns(innings, isAway, 7);
  if (lateRuns >= 2) {
    candidates.push({ tag: "Late Execution", score: lateRuns * 12 });
  }

  // Efficient Scoring — high runs-per-baserunner ratio
  const teamRunners = team.hits + agg.bb;
  const effRatio = teamRunners > 0 ? team.runs / teamRunners : 0;
  // Guard: scored ≥3 runs efficiently (not just low-hit flukes)
  if (team.runs >= 3 && effRatio >= 0.40) {
    candidates.push({ tag: "Efficient Scoring", score: Math.round(effRatio * 80) });
  }

  // Grinding Win — low scoring, tight game, winner had few tools
  // Guard: ≤3 runs, ≤7 hits, no HRs
  if (team.runs <= 3 && team.hits <= 7 && agg.hr === 0) {
    candidates.push({ tag: "Grinding Win", score: 40 });
  }

  return candidates.sort((a, b) => b.score - a.score);
}

// ─── Public builder ───────────────────────────────────────────────────────────

export function buildWinProfileTags(input: GameOverviewInput): WinProfileResult {
  const { away, home, innings } = input;

  const awayWins = away.runs > home.runs;
  const homeWins = home.runs > away.runs;

  const winner = awayWins ? away : homeWins ? home : null;
  const loser  = awayWins ? home : homeWins ? away : null;

  if (!winner || !loser) {
    return { winner: null, loser: null, winnerTags: [], loserTags: [] };
  }

  const isWinnerAway = winner.teamId === away.teamId;

  // Evaluate winner tags — take top 2
  const winnerCandidates = evaluateTags(winner, loser, innings, isWinnerAway);
  const winnerTags = winnerCandidates.slice(0, 2).map((c) => c.tag);

  // Evaluate loser tags — only include if the signal is strong (score ≥ 40)
  // This avoids forced/misleading tags for the losing team
  const loserCandidates = evaluateTags(loser, winner, innings, !isWinnerAway)
    .filter((c) => c.score >= 40);
  const loserTags = loserCandidates.slice(0, 1).map((c) => c.tag); // at most 1 for loser

  return {
    winner,
    loser,
    winnerTags,
    loserTags,
  };
}
