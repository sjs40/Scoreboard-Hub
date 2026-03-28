/**
 * gameOverview/gameSummaryStrip.ts
 * Produces a single-glance summary of the completed game:
 * winner, final score, feel label, the strongest key stat, and one takeaway sentence.
 */

import type { GameOverviewInput, GameSummaryStrip } from "./types";
import { sumBatting, teamBaserunners } from "./helpers";

// ─── Key stat selection ────────────────────────────────────────────────────────

/**
 * Returns the single most interesting concise stat string for this game.
 * Priority order — first rule that fires wins.
 */
function selectKeyStat(input: GameOverviewInput): string {
  const { away, home } = input;
  const awayAgg = sumBatting(away.batters);
  const homeAgg = sumBatting(home.batters);

  const winner   = away.runs > home.runs ? away  : home.runs > away.runs ? home  : null;
  const loser    = away.runs > home.runs ? home  : home.runs > away.runs ? away  : null;

  if (!winner || !loser) {
    // Tie — rare but handle gracefully
    return `Final: ${away.runs}–${home.runs}`;
  }

  // 1. Won despite being outhit by ≥3 hits
  if (winner.hits < loser.hits - 2) {
    return `Won despite being outhit ${winner.hits}–${loser.hits}`;
  }

  // 2. Losing team stranded an extreme number of runners (≥10 LOB)
  if (loser.lob >= 10) {
    return `${loser.abbr} left ${loser.lob} runners stranded`;
  }

  // 3. Winner scored ≥4 runs on ≤5 hits — efficiency story
  if (winner.runs >= 4 && winner.hits <= 5) {
    return `${winner.abbr} scored ${winner.runs} on just ${winner.hits} hits`;
  }

  // 4. Losing team had a terrible RISP performance (≤25 % with ≥5 AB)
  if (loser.rispAB >= 5 && loser.rispHits / loser.rispAB <= 0.25) {
    return `${loser.abbr} went ${loser.rispHits}-for-${loser.rispAB} with RISP`;
  }

  // 5. Winner had outstanding RISP (≥50% with ≥4 AB)
  if (winner.rispAB >= 4 && winner.rispHits / winner.rispAB >= 0.50) {
    return `${winner.abbr} went ${winner.rispHits}-for-${winner.rispAB} with RISP`;
  }

  // 6. Winner went wire-to-wire (led after every inning that was played)
  // Check that the winner led after inning 1 and never trailed
  const { innings } = input;
  if (innings.length >= 3) {
    const isWinnerAway = winner.teamId === away.teamId;
    let awayTotal = 0, homeTotal = 0;
    let neverTrailed = true;
    for (const inn of innings) {
      awayTotal += inn.away.runs ?? 0;
      homeTotal += inn.home.runs ?? 0;
      const winnerScore  = isWinnerAway ? awayTotal : homeTotal;
      const loserScore   = isWinnerAway ? homeTotal : awayTotal;
      if (loserScore > winnerScore) { neverTrailed = false; break; }
    }
    if (neverTrailed && awayTotal !== homeTotal) {
      return `${winner.abbr} never trailed`;
    }
  }

  // 7. Walk-off or extra-innings finish
  // (innings already in scope from above)
  const isExtraInnings = innings.length > 9;
  const lastInn = innings[innings.length - 1];
  const homeWalkOff =
    lastInn &&
    (lastInn.home.runs ?? 0) > 0 &&
    home.runs > away.runs &&
    winner.teamId === home.teamId;

  if (isExtraInnings) {
    return `${winner.abbr} win in extra innings (${innings.length})`;
  }
  if (homeWalkOff) {
    return `${winner.abbr} walk it off in the 9th`;
  }

  // 8. Power-heavy win (≥2 HRs from winner)
  const totalHR = (winner.teamId === away.teamId ? awayAgg : homeAgg).hr;
  if (totalHR >= 2) {
    return `${winner.abbr} hit ${totalHR} home runs`;
  }

  // 9. Low-scoring grinder
  if (winner.runs <= 2) {
    return `A ${winner.runs}–${loser.runs} pitchers' duel`;
  }

  // Fallback
  return `${winner.abbr} wins ${winner.runs}–${loser.runs}`;
}

