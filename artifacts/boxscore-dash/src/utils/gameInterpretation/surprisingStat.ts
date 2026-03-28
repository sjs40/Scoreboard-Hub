/**
 * surprisingStat.ts — Part 6: Most Surprising Stat
 *
 * Surfaces the single most counter-intuitive or revealing finding from the game.
 * Ranked rule set — highest priority rule that clears its quality bar wins.
 * Returns null if nothing genuinely surprising occurred — prefer no card over a weak one.
 *
 * Priority order (strongest signal first):
 *  1. Perfect 0-for RISP with large sample (≥ 5 AB)       → Ice Cold with Runners On
 *  2. Won despite being outhit by 4+                       → Won Despite Being Outhit
 *  3. Extreme LOB in a loss (≥ 13)                         → Left the Game on the Basepaths
 *  4. Near-0-for RISP (≤ 1 hit in 8+ AB)                  → Stranded Repeatedly
 *  5. Extreme LOB in a win (≥ 12)                          → Stranded a Ton — Still Won
 *  6. Big runs on very few hits (5+ R on ≤ 5 H)           → Big Runs, Few Hits
 *  7. Close final but winner never trailed                 → Close Score, Never Really Close
 *  8. True pitcher's duel (≤ 9 combined hits)              → Pitchers Locked In
 */

import type { GameBoxscore } from "@/types";
import type { SurprisingStat } from "./types";

type Rule = (box: GameBoxscore) => SurprisingStat | null;

// ─── Rule 1: 0-for RISP with large sample ─────────────────────────────────────

const ruleRISPShutout: Rule = (box) => {
  for (const team of [box.away, box.home]) {
    if (team.rispAB >= 5 && team.rispHits === 0) {
      return {
        title: "Ice Cold with Runners On",
        statLine: `${team.abbr} went 0-for-${team.rispAB} with RISP`,
        shortExplanation: `Left runners stranded all night without a single clutch hit — 0-for-${team.rispAB} with scoring position is as bad as it gets.`,
      };
    }
  }
  return null;
};

// ─── Rule 2: Won despite being outhit by 4+ ───────────────────────────────────

const ruleOuthitButWon: Rule = (box) => {
  const awayWon = box.away.runs > box.home.runs;
  const winner = awayWon ? box.away : box.home;
  const loser = awayWon ? box.home : box.away;
  if (loser.hits - winner.hits >= 4) {
    return {
      title: "Won Despite Being Outhit",
      statLine: `${winner.abbr} won ${winner.runs}-${loser.runs} despite being outhit ${loser.hits}-${winner.hits}`,
      shortExplanation: "Timely hitting and pitching made up for the contact gap — fewer hits, more runs.",
    };
  }
  return null;
};

// ─── Rule 3: Extreme LOB in a loss (≥ 13) ────────────────────────────────────

const ruleExtremeLOBLoss: Rule = (box) => {
  const awayWon = box.away.runs > box.home.runs;
  const loser = awayWon ? box.home : box.away;
  if (loser.lob >= 13) {
    return {
      title: "Left the Game on the Basepaths",
      statLine: `${loser.abbr} stranded ${loser.lob} runners in the loss`,
      shortExplanation: `A crushing ${loser.lob}-LOB night — they had chances but couldn't bring them home when it mattered.`,
    };
  }
  return null;
};

// ─── Rule 4: Near-0 RISP (≤ 1 hit in 8+ AB) ─────────────────────────────────

const ruleRISPNearDuck: Rule = (box) => {
  for (const team of [box.away, box.home]) {
    if (team.rispAB >= 8 && team.rispHits <= 1) {
      const pct = team.rispAB > 0 ? Math.round((team.rispHits / team.rispAB) * 100) : 0;
      return {
        title: "Stranded Repeatedly",
        statLine: `${team.abbr} went ${team.rispHits}-for-${team.rispAB} (${pct}%) with RISP`,
        shortExplanation: `${team.rispAB} at-bats with runners in scoring position and almost nothing to show — the opportunities were there, the results weren't.`,
      };
    }
  }
  return null;
};

// ─── Rule 5: Extreme LOB in a win (≥ 12) ─────────────────────────────────────

