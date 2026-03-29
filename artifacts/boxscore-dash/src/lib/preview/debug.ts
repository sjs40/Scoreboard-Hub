/**
 * preview/debug.ts
 *
 * Development-only helpers for inspecting the preview model output.
 * All exports are gated on !import.meta.env.PROD — they produce no output
 * in production builds. Safe to import anywhere; they're no-ops in prod.
 *
 * Usage (in browser console or a dev-only hook):
 *   import { debugAllStrengths, debugStarterAdvantage, debugBullpenDifferential } from "@/lib/preview/debug";
 *   const contexts = await fetchPreviewContexts();
 *   debugAllStrengths(contexts);
 *   debugStarterAdvantage(contexts[0]);
 *   debugBullpenDifferential(contexts[0]);
 */

import type {
  PreviewGameContext,
  TrueTeamStrength,
  StarterAdvantage,
  BullpenDifferential,
  GameProjection,
  ModelFairOdds,
  ModelEdgeIndicator,
  PredictedGameScript,
  KeyMatchupSpotlight,
} from "./types";

const DEV = !import.meta.env.PROD;

// ─── TrueTeamStrength debug ───────────────────────────────────────────────────

/**
 * Log full detail for one game's preview context.
 * Includes ratings, driver notes, pitcher info, and any fallbacks used.
 */
export function debugPreviewContext(ctx: PreviewGameContext): void {
  if (!DEV) return;

  console.group(
    `[Preview] ${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}  —  ${ctx.gameTime}`
  );

  for (const [label, strength, pitcher] of [
    ["AWAY", ctx.awayStrength, ctx.awayProbablePitcher],
    ["HOME", ctx.homeStrength, ctx.homeProbablePitcher],
  ] as const) {
    debugStrength(label, strength);
    if (pitcher) {
      console.log(
        `    Pitcher: ${pitcher.fullName}`,
        pitcher.era !== null ? `ERA ${pitcher.era}` : "(no ERA)",
        pitcher.wins !== null && pitcher.losses !== null
          ? `${pitcher.wins}-${pitcher.losses}`
          : "",
        pitcher.k9 !== null ? `K/9 ${pitcher.k9}` : "",
        pitcher.whip !== null ? `WHIP ${pitcher.whip}` : "",
        pitcher.dataSource === "missing" ? "⚠ TBD" : "",
      );
    } else {
      console.log(`    Pitcher: not announced`);
    }
  }

  if (ctx.starterAdvantage) debugStarterAdvantage(ctx.starterAdvantage);
  if (ctx.bullpenDifferential) debugBullpenDifferential(ctx.bullpenDifferential);
  debugProjection(ctx.projection, ctx.fairOdds, ctx.edgeIndicator);
  debugInterpretation(ctx.predictedGameScript, ctx.keyMatchupSpotlight);

  console.groupEnd();
}

/**
 * Log a single TrueTeamStrength with all driver notes and data quality flags.
 */
export function debugStrength(label: string, strength: TrueTeamStrength): void {
  if (!DEV) return;

  const {
    rating, offenseIndex, pitchingIndex,
    seasonRunDiffPerGame, last10RunDiffPerGame,
    homeFieldAdjustment, driverNotes, dataQuality,
  } = strength;

  console.log(
    `  [${label}] ${strength.abbr}:`,
    `rating=${rating.toFixed(1)}`,
    `| off=${offenseIndex.toFixed(2)} ptch=${pitchingIndex.toFixed(2)}`,
    `| ssn=${seasonRunDiffPerGame.toFixed(2)}/G  L10=${last10RunDiffPerGame.toFixed(2)}/G`,
    homeFieldAdjustment > 0 ? `| +${homeFieldAdjustment} home` : "",
  );

  for (const note of driverNotes) {
    console.log(`    ↳ ${note}`);
  }

  if (dataQuality.fallbacksUsed.length > 0) {
    console.warn(`    ⚠ Fallbacks used:`, dataQuality.fallbacksUsed.join("; "));
  }
}

// ─── Starter advantage debug ──────────────────────────────────────────────────

/**
 * Log starter advantage for one game.
 * Shows both pitchers' scores, key stats, and the edge label/explanation.
 */
export function debugStarterAdvantage(sa: StarterAdvantage): void {
  if (!DEV) return;

  console.group(`  [Starters] ${sa.edgeLabel} (gap: ${sa.edgeMagnitude.toFixed(0)} pts)`);
  console.log(`  Explanation: ${sa.explanation}`);

  for (const [side, starter] of [["AWAY", sa.awayStarter], ["HOME", sa.homeStarter]] as const) {
    if (!starter) {
      console.log(`  [${side}] TBD`);
      continue;
    }
    const ks = starter.keyStats;
    console.log(
      `  [${side}] ${starter.pitcherName}`,
      `score=${starter.starterScore}`,
      `conf=${starter.confidence}`,
      ks.era !== undefined    ? `ERA=${ks.era?.toFixed(2)}`           : "(no ERA)",
      ks.kMinusBbPct !== undefined
        ? `K-BB%=${(ks.kMinusBbPct! * 100).toFixed(1)}%` : "",
      ks.avgInningsPerStart !== undefined
        ? `IP/GS=${ks.avgInningsPerStart?.toFixed(1)}`    : "",
    );
    if (ks.last3StartsSummary) {
      console.log(`      L3 starts: ${ks.last3StartsSummary}`);
    }
    console.log(`      ${starter.explanation}`);
  }

  console.groupEnd();
}