// ─── Key takeaway ──────────────────────────────────────────────────────────────

/** One short plain-English explanation of why the winner won. */
function selectKeyTakeaway(input: GameOverviewInput): string {
  const { away, home } = input;
  const winner = away.runs > home.runs ? away : home.runs > away.runs ? home : null;
  const loser  = away.runs > home.runs ? home : home.runs > away.runs ? away : null;

  if (!winner || !loser) return "A competitive game from both sides";

  const awayRunners = teamBaserunners(away);
  const homeRunners = teamBaserunners(home);
  const winnerRunners = winner.teamId === away.teamId ? awayRunners : homeRunners;
  const loserRunners  = winner.teamId === away.teamId ? homeRunners : awayRunners;

  // Loser created more opportunities but couldn't convert
  if (loserRunners > winnerRunners + 3 && loser.runs < winner.runs) {
    return `${loser.abbr} created pressure but couldn't convert`;
  }

  // Winner much more efficient with fewer runners on
  if (winnerRunners <= loserRunners && winner.runs > loser.runs) {
    return `${winner.abbr} made the most of their opportunities`;
  }

  // RISP failure was decisive
  if (loser.rispAB >= 5 && loser.rispHits / loser.rispAB <= 0.20) {
    return `${loser.abbr} couldn't cash in runners in scoring position`;
  }

  // Late-inning runs decided it
  const { innings } = input;
  const lateAwayRuns = innings.filter(i=>i.num>=7).reduce((s,i)=>s+(i.away.runs??0),0);
  const lateHomeRuns = innings.filter(i=>i.num>=7).reduce((s,i)=>s+(i.home.runs??0),0);
  const winnerLateRuns = winner.teamId === away.teamId ? lateAwayRuns : lateHomeRuns;
  if (winnerLateRuns >= 2) {
    return `${winner.abbr} came through when it mattered most`;
  }

  // Dominant from early (wire-to-wire)
  const winnerAgg = sumBatting(winner.batters);
  if (winner.hits > loser.hits + 4) {
    return `${winner.abbr} dominated with ${winner.hits} hits`;
  }

  if (winnerAgg.hr >= 2) {
    return `${winner.abbr} powered their way to victory`;
  }

  return `${winner.abbr} were the better team today`;
}

// ─── Derived feel label ────────────────────────────────────────────────────────

/**
 * If gameFeel wasn't pre-computed, derive a rough label from the final score gap.
 * This is a safe fallback — the real gameFeel engine is much more nuanced.
 */
function derivedFeelLabel(away: number, home: number): string {
  const diff = Math.abs(away - home);
  if (diff === 0) return "Tied";
  if (diff === 1) return "Tight Game";
  if (diff === 2) return "Competitive";
  if (diff <= 4) return "Mostly Controlled";
  return "Not Really a Contest";
}

// ─── Public builder ───────────────────────────────────────────────────────────

export function buildGameSummaryStrip(input: GameOverviewInput): GameSummaryStrip {
  const { away, home } = input;

  const winner: "away" | "home" | "tie" =
    away.runs > home.runs ? "away" : home.runs > away.runs ? "home" : "tie";

  const winnerName =
    winner === "away" ? away.teamName :
    winner === "home" ? home.teamName :
    "Tie";

  return {
    winner,
    winnerName,
    finalScore: { away: away.runs, home: home.runs },
    feelLabel:    input.feelLabel ?? derivedFeelLabel(away.runs, home.runs),
    keyStat:      selectKeyStat(input),
    keyTakeaway:  selectKeyTakeaway(input),
  };
}