const ruleHighLOBWin: Rule = (box) => {
  const awayWon = box.away.runs > box.home.runs;
  const winner = awayWon ? box.away : box.home;
  if (winner.lob >= 12) {
    return {
      title: "Stranded a Ton — Still Won",
      statLine: `${winner.abbr} stranded ${winner.lob} runners yet still won`,
      shortExplanation: `Left ${winner.lob} on base and still came away with the W — pitching and a few timely moments carried the day.`,
    };
  }
  return null;
};

// ─── Rule 6: Scored 5+ runs on ≤ 5 hits ──────────────────────────────────────

const ruleHighRunsLowHits: Rule = (box) => {
  for (const team of [box.away, box.home]) {
    if (team.runs >= 5 && team.hits <= 5) {
      return {
        title: "Big Runs, Few Hits",
        statLine: `${team.abbr} scored ${team.runs} runs on just ${team.hits} hits`,
        shortExplanation: "Walks, errors, and aggressive baserunning manufactured runs without relying on base hits.",
      };
    }
  }
  return null;
};

// ─── Rule 7: Close final but winner never trailed ─────────────────────────────

const ruleNeverTrailed: Rule = (box) => {
  if (!box.linescore) return null;
  const finalDiff = Math.abs(box.away.runs - box.home.runs);
  if (finalDiff > 2) return null; // only interesting with a tight final

  const awayWon = box.away.runs > box.home.runs;
  const { innings } = box.linescore;
  if (innings.length < 7) return null; // need a full game sample

  let winnerNeverBehind = true;
  let awayRunning = 0;
  let homeRunning = 0;

  for (const inn of innings) {
    awayRunning += inn.away.runs ?? 0;
    homeRunning += inn.home.runs ?? 0;
    if (awayWon && awayRunning < homeRunning) { winnerNeverBehind = false; break; }
    if (!awayWon && homeRunning < awayRunning) { winnerNeverBehind = false; break; }
  }

  if (winnerNeverBehind) {
    const winner = awayWon ? box.away : box.home;
    const loserRuns = awayWon ? box.home.runs : box.away.runs;
    return {
      title: "Close Score, Never Really Close",
      statLine: `${winner.abbr} won ${winner.runs}-${loserRuns} and never trailed`,
      shortExplanation: "The tight final margin is a bit misleading — the winner had the lead the whole way and never gave the other side a real opening.",
    };
  }
  return null;
};

// ─── Rule 8: True pitcher's duel (≤ 9 combined hits) ─────────────────────────

const rulePitchersDuel: Rule = (box) => {
  const combinedHits = box.away.hits + box.home.hits;
  const totalRuns = box.away.runs + box.home.runs;
  // Must have at least some runs to distinguish a pitcher's duel from an unfinished game
  if (combinedHits <= 9 && totalRuns >= 1) {
    return {
      title: "Pitchers Locked In",
      statLine: `Only ${combinedHits} combined hits across all ${box.away.runs + box.home.runs} runs`,
      shortExplanation: "Batters couldn't find the barrel all night — a genuine pitcher's duel where contact was a premium.",
    };
  }
  return null;
};

// ─── Main export ──────────────────────────────────────────────────────────────

const RULES: Rule[] = [
  ruleRISPShutout,      // strongest signal: perfect 0-for
  ruleOuthitButWon,     // clearly counter-intuitive
  ruleExtremeLOBLoss,   // extreme waste (13+ LOB)
  ruleRISPNearDuck,     // near-perfect failure (≤1 in 8+)
  ruleHighLOBWin,       // very high LOB in a win (12+)
  ruleHighRunsLowHits,  // manufacturing runs without hits
  ruleNeverTrailed,     // close-looking but controlled
  rulePitchersDuel,     // low-hit game
];

export function findSurprisingStat(boxscore: GameBoxscore): SurprisingStat | null {
  for (const rule of RULES) {
    const result = rule(boxscore);
    if (result) {
      console.debug(`[SurprisingStat] "${result.title}" — ${result.statLine}`);
      return result;
    }
  }
  console.debug("[SurprisingStat] No qualifying stat found");
  return null;
}
