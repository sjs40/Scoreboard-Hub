/**
 * surprisingStat.ts — Part 6: Most Surprising Stat
 *
 * Surfaces the single most counter-intuitive or revealing stat-based finding
 * from the game. Picks from a ranked rule set — the highest-priority rule
 * that fires wins.
 *
 * Data source: boxscore (team totals: runs, hits, LOB, RISP)
 */

import type { GameBoxscore } from "@/types";
import type { SurprisingStat } from "./types";

// ─── Individual rules ─────────────────────────────────────────────────────────
// Each returns a SurprisingStat or null. Listed in priority order.

type SurprisingStatRule = (box: GameBoxscore) => SurprisingStat | null;

/** Won despite being outhit by 4+ */
const ruleOuthitButWon: SurprisingStatRule = (box) => {
  const awayWon = box.away.runs > box.home.runs;
  const winner = awayWon ? box.away : box.home;
  const loser = awayWon ? box.home : box.away;
  if (loser.hits - winner.hits >= 4) {
    return {
      title: "Won Despite Being Outhit",
      statLine: `${winner.abbr} won ${winner.runs}-${loser.runs} despite being outhit ${loser.hits}-${winner.hits}`,
      shortExplanation: "Timely hitting and/or dominant pitching made up the difference when contact was hard to come by.",
    };
  }
  return null;
};

/** Team stranded 10+ runners but still won */
const ruleHighLOBWin: SurprisingStatRule = (box) => {
  const awayWon = box.away.runs > box.home.runs;
  const winner = awayWon ? box.away : box.home;
  if (winner.lob >= 10) {
    return {
      title: "Stranded a Ton — Still Won",
      statLine: `${winner.abbr} stranded ${winner.lob} runners but won anyway`,
      shortExplanation: `Somehow escaped with the W despite leaving ${winner.lob} on base — pitching and clutch moments carried the day.`,
    };
  }
  return null;
};

/** Scored 5+ runs on 5 or fewer hits */
const ruleHighRunsLowHits: SurprisingStatRule = (box) => {
  for (const team of [box.away, box.home]) {
    if (team.runs >= 5 && team.hits <= 5) {
      return {
        title: "Big Runs, Few Hits",
        statLine: `${team.abbr} scored ${team.runs} runs on just ${team.hits} hits`,
        shortExplanation: "Walks, errors, and clutch execution let them manufacture runs without relying on base hits.",
      };
    }
  }
  return null;
};

/** One team went 0-for-something with RISP with multiple chances */
const ruleRISPduck: SurprisingStatRule = (box) => {
  for (const team of [box.away, box.home]) {
    if (team.rispAB >= 6 && team.rispHits === 0) {
      return {
        title: "Ice Cold with Runners On",
        statLine: `${team.abbr} went 0-for-${team.rispAB} with RISP`,
        shortExplanation: `Left the bases loaded repeatedly and couldn't convert a single run with scoring position — 0-for-${team.rispAB} killed their chances.`,
      };
    }
  }
  return null;
};

/** Final score was close but one team never trailed (detected via linescore) */
const ruleNeverTrailed: SurprisingStatRule = (box) => {
  if (!box.linescore) return null;
  const finalDiff = Math.abs(box.away.runs - box.home.runs);
  if (finalDiff > 2) return null; // only interesting if close final

  const awayWon = box.away.runs > box.home.runs;
  const { innings } = box.linescore;

  // Check if the winning team was always ahead after inning 1
  let winnerNeverBehind = true;
  let awayRunning = 0;
  let homeRunning = 0;
  for (const inn of innings) {
    awayRunning += inn.away.runs ?? 0;
    homeRunning += inn.home.runs ?? 0;
    // After inning 1, check if the eventual winner was ever behind
    if (inn.num >= 1) {
      if (awayWon && awayRunning < homeRunning) {
        winnerNeverBehind = false;
        break;
      }
      if (!awayWon && homeRunning < awayRunning) {
        winnerNeverBehind = false;
        break;
      }
    }
  }

  if (winnerNeverBehind && innings.length >= 6) {
    const winner = awayWon ? box.away : box.home;
    return {
      title: "Close Score, Never Really Close",
      statLine: `${winner.abbr} won ${winner.runs}-${awayWon ? box.home.runs : box.away.runs} and never trailed`,
      shortExplanation: "The final margin looked tight, but the winner had control throughout — they never gave it up once they had the lead.",
    };
  }
  return null;
};

/** Low-hit game overall (combined 10 or fewer hits) */
const rulePitchersDuel: SurprisingStatRule = (box) => {
  const combinedHits = box.away.hits + box.home.hits;
  if (combinedHits <= 9 && (box.away.runs + box.home.runs) >= 2) {
    return {
      title: "Pitchers Locked In",
      statLine: `Only ${combinedHits} combined hits in the entire game`,
      shortExplanation: "Batters couldn't find the barrel all night — pitching dominated in what was a true pitcher's duel.",
    };
  }
  return null;
};

/** Very high LOB for the losing team (squandered many chances) */
const ruleHighLOBLoss: SurprisingStatRule = (box) => {
  const awayWon = box.away.runs > box.home.runs;
  const loser = awayWon ? box.home : box.away;
  if (loser.lob >= 11) {
    return {
      title: "Left the Game on the Basepaths",
      statLine: `${loser.abbr} stranded ${loser.lob} runners in the loss`,
      shortExplanation: `A brutal ${loser.lob}-runner LOB total tells the story — they had every chance to win but couldn't bring them home.`,
    };
  }
  return null;
};

// ─── Main export ──────────────────────────────────────────────────────────────

const RULES: SurprisingStatRule[] = [
  ruleRISPduck,         // most specific / dramatic
  ruleOuthitButWon,
  ruleHighLOBWin,
  ruleHighRunsLowHits,
  ruleNeverTrailed,
  rulePitchersDuel,
  ruleHighLOBLoss,
];

export function findSurprisingStat(boxscore: GameBoxscore): SurprisingStat | null {
  for (const rule of RULES) {
    const result = rule(boxscore);
    if (result) {
      console.debug(`[SurprisingStat] "${result.title}" — ${result.statLine}`);
      return result;
    }
  }
  console.debug("[SurprisingStat] No surprising stat found");
  return null;
}
