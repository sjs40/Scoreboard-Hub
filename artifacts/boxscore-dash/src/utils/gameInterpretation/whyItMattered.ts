/**
 * whyItMattered.ts — Part 5: Why This Game Mattered
 *
 * Generates a short tag + explanation for the game's significance.
 * Conservative: only applies tags when data clearly supports them.
 * Returns null if no tag is warranted — prefer no card over a weak one.
 *
 * Data sources:
 * - GameBoxscore (team IDs, runs, pitchers)
 * - TeamRecentForm (streak, last-10 record)
 * - teamMap.ts (divisionId)
 */

import { getTeam } from "@/api/teamMap";
import type { GameBoxscore } from "@/types";
import type { TeamRecentForm } from "@/api/teamRecentForm";
import type { WhyItMatteredResult, GameContext } from "./types";

// ─── Rule implementations ─────────────────────────────────────────────────────

/** Streak Snapped: losing team had a 3+ win streak entering this game */
function checkStreakSnapped(
  boxscore: GameBoxscore,
  awayForm?: TeamRecentForm,
  homeForm?: TeamRecentForm
): WhyItMatteredResult | null {
  const awayWon = boxscore.away.runs > boxscore.home.runs;
  const loserForm = awayWon ? homeForm : awayForm;
  const winnerAbbr = awayWon ? boxscore.away.abbr : boxscore.home.abbr;
  const loserAbbr = awayWon ? boxscore.home.abbr : boxscore.away.abbr;
  if (!loserForm) return null;

  const streak = loserForm.currentStreak;
  const streakLen = parseInt(streak.slice(1), 10);
  if (streak.startsWith("W") && streakLen >= 3) {
    return {
      tag: "Streak Snapped",
      shortExplanation: `${winnerAbbr} ended ${loserAbbr}'s ${streakLen}-game win streak — a meaningful shift heading into the next series.`,
    };
  }
  return null;
}

/** Statement Win: winner is hot (8+ in L10) over a quality opponent (6+ in L10) */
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

  if (winnerForm.last10Wins >= 8 && loserForm.last10Wins >= 6 && winnerForm.gamesSampled >= 7) {
    return {
      tag: "Statement Win",
      shortExplanation: `${winnerAbbr} (${winnerForm.last10Wins}-${winnerForm.last10Losses} L${winnerForm.gamesSampled}) beat a quality ${loserAbbr} squad — a win with real standings weight.`,
    };
  }
  return null;
}

/** Needed Win: team breaks a 3+ game losing streak */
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
  const streakLen = parseInt(streak.slice(1), 10);
  // Only fire for a genuine skid (L3+), not every team that lost yesterday
  if (streak.startsWith("L") && streakLen >= 3) {
    return {
      tag: "Needed Win",
      shortExplanation: `${winnerAbbr} snapped a ${streakLen}-game skid — a much-needed W to stop the slide.`,
    };
  }
  return null;
}

/**
 * Ace Duel: low-scoring game (≤ 5 total runs) where both starters went deep (6+ IP).
 * Both conditions must be clearly met.
 */
function checkAceDuel(boxscore: GameBoxscore): WhyItMatteredResult | null {
  const totalRuns = boxscore.away.runs + boxscore.home.runs;
  if (totalRuns > 5) return null;

  const awayStarter = boxscore.away.pitchers.find((p) => p.isStarter);
  const homeStarter = boxscore.home.pitchers.find((p) => p.isStarter);
  const awayIP = awayStarter?.pitching?.ipDecimal ?? 0;
  const homeIP = homeStarter?.pitching?.ipDecimal ?? 0;

  if (awayIP >= 6 && homeIP >= 6) {
    const awayName = awayStarter?.name ?? boxscore.away.abbr;
    const homeName = homeStarter?.name ?? boxscore.home.abbr;
    return {
      tag: "Ace Duel",
      shortExplanation: `${awayName} and ${homeName} both went 6+ innings in a ${totalRuns}-run game — pitching took center stage all night.`,
    };
  }
  return null;
}