// ─── Bullpen differential debug ───────────────────────────────────────────────

/**
 * Log bullpen differential for one game.
 * Shows both teams' bullpen scores, freshness scores, and edge label.
 */
export function debugBullpenDifferential(bd: BullpenDifferential): void {
  if (!DEV) return;

  console.group(
    `  [Bullpens] ${bd.edgeLabel} (gap: ${bd.edgeMagnitude.toFixed(0)} pts)`
  );
  console.log(`  Explanation: ${bd.explanation}`);

  for (const [side, bp] of [["AWAY", bd.awayBullpen], ["HOME", bd.homeBullpen]] as const) {
    console.log(
      `  [${side}]`,
      `bullpenScore=${bp.bullpenScore}`,
      `freshnessScore=${bp.freshnessScore}`,
      `conf=${bp.confidence}`,
    );
    console.log(`      ${bp.explanation}`);
    for (const note of bp.usageNotes) {
      console.log(`      ↳ ${note}`);
    }
  }

  console.groupEnd();
}

// ─── Projection debug ─────────────────────────────────────────────────────────

/**
 * Log the full game projection for one game.
 * Shows adjusted strengths, net rating, win probability, fair odds, and edge indicator.
 *
 * REMINDER: This is a model projection — NOT a betting recommendation.
 * No sportsbook odds are used. The edge indicator reflects model confidence only.
 */
export function debugProjection(
  projection: GameProjection,
  fairOdds: ModelFairOdds,
  edgeIndicator: ModelEdgeIndicator,
): void {
  if (!DEV) return;

  console.group("  [Projection] " + edgeIndicator.leanLabel + " (edgeScore=" + edgeIndicator.edgeScore.toFixed(1) + ")");

  console.log(
    `  Adj. Strength: HOME ${projection.homeAdjustedStrength.toFixed(1)}`,
    `vs AWAY ${projection.awayAdjustedStrength.toFixed(1)}`,
    `→ net ${projection.netRating >= 0 ? "+" : ""}${projection.netRating.toFixed(2)}`,
  );

  console.log(
    `  Win Prob: HOME ${(projection.homeWinProb * 100).toFixed(1)}%`,
    `AWAY ${(projection.awayWinProb * 100).toFixed(1)}%`,
    `| conf=${projection.confidence}`,
  );

  console.log(
    `  Model Fair Odds: HOME ${fairOdds.homeFairOddsAmerican}`,
    `AWAY ${fairOdds.awayFairOddsAmerican}`,
    `(no vig, model-only — NOT a betting recommendation)`,
  );

  console.log(`  Edge: ${edgeIndicator.explanation}`);

  if (projection.projectionDrivers.length > 0) {
    console.log("  Drivers:");
    for (const d of projection.projectionDrivers) {
      console.log(`    → ${d}`);
    }
  }

  console.groupEnd();
}

// ─── Interpretation debug ─────────────────────────────────────────────────────

/**
 * Log the predicted game script and key matchup spotlight for one game.
 *
 * Suppressed outputs (null) are explicitly logged as "[suppressed — weak signal]"
 * so it is easy to see when the quality control filter fired.
 */
export function debugInterpretation(
  script: PredictedGameScript | null,
  spotlight: KeyMatchupSpotlight | null,
): void {
  if (!DEV) return;

  console.group("  [Interpretation]");

  if (script) {
    console.log(`  Script  (${script.archetype}, conf=${script.confidence}): ${script.script}`);
  } else {
    console.log(`  Script: [suppressed — weak signal or low-confidence data]`);
  }

  if (spotlight) {
    console.log(`  Spotlight (conf=${spotlight.confidence}): ${spotlight.title}`);
    console.log(`    → ${spotlight.explanation}`);
  } else {
    console.log(`  Spotlight: [suppressed — no pattern cleared its threshold]`);
  }

  console.groupEnd();
}

// ─── Bulk summary table ───────────────────────────────────────────────────────

/**
 * Log a compact table of all team ratings across multiple game contexts.
 * Useful for quickly scanning whether the model is producing sensible outputs.
 */
