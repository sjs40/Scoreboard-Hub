/**
 * whyItMattered.ts — Part 5: Why This Game Mattered
 *
 * Generates a short tag + explanation for the game's significance.
 * Uses team division info (from teamMap), recent form, and game-level data.
 *
 * Conservative: only applies tags when the data actually supports them.
 * Returns null if no tag is clearly warranted.
 *
 * Data sources:
 * - TeamBoxscore (team IDs) → teamMap.ts for divisionId
 * - TeamRecentForm (streak, form) → whyItMattered context
 * - LinescoreData (pitcher IP) → Ace Duel detection
 */

import { getTeam } from "@/api/teamMap";
import type { GameBoxscore } from "@/types";
import type { TeamRecentForm } from "@/api/teamRecentForm";
import type { WhyItMatteredResult, GameMatterTag, GameContext } from "./types";

// ─── Rule implementations ─────────────────────────────────────────────────────

/** Division Battle: both teams share the same division */
function checkDivisionBattle(boxscore: GameBoxscore): WhyItMatteredResult | null {
  const away = getTeam(boxscore.away.teamId);
  const home = getTeam(boxscore.home.teamId);
  if (away.divisionId === home.divisionId && away.divisionId !== 0) {
    return {
      tag: "Division Battle",
      shortExplanation: `${boxscore.away.abbr} and ${boxscore.home.abbr} are division rivals — every game in this matchup has playoff implications.`,
    };
  }
  return null;
}

/** Streak Snapped: one team entered on a 3+ game streak that ended here */
function checkStreakSnapped(
  boxscore: GameBoxscore,
  awayForm?: TeamRecentForm,
  homeForm?: TeamRecentForm
): WhyItMatteredResult | null {
  const awayWon = boxscore.away.runs > boxscore.home.runs;

  // Check if the losing team had a win streak coming in
  const loserForm = awayWon ? homeForm : awayForm;
  const winnerAbbr = awayWon ? boxscore.away.abbr : boxscore.home.abbr;
  const loserAbbr = awayWon ? boxscore.home.abbr : boxscore.away.abbr;

  if (!loserForm) return null;

  const streak = loserForm.currentStreak;
  const isWinStreak = streak.startsWith("W");
  const streakLen = parseInt(streak.slice(1), 10);

  if (isWinStreak && streakLen >= 3) {
    return {
      tag: "Streak Snapped",
      shortExplanation: `${winnerAbbr} snapped ${loserAbbr}'s ${streakLen}-game win streak — momentum shift in the standings.`,
    };
  }
  return null;
}

/** Bounce-Back Win: winning team had lost the previous game (streak was "L1") */
function checkBounceBack(
  boxscore: GameBoxscore,
  awayForm?: TeamRecentForm,
  homeForm?: TeamRecentForm
): WhyItMatteredResult | null {
  const awayWon = boxscore.away.runs > boxscore.home.runs;
  const winnerForm = awayWon ? awayForm : homeForm;
  const winnerAbbr = awayWon ? boxscore.away.abbr : boxscore.home.abbr;

  if (!winnerForm) return null;

  // Winner was on a short loss streak (bounced back)
  const streak = winnerForm.currentStreak;
  if (streak.startsWith("L") && parseInt(streak.slice(1), 10) >= 1) {
    return {
      tag: "Bounce-Back Win",
      shortExplanation: `${winnerAbbr} ended a losing skid with a much-needed W to stop the slide.`,
    };
  }
  return null;
}

/**
 * Ace Duel: low-scoring game (≤5 total runs) where both starters threw 6+ innings.
 * Data: first pitcher in each team's pitchers list is the starter.
 */
function checkAceDuel(boxscore: GameBoxscore): WhyItMatteredResult | null {
  const totalRuns = boxscore.away.runs + boxscore.home.runs;
  if (totalRuns > 5) return null;

  const awayStarter = boxscore.away.pitchers.find((p) => p.isStarter);
  const homeStarter = boxscore.home.pitchers.find((p) => p.isStarter);

  const awayIP = awayStarter?.pitching?.ipDecimal ?? 0;
  const homeIP = homeStarter?.pitching?.ipDecimal ?? 0;

  if (awayIP >= 6 && homeIP >= 6) {
    return {
      tag: "Ace Duel",
      shortExplanation: `Both starters went deep with strong lines in a low-scoring ${totalRuns}-run game — pitching took center stage.`,
    };
  }
  return null;
}

