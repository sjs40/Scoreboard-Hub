/**
 * preview/projection.ts
 *
 * Game projection layer — combines TrueTeamStrength, StarterPreviewScore,
 * and BullpenPreviewScore into a win probability estimate with fair odds
 * and a model-only edge indicator.
 *
 * All functions are pure (no network calls, no React). This file contains
 * only math helpers and projection logic.
 *
 * PIPELINE:
 *   1. buildAdjustedStrengths()  — merge team/starter/bullpen into per-team scores
 *   2. buildGameProjection()     — netRating → logistic win probability
 *   3. buildModelFairOdds()      — win prob → American odds (no vig)
 *   4. buildEdgeIndicator()      — label the lean + confidence
 *   5. buildFullProjection()     — convenience bundle of all four outputs
 *
 * MARKET ODDS INTEGRATION POINT:
 *   When sportsbook data becomes available, add:
 *     `impliedMarketProbHome = americanOddsToProb(homeMarketOdds)`
 *     `modelEdge = projection.homeWinProb - impliedMarketProbHome`
 *   This requires no changes to the existing functions — just new consumers.
 */

import { PROJECTION_WEIGHTS } from "./weights";
import type {
  TrueTeamStrength,
  StarterAdvantage,
  BullpenDifferential,
  GameProjection,
  ModelFairOdds,
  ModelEdgeIndicator,
  PreviewFullProjection,
} from "./types";

// ─── Math helpers ─────────────────────────────────────────────────────────────

/**
 * Standard logistic (sigmoid) function.
 * Maps any real number to (0, 1).
 * At x=0: returns 0.5 (coin flip).
 * Scale governs steepness — larger scale = more gradual curve.
 */
function logistic(x: number, scale: number): number {
  return 1 / (1 + Math.exp(-x / scale));
}

/**
 * Convert a win probability to American odds (no vig, fair price).
 *
 * Formula:
 *   p >= 0.5  (favorite):  round(-(p / (1-p)) * 100)   →  "−150"
 *   p < 0.5   (underdog):  round((1/p - 1) * 100)       →  "+150"
 *
 * Edge cases: p=0 or p=1 → clamped to ±9999 to avoid divide-by-zero.
 *
 * @returns formatted string like "-150" or "+130"
 */
export function probToAmericanOdds(p: number): string {
  const clamped = Math.min(0.9999, Math.max(0.0001, p));
  if (clamped >= 0.5) {
    const raw = Math.round(-(clamped / (1 - clamped)) * 100);
    return String(raw); // negative, e.g. "-150"
  }
  const raw = Math.round((1 / clamped - 1) * 100);
  return `+${raw}`;    // positive, e.g. "+150"
}

/**
 * Convert American odds to implied probability (for future market integration).
 *
 * This function is the inverse of probToAmericanOdds. Use it when adding
 * sportsbook data to compute market-implied probability for comparison.
 *
 * @param americanOdds  e.g. -150 (favorite) or +130 (underdog)
 * @returns implied probability in [0, 1]
 */
export function americanOddsToProb(americanOdds: number): number {
  if (americanOdds < 0) {
    // Favorite: p = -odds / (-odds + 100)
    return (-americanOdds) / (-americanOdds + 100);
  }
  // Underdog: p = 100 / (odds + 100)
  return 100 / (americanOdds + 100);
}