export function debugAllStrengths(contexts: PreviewGameContext[]): void {
  if (!DEV || contexts.length === 0) return;

  console.group(`[Preview Ratings] ${contexts.length} upcoming game${contexts.length !== 1 ? "s" : ""}`);

  for (const ctx of contexts) {
    const { homeStrength, awayStrength, projection, edgeIndicator, fairOdds } = ctx;

    const leanSide = projection.homeWinProb >= 0.5 ? homeStrength.abbr : awayStrength.abbr;
    const leanPct  = Math.max(projection.homeWinProb, projection.awayWinProb);
    const leanFairOdds = projection.homeWinProb >= 0.5
      ? fairOdds.homeFairOddsAmerican
      : fairOdds.awayFairOddsAmerican;

    const starterEdge = ctx.starterAdvantage ? `SP:${ctx.starterAdvantage.edgeLabel}` : "SP:N/A";
    const bullpenEdge = ctx.bullpenDifferential ? `BP:${ctx.bullpenDifferential.edgeLabel}` : "BP:N/A";

    console.log(
      `  ${awayStrength.abbr}(A) ${awayStrength.rating.toFixed(0)}`,
      `vs ${homeStrength.abbr}(H) ${homeStrength.rating.toFixed(0)}`,
      `→ ${edgeIndicator.leanLabel} (${leanSide} ${(leanPct * 100).toFixed(1)}%, fair ${leanFairOdds})`,
      `| ${starterEdge} | ${bullpenEdge}`,
      `| conf=${projection.confidence} | ${ctx.gameTime}`,
    );
  }

  console.groupEnd();
}

/**
 * Log a diagnostic for missing data (fallbacks used, TBD pitchers).
 * Helpful for identifying which fields need real API data vs. proxies.
 */
export function debugDataQuality(contexts: PreviewGameContext[]): void {
  if (!DEV) return;

  console.group("[Preview] Data Quality Report");

  const directFields = [
    "seasonRunDiffPerGame  (source: MLB standings API)",
    "last10RunDiffPerGame  (source: schedule game logs, real computed)",
    "l10RunsScored/Allowed (source: schedule game logs, real computed)",
    "homeProbablePitcher   (source: schedule API hydrate=probablePitcher)",
    "starterSeasonStats    (source: /people/{id} with stats hydration)",
    "starterRecentStarts   (source: /people/{id}/stats?stats=gameLog)",
    "teamERA               (source: /teams/{id}/stats aggregate)",
    "teamRecentGames       (source: schedule API with linescore hydration)",
  ];

  const proxyFields = [
    "offenseIndex          (proxy: L10 runs scored/game vs. league avg 4.4)",
    "pitchingIndex         (proxy: league avg 4.4 vs. L10 runs allowed/game)",
    "ERA / WHIP / K9       (schedule hydration: often null — see /people fetch)",
    "bullpen ERA           (proxy: TEAM aggregate ERA, includes starters)",
    "K-BB%                 (proxy: (K-BB)/(K+BB+H) — approximates true K-BB% without TBF)",
    "xFIP / FIP            (NOT AVAILABLE: Statcast/FanGraphs only, not in free MLB API)",
    "reliever pitch counts  (NOT AVAILABLE: game-level signals used as proxy)",
    "handedness matchup    (NOT AVAILABLE: batting splits not exposed simply)",
    "sportsbook odds       (NOT INCLUDED: plug-in point for future phase)",
  ];

  console.log("✓ Direct MLB data sources:", directFields);
  console.log("~ Proxy / derived / missing:", proxyFields);

  let tbdCount = 0;
  let fallbackCount = 0;
  let lowConfStarters = 0;
  let lowConfBullpens = 0;

  for (const ctx of contexts) {
    if (!ctx.homeProbablePitcher || ctx.homeProbablePitcher.dataSource === "missing") tbdCount++;
    if (!ctx.awayProbablePitcher || ctx.awayProbablePitcher.dataSource === "missing") tbdCount++;
    if (ctx.homeStrength.dataQuality.fallbacksUsed.length > 0) fallbackCount++;
    if (ctx.awayStrength.dataQuality.fallbacksUsed.length > 0) fallbackCount++;

    if (ctx.starterAdvantage?.homeStarter?.confidence === "low") lowConfStarters++;
    if (ctx.starterAdvantage?.awayStarter?.confidence === "low") lowConfStarters++;
    if (ctx.bullpenDifferential?.homeBullpen.confidence === "low") lowConfBullpens++;
    if (ctx.bullpenDifferential?.awayBullpen.confidence === "low") lowConfBullpens++;
  }

  console.log(`Pitchers TBD: ${tbdCount} of ${contexts.length * 2}`);
  console.log(`Teams using fallbacks: ${fallbackCount} of ${contexts.length * 2}`);
  console.log(`Low-confidence starter scores: ${lowConfStarters} of ${contexts.length * 2}`);
  console.log(`Low-confidence bullpen scores: ${lowConfBullpens} of ${contexts.length * 2}`);
  console.groupEnd();
}