/** Momentum Builder: cold team (≤3 wins in last 10) picks up a win */
function checkMomentumBuilder(
  boxscore: GameBoxscore,
  awayForm?: TeamRecentForm,
  homeForm?: TeamRecentForm
): WhyItMatteredResult | null {
  const awayWon = boxscore.away.runs > boxscore.home.runs;
  const winnerForm = awayWon ? awayForm : homeForm;
  const winnerAbbr = awayWon ? boxscore.away.abbr : boxscore.home.abbr;

  if (!winnerForm) return null;

  if (winnerForm.last10Wins <= 3 && winnerForm.gamesSampled >= 5) {
    return {
      tag: "Momentum Builder",
      shortExplanation: `${winnerAbbr} had been struggling (${winnerForm.last10Wins}-${winnerForm.last10Losses} in L${winnerForm.gamesSampled}) — this win was a step toward turning things around.`,
    };
  }
  return null;
}

/** Needed Win: team on 3+ game losing streak picks up the win */
function checkNeededWin(
  boxscore: GameBoxscore,
  awayForm?: TeamRecentForm,
  homeForm?: TeamRecentForm
): WhyItMatteredResult | null {
  const awayWon = boxscore.away.runs > boxscore.home.runs;
  const winnerForm = awayWon ? awayForm : homeForm;
  const winnerAbbr = awayWon ? boxscore.away.abbr : boxscore.home.abbr;

  if (!winnerForm) return null;

  const streak = winnerForm.currentStreak;
  if (streak.startsWith("L") && parseInt(streak.slice(1), 10) >= 3) {
    return {
      tag: "Needed Win",
      shortExplanation: `${winnerAbbr} had lost ${parseInt(streak.slice(1), 10)} in a row — a desperately needed W to halt the skid.`,
    };
  }
  return null;
}

/** Statement Win: dominant team (8+ wins in last 10) beats another strong team */
function checkStatementWin(
  boxscore: GameBoxscore,
  awayForm?: TeamRecentForm,
  homeForm?: TeamRecentForm
): WhyItMatteredResult | null {
  const awayWon = boxscore.away.runs > boxscore.home.runs;
  const winnerForm = awayWon ? awayForm : homeForm;
  const loserForm = awayWon ? homeForm : awayForm;
  const winnerAbbr = awayWon ? boxscore.away.abbr : boxscore.home.abbr;
  const loserAbbr = awayWon ? boxscore.home.abbr : boxscore.away.abbr;

  if (!winnerForm || !loserForm) return null;

  if (winnerForm.last10Wins >= 8 && loserForm.last10Wins >= 6) {
    return {
      tag: "Statement Win",
      shortExplanation: `${winnerAbbr} (${winnerForm.last10Wins}-${winnerForm.last10Losses} L${winnerForm.gamesSampled}) topped a quality ${loserAbbr} team — a big win with standings implications.`,
    };
  }
  return null;
}

// ─── Main export ──────────────────────────────────────────────────────────────

/** Priority-ordered list of tags. First one that fires is used. */
export function computeWhyItMattered(
  boxscore: GameBoxscore,
  context?: GameContext
): WhyItMatteredResult | null {
  // Don't generate tags for tied games or scheduled games
  if (boxscore.away.runs === boxscore.home.runs) return null;

  const awayForm = context?.awayRecentForm;
  const homeForm = context?.homeRecentForm;

  const result =
    checkStreakSnapped(boxscore, awayForm, homeForm) ??
    checkStatementWin(boxscore, awayForm, homeForm) ??
    checkNeededWin(boxscore, awayForm, homeForm) ??
    checkAceDuel(boxscore) ??
    checkDivisionBattle(boxscore) ??
    checkBounceBack(boxscore, awayForm, homeForm) ??
    checkMomentumBuilder(boxscore, awayForm, homeForm) ??
    null;

  if (result) {
    console.debug(`[WhyItMattered] tag="${result.tag}"`);
  }

  return result;
}