/**
 * Division Battle: both teams in the same division AND the game was close (≤ 2 runs)
 * OR one team is on a notable streak (3+).
 * Without at least one of these qualifiers, divisional games are too common to call out.
 */
function checkDivisionBattle(
  boxscore: GameBoxscore,
  awayForm?: TeamRecentForm,
  homeForm?: TeamRecentForm
): WhyItMatteredResult | null {
  const away = getTeam(boxscore.away.teamId);
  const home = getTeam(boxscore.home.teamId);
  if (away.divisionId !== home.divisionId || away.divisionId === 0) return null;

  const finalDiff = Math.abs(boxscore.away.runs - boxscore.home.runs);
  const awayStreakLen = awayForm ? parseInt(awayForm.currentStreak.slice(1), 10) : 0;
  const homeStreakLen = homeForm ? parseInt(homeForm.currentStreak.slice(1), 10) : 0;
  const hasNotableStreak = awayStreakLen >= 3 || homeStreakLen >= 3;

  // Only flag if it was tight OR someone had momentum
  if (finalDiff <= 2 || hasNotableStreak) {
    return {
      tag: "Division Battle",
      shortExplanation: `${boxscore.away.abbr} vs ${boxscore.home.abbr} — division rivals, every result shifts the standings picture.`,
    };
  }
  return null;
}

/**
 * Bounce-Back Win: winner broke a losing streak of at least 2 games.
 * L1 is too common — anyone can lose one game. Require L2+.
 */
function checkBounceBack(
  boxscore: GameBoxscore,
  awayForm?: TeamRecentForm,
  homeForm?: TeamRecentForm
): WhyItMatteredResult | null {
  const awayWon = boxscore.away.runs > boxscore.home.runs;
  const winnerForm = awayWon ? awayForm : homeForm;
  const winnerAbbr = awayWon ? boxscore.away.abbr : boxscore.home.abbr;
  if (!winnerForm) return null;

  const streak = winnerForm.currentStreak;
  const streakLen = parseInt(streak.slice(1), 10);
  if (streak.startsWith("L") && streakLen >= 2) {
    return {
      tag: "Bounce-Back Win",
      shortExplanation: `${winnerAbbr} had dropped ${streakLen} straight — this W stops the slide before it becomes a real concern.`,
    };
  }
  return null;
}

/** Momentum Builder: struggling team (≤ 3 wins in L10) picks up a W */
function checkMomentumBuilder(
  boxscore: GameBoxscore,
  awayForm?: TeamRecentForm,
  homeForm?: TeamRecentForm
): WhyItMatteredResult | null {
  const awayWon = boxscore.away.runs > boxscore.home.runs;
  const winnerForm = awayWon ? awayForm : homeForm;
  const winnerAbbr = awayWon ? boxscore.away.abbr : boxscore.home.abbr;
  if (!winnerForm) return null;

  if (winnerForm.last10Wins <= 3 && winnerForm.gamesSampled >= 7) {
    const record = `${winnerForm.last10Wins}-${winnerForm.last10Losses} in L${winnerForm.gamesSampled}`;
    return {
      tag: "Momentum Builder",
      shortExplanation: `${winnerAbbr} had been struggling (${record}) — any win matters when you're trying to find your footing.`,
    };
  }
  return null;
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function computeWhyItMattered(
  boxscore: GameBoxscore,
  context?: GameContext
): WhyItMatteredResult | null {
  if (boxscore.away.runs === boxscore.home.runs) return null;

  const awayForm = context?.awayRecentForm;
  const homeForm = context?.homeRecentForm;

  // Priority order: most specific / dramatic first
  const result =
    checkStreakSnapped(boxscore, awayForm, homeForm) ??
    checkStatementWin(boxscore, awayForm, homeForm) ??
    checkNeededWin(boxscore, awayForm, homeForm) ??
    checkAceDuel(boxscore) ??
    checkDivisionBattle(boxscore, awayForm, homeForm) ??
    checkBounceBack(boxscore, awayForm, homeForm) ??
    checkMomentumBuilder(boxscore, awayForm, homeForm) ??
    null;

  if (result) console.debug(`[WhyItMattered] tag="${result.tag}"`);
  return result;
}
