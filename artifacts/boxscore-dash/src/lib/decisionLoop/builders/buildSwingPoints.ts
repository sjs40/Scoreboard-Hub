/**
 * buildSwingPoints
 *
 * Generates 2–3 concrete, game-specific swing points from the existing
 * PreviewGameContext.  Each swing point is a conditional narrative:
 *   condition  → "If [event occurs]..."
 *   impact     → "then [game-state consequence follows]"
 *   direction  → positive / negative / neutral for the lean team
 *
 * Generation priority:
 *   1. Lean team starter durability (exits before 6th → thesis risk)
 *   2. Bullpen freshness gap (stays close → fresher side benefits)
 *   3. Archetype-specific conditional (volatile/duel/favorite-specific)
 *
 * Max 3 points per game.  A point is suppressed if the underlying signal
 * doesn't clear its threshold, keeping the list tight and meaningful.
 */

import type { PreviewGameContext } from "@/lib/preview/types";
import type { SwingPoint }         from "../types/swingPoints";
import { STARTER, BULLPEN }        from "../weights";

export function buildSwingPoints(ctx: PreviewGameContext): SwingPoint[] {
  const points: SwingPoint[] = [];

  const {
    edgeIndicator,
    starterAdvantage,
    bullpenDifferential,
    predictedGameScript,
    homeTeamId,
    homeTeamAbbr,
    awayTeamAbbr,
  } = ctx;

  const isHomeLean  = edgeIndicator.leanTeamId === homeTeamId;
  const leanAbbr    = isHomeLean ? homeTeamAbbr : awayTeamAbbr;
  const undogAbbr   = isHomeLean ? awayTeamAbbr : homeTeamAbbr;
  const archetype   = predictedGameScript?.archetype ?? null;

  const leanSt      = isHomeLean ? starterAdvantage?.homeStarter  : starterAdvantage?.awayStarter;
  const undogSt     = isHomeLean ? starterAdvantage?.awayStarter  : starterAdvantage?.homeStarter;
  const homeSt      = starterAdvantage?.homeStarter;
  const awaySt      = starterAdvantage?.awayStarter;

  // ── 1. Lean team starter durability ──────────────────────────────────────
  //    If the lean-team starter is durable (≥ 6 IP/gs), going deep is a
  //    positive signal.  If their starter is short (≤ 5 IP/gs), early exit
  //    is a real thesis risk.

  const leanStAvgIp = leanSt?.keyStats?.avgInningsPerStart;
  if (leanStAvgIp != null && leanStAvgIp >= STARTER.DURABLE_IP) {
    const lastName = leanSt?.pitcherName.split(" ").pop() ?? leanAbbr;
    points.push({
      condition: `If ${lastName} gets through six innings efficiently`,
      impact:
        `${leanAbbr} relieves with a rested bullpen and the model's team-quality ` +
        `edge becomes the decisive late factor.`,
      direction: "positive",
    });
  } else if (leanStAvgIp != null && leanStAvgIp <= STARTER.SHORT_DURABILITY) {
    const lastName = leanSt?.pitcherName.split(" ").pop() ?? leanAbbr;
    points.push({
      condition: `If ${lastName} exits before the sixth inning`,
      impact:
        `the bullpen enters before expected — a potential advantage for ` +
        `${undogAbbr} if their arms are fresher or deeper tonight.`,
      direction: "negative",
    });
  } else if (leanStAvgIp == null && leanSt != null) {
    // IP data missing but starter is present — warn about uncertainty
    points.push({
      condition: `If ${leanAbbr}'s starter struggles in the early innings`,
      impact:
        `the thesis shifts onto the bullpen — monitor pitch count and contact ` +
        `rate through the third inning.`,
      direction: "negative",
    });
  }

  // ── 2. Bullpen freshness edge ────────────────────────────────────────────
  //    Only fire if there's a meaningful gap between the two bullpens.

  if (bullpenDifferential) {
    const homeFresh  = bullpenDifferential.homeBullpen.freshnessScore;
    const awayFresh  = bullpenDifferential.awayBullpen.freshnessScore;
    const gap        = Math.abs(homeFresh - awayFresh);
    const fresherIsHome = homeFresh >= awayFresh;
    const fresherAbbr   = fresherIsHome ? homeTeamAbbr : awayTeamAbbr;
    const tiredAbbr     = fresherIsHome ? awayTeamAbbr : homeTeamAbbr;

    if (gap >= BULLPEN.WATCHLIST_GAP) {
      // Significant gap — fresher side has a real structural advantage
      const fresherScore = Math.max(homeFresh, awayFresh);
      const dir: SwingPoint["direction"] =
        (fresherIsHome === isHomeLean) ? "positive" : "negative";

      points.push({
        condition: `If the game stays within two runs into the seventh inning`,
        impact:
          `${fresherAbbr}'s rested bullpen (freshnessScore ${fresherScore}) takes ` +
          `over in a genuine leverage advantage over ${tiredAbbr}.`,
        direction: dir,
      });
    } else if (gap >= 10) {
      // Moderate gap — worth noting as a swing condition
      const fresherScore = Math.max(homeFresh, awayFresh);
      const dir: SwingPoint["direction"] =
        (fresherIsHome === isHomeLean) ? "positive" : "negative";

      points.push({
        condition: `If neither starter dominates and both exit before the seventh`,
        impact:
          `${fresherAbbr} holds a moderate freshness edge (${fresherScore} vs ` +
          `${Math.min(homeFresh, awayFresh)}) that becomes relevant in a close ` +
          `late-inning situation.`,
        direction: dir,
      });
    }
  }

  // ── 3. Archetype-specific condition ─────────────────────────────────────
  //    The third swing point is tailored to the predicted game script.

  if (points.length < 3) {
    if (archetype === "Volatile Scoring Spot") {
      const weakerSt   = (homeSt?.starterScore ?? 50) < (awaySt?.starterScore ?? 50)
        ? homeSt : awaySt;
      const weakerAbbr = weakerSt?.teamId === ctx.homeTeamId ? homeTeamAbbr : awayTeamAbbr;
      const wName      = weakerSt?.pitcherName.split(" ").pop() ?? weakerAbbr;

      points.push({
        condition: `If ${wName} walks multiple batters in the first two innings`,
        impact:
          `the run environment escalates quickly — high contact with traffic ` +
          `inflates totals and changes the leverage structure early.`,
        direction: "neutral",
      });
    } else if (archetype === "Pitching Duel") {
      points.push({
        condition: `If both starters remain efficient through five innings`,
        impact:
          `this becomes a bullpen management game from the sixth on — the ` +
          `manager who levers their best arm in the highest-stakes situation wins.`,
        direction: "neutral",
      });
    } else if (archetype === "Strong Favorite") {
      points.push({
        condition: `If ${leanAbbr} scores in the first two innings`,
        impact:
          `the favorite gains early leverage and can manage their starter ` +
          `with a cushion — team quality edge becomes easier to protect.`,
        direction: "positive",
      });
    } else if (archetype === "Bullpen Decider") {
      const bpFavAbbr =
        bullpenDifferential?.edgeTeamId === homeTeamId ? homeTeamAbbr : awayTeamAbbr;
      points.push({
        condition: `If the game reaches the seventh inning within two runs`,
        impact:
          `${bpFavAbbr}'s bullpen advantage becomes the decisive structural edge — ` +
          `leverage matchups in the 7th–8th are where this game is won.`,
        direction: bpFavAbbr === leanAbbr ? "positive" : "negative",
      });
    } else if (archetype === "Upset Watch") {
      points.push({
        condition: `If ${undogAbbr} scores in the first three innings`,
        impact:
          `the paper favorite loses leverage quickly — low-confidence upsets most ` +
          `often materialize when the underdog dictates the early game state.`,
        direction: "neutral",
      });
    } else {
      // Balanced / Coin Flip or no script
      points.push({
        condition: `If either team scores three-plus runs in a single inning`,
        impact:
          `the opposing manager is forced into earlier bullpen decisions than ` +
          `projected — the game exits coin-flip territory immediately.`,
        direction: "neutral",
      });
    }
  }

  return points.slice(0, 3);
}