/** Clamp a number to [min, max]. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Format a signed number for driver note display. E.g. "+4.5" or "-2.3". */
function fmtSigned(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}`;
}

// ─── Adjusted strength computation ───────────────────────────────────────────

interface AdjustedStrengths {
  homeAdjustedStrength: number;
  awayAdjustedStrength: number;
  homeStarterScore: number;  // effective score used (50 if null)
  awayStarterScore: number;
  homeBullpenScore: number;  // effective score used (50 if null)
  awayBullpenScore: number;
}

/**
 * Build per-team adjusted strength by adding starter and bullpen contributions
 * to the base TrueTeamStrength rating.
 *
 * When starter or bullpen data is unavailable, score=50 is used — this means
 * the missing component contributes exactly 0 pts (neutral assumption).
 * This is explicitly documented so callers can downgrade confidence accordingly.
 *
 * Home field is NOT added again here — it is already baked into homeStrength.rating
 * via homeStrength.homeFieldAdjustment (set in trueTeamStrength.ts).
 */
function buildAdjustedStrengths(
  homeStrength: TrueTeamStrength,
  awayStrength: TrueTeamStrength,
  starterAdvantage: StarterAdvantage | null,
  bullpenDifferential: BullpenDifferential | null,
): AdjustedStrengths {
  const W = PROJECTION_WEIGHTS;

  // Extract starter scores — use 50 (neutral) when TBD or data missing
  const homeStarterScore = starterAdvantage?.homeStarter?.starterScore ?? 50;
  const awayStarterScore = starterAdvantage?.awayStarter?.starterScore ?? 50;

  // Extract bullpen scores — use 50 (neutral) when unavailable
  const homeBullpenScore = bullpenDifferential?.homeBullpen.bullpenScore ?? 50;
  const awayBullpenScore = bullpenDifferential?.awayBullpen.bullpenScore ?? 50;

  // Each component contributes (score - 50) * impact to adjusted strength.
  // A league-average score (50) contributes 0 pts — explicit neutral.
  const homeAdjustedStrength =
    homeStrength.rating
    + (homeStarterScore - 50) * W.starterImpact
    + (homeBullpenScore - 50) * W.bullpenImpact;

  const awayAdjustedStrength =
    awayStrength.rating
    + (awayStarterScore - 50) * W.starterImpact
    + (awayBullpenScore - 50) * W.bullpenImpact;

  return {
    homeAdjustedStrength,
    awayAdjustedStrength,
    homeStarterScore,
    awayStarterScore,
    homeBullpenScore,
    awayBullpenScore,
  };
}

// ─── Confidence aggregation ───────────────────────────────────────────────────

/**
 * Aggregate confidence across all model components.
 *
 * Signals checked (each worth 1 point):
 *   1. Both teams have real recent form (from actual game logs, not approximation)
 *   2. Both starters have at least "medium" confidence (enough data to score)
 *   3. Both bullpens have at least "medium" confidence
 *
 * 3 signals → "high"   (all components are data-rich)
 * 2 signals → "medium" (most components have data)
 * ≤ 1 signal → "low"   (mostly neutral/fallback data)
 */
function aggregateConfidence(
  homeStrength: TrueTeamStrength,
  awayStrength: TrueTeamStrength,
  starterAdvantage: StarterAdvantage | null,
  bullpenDifferential: BullpenDifferential | null,
): "high" | "medium" | "low" {
  let signals = 0;

  // Signal 1: real recent form for both teams
  if (
    homeStrength.dataQuality.usedRealRecentForm &&
    awayStrength.dataQuality.usedRealRecentForm
  ) {
    signals++;
  }

  // Signal 2: both starters have meaningful data
  const homeStarterConf = starterAdvantage?.homeStarter?.confidence;
  const awayStarterConf = starterAdvantage?.awayStarter?.confidence;
  if (
    homeStarterConf !== undefined && homeStarterConf !== "low" &&
    awayStarterConf !== undefined && awayStarterConf !== "low"
  ) {
    signals++;
  }

  // Signal 3: both bullpens have meaningful data
  const homeBpConf = bullpenDifferential?.homeBullpen.confidence;
  const awayBpConf = bullpenDifferential?.awayBullpen.confidence;
  if (
    homeBpConf !== undefined && homeBpConf !== "low" &&
    awayBpConf !== undefined && awayBpConf !== "low"
  ) {
    signals++;
  }

  if (signals >= 3) return "high";
  if (signals >= 2) return "medium";
  return "low";
}

// ─── Driver note generation ───────────────────────────────────────────────────

interface DriverContribution {
  label: string;
  pts: number;  // signed contribution to netRating (positive = favors home)
}

/**
 * Decompose netRating into its constituent contributions and return
 * the top 3 (by absolute value) as plain-English driver notes.
 *
 * Contributions:
 *   - Pure team talent gap (home talent vs away talent, excluding home field)
 *   - Home field advantage (already in homeStrength.rating)
 *   - Starter gap (homeStarterScore vs awayStarterScore, scaled by impact)
 *   - Bullpen gap (homeBullpenScore vs awayBullpenScore, scaled by impact)
 */
function buildProjectionDrivers(
  homeStrength: TrueTeamStrength,
  awayStrength: TrueTeamStrength,
  adj: AdjustedStrengths,
): string[] {
  const W = PROJECTION_WEIGHTS;

  // Pure team talent gap (no home field — it's isolated separately for clarity)
  const homeTalentRating = homeStrength.rating - homeStrength.homeFieldAdjustment;
  const talentGap = homeTalentRating - awayStrength.rating;

  // Home field contribution (from homeStrength.homeFieldAdjustment)
  const homeFieldContrib = homeStrength.homeFieldAdjustment;

  // Starter gap contribution to netRating
  const starterContrib =
    (adj.homeStarterScore - adj.awayStarterScore) * W.starterImpact;

  // Bullpen gap contribution to netRating
  const bullpenContrib =
    (adj.homeBullpenScore - adj.awayBullpenScore) * W.bullpenImpact;

  const contributions: DriverContribution[] = [
    {
      label: `team talent gap (${fmtSigned(talentGap)} pts, ${homeStrength.abbr} vs ${awayStrength.abbr})`,
      pts: talentGap,
    },
    {
      label: `home field advantage (${homeStrength.abbr})`,
      pts: homeFieldContrib,
    },
    {
      label: `starting pitcher edge (${fmtSigned(adj.homeStarterScore - adj.awayStarterScore)} score gap)`,
      pts: starterContrib,
    },
    {
      label: `bullpen edge (${fmtSigned(adj.homeBullpenScore - adj.awayBullpenScore)} score gap)`,
      pts: bullpenContrib,
    },
  ];

  return contributions
    .sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts))
    .slice(0, 3)
    .filter((c) => Math.abs(c.pts) >= 0.3)
    .map((c) => `${fmtSigned(c.pts)} pts from ${c.label}`);
}

// ─── Main projection builder ──────────────────────────────────────────────────

/**
 * Build a GameProjection from pre-computed model components.
 *
 * Pure function — takes assembled data, returns projection.
 * All inputs (starter, bullpen) are nullable; missing data uses neutral (50) scores.
 *
 * @param homeStrength     TrueTeamStrength for the home team (includes home field)
 * @param awayStrength     TrueTeamStrength for the away team
 * @param starterAdvantage Null if both starters are TBD or unscored
 * @param bullpenDiff      Null if bullpen fetch failed for both teams
 */
export function buildGameProjection(
  homeStrength: TrueTeamStrength,
  awayStrength: TrueTeamStrength,
  starterAdvantage: StarterAdvantage | null,
  bullpenDiff: BullpenDifferential | null,
): GameProjection {
  const W = PROJECTION_WEIGHTS;

  // 1. Adjusted strengths
  const adj = buildAdjustedStrengths(homeStrength, awayStrength, starterAdvantage, bullpenDiff);

  // 2. Net rating — positive means home team is projected favorite
  const netRating = parseFloat(
    (adj.homeAdjustedStrength - adj.awayAdjustedStrength).toFixed(2)
  );

  // 3. Win probability via logistic curve (scale configurable in weights.ts)
  const homeWinProbRaw = logistic(netRating, W.logisticScale);
  const homeWinProb = parseFloat(clamp(homeWinProbRaw, 0.001, 0.999).toFixed(4));
  const awayWinProb = parseFloat((1 - homeWinProb).toFixed(4));

  // 4. Confidence
  const confidence = aggregateConfidence(homeStrength, awayStrength, starterAdvantage, bullpenDiff);

  // 5. Driver notes
  const projectionDrivers = buildProjectionDrivers(homeStrength, awayStrength, adj);

  return {
    homeAdjustedStrength: parseFloat(adj.homeAdjustedStrength.toFixed(1)),
    awayAdjustedStrength: parseFloat(adj.awayAdjustedStrength.toFixed(1)),
    netRating,
    homeWinProb,
    awayWinProb,
    confidence,
    projectionDrivers,
  };
}

// ─── Fair odds builder ────────────────────────────────────────────────────────

/**
 * Derive model fair American odds from a GameProjection.
 *
 * "Fair" means no vig — if both sides were bet at these odds, the book breaks even.
 * These represent the model's fair price, NOT an actionable betting recommendation.
 *
 * Stored implied probabilities are available so future code can compute:
 *   marketEdge = impliedModelProb - impliedMarketProb
 * without any changes to this function.
 */
export function buildModelFairOdds(projection: GameProjection): ModelFairOdds {
  return {
    homeFairOddsAmerican: probToAmericanOdds(projection.homeWinProb),
    awayFairOddsAmerican: probToAmericanOdds(projection.awayWinProb),
    homeImpliedProb: projection.homeWinProb,
    awayImpliedProb: projection.awayWinProb,
  };
}

// ─── Edge indicator builder ───────────────────────────────────────────────────

/**
 * Build a model-only edge indicator from a GameProjection.
 *
 * IMPORTANT: This is purely a projection — NOT a betting recommendation.
 * It describes how strongly the model leans toward one team based on internal
 * inputs only. It does NOT compare against sportsbook odds (that is a
 * future phase when market odds are integrated).
 *
 * Label thresholds (configurable in PROJECTION_WEIGHTS):
 *   homeWinProb < coinFlipMaxProb (53%):   "Coin Flip"
 *   < slightLeanMaxProb (58%):             "Slight Lean"
 *   < moderateLeanMaxProb (63%):           "Moderate Lean"
 *   >= 63%:                                "Strong Lean"
 *     BUT: if confidence = "low", cap at "Moderate Lean"
 *
 * @param projection   The GameProjection to evaluate
 * @param homeTeamId   For setting leanTeamId correctly
 * @param awayTeamId
 * @param homeAbbr     For building the explanation string
 * @param awayAbbr
 */
export function buildEdgeIndicator(
  projection: GameProjection,
  homeTeamId: number,
  awayTeamId: number,
  homeAbbr: string,
  awayAbbr: string,
): ModelEdgeIndicator {
  const W = PROJECTION_WEIGHTS;

  // Which team does the model lean toward?
  const homeIsLeaning = projection.homeWinProb >= 0.5;
  const leaningProb = homeIsLeaning ? projection.homeWinProb : projection.awayWinProb;
  const leanAbbr    = homeIsLeaning ? homeAbbr : awayAbbr;
  const leanTeamId  = homeIsLeaning ? homeTeamId : awayTeamId;

  // edgeScore: how far from 50/50 (0 = coin flip, 50 = certainty)
  const edgeScore = parseFloat(((leaningProb - 0.5) * 100).toFixed(1));

  // Determine label from probability thresholds
  let rawLabel: ModelEdgeIndicator["leanLabel"];
  if (leaningProb < W.coinFlipMaxProb) {
    rawLabel = "Coin Flip";
  } else if (leaningProb < W.slightLeanMaxProb) {
    rawLabel = "Slight Lean";
  } else if (leaningProb < W.moderateLeanMaxProb) {
    rawLabel = "Moderate Lean";
  } else {
    rawLabel = "Strong Lean";
  }

  // Downgrade "Strong Lean" when confidence is too low to trust it
  const leanLabel: ModelEdgeIndicator["leanLabel"] =
    rawLabel === "Strong Lean" && projection.confidence === "low"
      ? "Moderate Lean"
      : rawLabel;

  // Build explanation
  let explanation: string;
  const probPct = (leaningProb * 100).toFixed(1);
  const oppPct  = ((1 - leaningProb) * 100).toFixed(1);

  if (leanLabel === "Coin Flip") {
    explanation = `Model projects a near-even game — ${homeAbbr} ${(projection.homeWinProb * 100).toFixed(1)}% vs ${awayAbbr} ${(projection.awayWinProb * 100).toFixed(1)}%. No meaningful edge from model inputs.`;
  } else {
    const driverSummary = projection.projectionDrivers[0] ?? "team strength gap";
    explanation = `Model leans ${leanAbbr} (${leanLabel}): ${probPct}% projected win probability vs ${oppPct}% for the other side. Primary driver: ${driverSummary}. This is a model projection — no sportsbook odds used.`;
  }

  return {
    leanTeamId: leanLabel !== "Coin Flip" ? leanTeamId : undefined,
    leanLabel,
    confidence: projection.confidence,
    edgeScore,
    explanation,
  };
}

// ─── Convenience bundle ───────────────────────────────────────────────────────

/**
 * Build the full projection bundle for one game.
 * Combines all three projection steps and returns a PreviewFullProjection.
 *
 * Use this when you need all projection outputs in one place (e.g., a preview card).
 * All inputs come from the already-assembled PreviewGameContext components.
 */
export function buildFullProjection(
  homeStrength: TrueTeamStrength,
  awayStrength: TrueTeamStrength,
  starterAdvantage: StarterAdvantage | null,
  bullpenDifferential: BullpenDifferential | null,
  homeTeamId: number,
  awayTeamId: number,
  homeAbbr: string,
  awayAbbr: string,
): PreviewFullProjection {
  const projection   = buildGameProjection(homeStrength, awayStrength, starterAdvantage, bullpenDifferential);
  const fairOdds     = buildModelFairOdds(projection);
  const edgeIndicator = buildEdgeIndicator(projection, homeTeamId, awayTeamId, homeAbbr, awayAbbr);

  return {
    homeStrength,
    awayStrength,
    starterAdvantage,
    bullpenDifferential,
    projection,
    fairOdds,
    edgeIndicator,
  };
}
