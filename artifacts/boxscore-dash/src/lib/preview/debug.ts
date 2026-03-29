/**
 * preview/debug.ts
 *
 * Development-only helpers for inspecting the preview model output.
 * All exports are gated on !import.meta.env.PROD — they produce no output
 * in production builds. Safe to import anywhere; they're no-ops in prod.
 *
 * Usage:
 *   import { debugPreviewContext, debugAllStrengths } from "@/lib/preview/debug";
 *   const contexts = await fetchPreviewContexts();
 *   debugAllStrengths(contexts);  // logs a table of all team ratings
 */

import type { PreviewGameContext, TrueTeamStrength } from "./types";

const DEV = !import.meta.env.PROD;

// ─── Per-game debug output ────────────────────────────────────────────────────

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

  console.groupEnd();
}

/**
 * Log a single TrueTeamStrength with all driver notes and data quality flags.
 */
export function debugStrength(label: string, strength: TrueTeamStrength): void {
  if (!DEV) return;

  const { rating, offenseIndex, pitchingIndex, seasonRunDiffPerGame, last10RunDiffPerGame, homeFieldAdjustment, driverNotes, dataQuality } = strength;

  console.log(
    `  [${label}] ${strength.abbr}:`,
    `rating=${rating.toFixed(1)}`,
    `| off=${offenseIndex.toFixed(2)} ptch=${pitchingIndex.toFixed(2)}`,
    `| ssn=${seasonRunDiffPerGame.toFixed(2)}/G  L10=${last10RunDiffPerGame.toFixed(2)}/G`,
    homeFieldAdjustment > 0 ? `| 🏠 +${homeFieldAdjustment}` : "",
  );

  for (const note of driverNotes) {
    console.log(`    ↳ ${note}`);
  }

  if (dataQuality.fallbacksUsed.length > 0) {
    console.warn(`    ⚠ Fallbacks used:`, dataQuality.fallbacksUsed.join("; "));
  }
}

// ─── Bulk summary table ───────────────────────────────────────────────────────

/**
 * Log a compact table of all team ratings across multiple game contexts.
 * Useful for quickly scanning whether the model is producing sensible outputs.
 *
 * Example output (DEV console):
 *   [Preview Ratings] 8 games, 16 teams
 *   NYY(H) 71.4  vs  BOS(A) 63.2  | 7:10 PM ET
 *   LAD(H) 78.1  vs  SF(A)  55.0  | 10:10 PM ET
 *   ...
 */
export function debugAllStrengths(contexts: PreviewGameContext[]): void {
  if (!DEV || contexts.length === 0) return;

  console.group(`[Preview Ratings] ${contexts.length} upcoming game${contexts.length !== 1 ? "s" : ""}`);

  for (const ctx of contexts) {
    const { homeStrength, awayStrength } = ctx;
    const favorite =
      homeStrength.rating >= awayStrength.rating
        ? `${homeStrength.abbr} favored by ${(homeStrength.rating - awayStrength.rating).toFixed(1)} pts`
        : `${awayStrength.abbr} favored by ${(awayStrength.rating - homeStrength.rating).toFixed(1)} pts`;

    console.log(
      `  ${awayStrength.abbr}(A) ${awayStrength.rating.toFixed(1)}`,
      ` vs `,
      `${homeStrength.abbr}(H) ${homeStrength.rating.toFixed(1)}`,
      ` → ${favorite}`,
      ` | ${ctx.gameTime}`,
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
  ];

  const proxyFields = [
    "offenseIndex          (proxy: L10 runs scored/game vs. league avg 4.4)",
    "pitchingIndex         (proxy: league avg 4.4 vs. L10 runs allowed/game)",
    "ERA / WHIP / K9       (often null — hydration level may not include pitcher stats)",
  ];

  console.log("✓ Direct MLB data:", directFields);
  console.log("~ Proxy / derived:", proxyFields);

  let tdbCount = 0;
  let fallbackCount = 0;

  for (const ctx of contexts) {
    if (!ctx.homeProbablePitcher || ctx.homeProbablePitcher.dataSource === "missing") tdbCount++;
    if (!ctx.awayProbablePitcher || ctx.awayProbablePitcher.dataSource === "missing") tdbCount++;
    if (ctx.homeStrength.dataQuality.fallbacksUsed.length > 0) fallbackCount++;
    if (ctx.awayStrength.dataQuality.fallbacksUsed.length > 0) fallbackCount++;
  }

  console.log(`Pitchers TBD: ${tdbCount} of ${contexts.length * 2}`);
  console.log(`Teams using fallbacks: ${fallbackCount} of ${contexts.length * 2}`);
  console.groupEnd();
}
