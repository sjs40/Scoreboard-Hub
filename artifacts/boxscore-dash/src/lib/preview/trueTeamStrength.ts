/**
 * preview/trueTeamStrength.ts
 *
 * Pure, side-effect-free computation of TrueTeamStrength.
 * No network calls — takes pre-fetched data and returns a rating.
 *
 * All weights and thresholds live in weights.ts.
 * All types live in types.ts.
 * This file contains only the formulas.
 */

import { PREVIEW_WEIGHTS, LEAGUE_AVG, RATING_CLAMP } from "./weights";
import type {
  TrueTeamStrength,
  TeamSeasonRecord,
  StrengthDataQuality,
} from "./types";
import type { TeamRecentForm } from "@/api/teamRecentForm";

// ─── Internal helpers ─────────────────────────────────────────────────────────

/** Clamp a number to [min, max]. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Round to one decimal place for display.
 * Used in driver notes so they read like "+2.4 pts from recent form".
 */
function fmt(n: number): string {
  const sign = n >= 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}`;
}

// ─── Driver note generation ───────────────────────────────────────────────────

interface Contribution {
  label: string;
  pts: number; // raw contribution to rating (signed)
}

/**
 * Turn the top 3 signed contributions (by absolute value) into
 * human-readable driver notes, e.g.:
 *   "+4.8 pts from recent run diff (+1.2 R/G L10)"
 *   "+2.2 pts from home field"
 *   "-1.5 pts from weak offense (3.8 R/G L10)"
 */
function buildDriverNotes(contributions: Contribution[]): string[] {
  return contributions
    .slice()
    .sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts))
    .slice(0, 3)
    .filter((c) => Math.abs(c.pts) >= 0.3) // ignore tiny contributions
    .map((c) => `${fmt(c.pts)} pts from ${c.label}`);
}

// ─── Main export ──────────────────────────────────────────────────────────────

export interface BuildStrengthInput {
  /** Full season record from standings API. Null = fallback will be used. */
  seasonRecord: TeamSeasonRecord | null;
  /** Real L10 form from game logs. Null = fallback will be used. */
  recentForm: TeamRecentForm | null;
  /** True when this team is playing at home (adds homeFieldAdjustment). */
  isHome: boolean;
}

/**
 * Build a TrueTeamStrength rating for one team in one game context.
 *
 * @param teamId   MLB team ID
 * @param teamName Human-readable team name
 * @param abbr     Three-letter abbreviation
 * @param input    Pre-fetched data — see BuildStrengthInput
 * @returns        Full TrueTeamStrength including rating, indices, and driver notes
 */
export function buildTrueTeamStrength(
  teamId: number,
  teamName: string,
  abbr: string,
  input: BuildStrengthInput,
): TrueTeamStrength {
  const { seasonRecord, recentForm, isHome } = input;
  const fallbacksUsed: string[] = [];

  // ── 1. Season run differential per game ───────────────────────────────────
  //
  // Source: MLB standings API — runDifferential / gamesPlayed
  // Fallback: 0 (neutral assumption) when standings data unavailable
  let seasonRunDiffPerGame: number;

  if (seasonRecord && seasonRecord.gamesPlayed > 0) {
    seasonRunDiffPerGame = seasonRecord.runDifferential / seasonRecord.gamesPlayed;
  } else {
    // FALLBACK: no season record available — treat as league average (0 diff)
    seasonRunDiffPerGame = 0;
    fallbacksUsed.push("seasonRunDiffPerGame defaulted to 0 (no standings data)");
  }

  // ── 2. L10 run differential per game ──────────────────────────────────────
  //
  // Source: teamRecentForm — real game logs over last 45 days
  // Fallback: 0 (neutral) when form data unavailable
  let last10RunDiffPerGame: number;
  let gamesSampled: number;

  if (recentForm && recentForm.gamesSampled > 0) {
    gamesSampled = recentForm.gamesSampled;
    last10RunDiffPerGame = recentForm.runDiffLast10 / gamesSampled;
  } else {
    // FALLBACK: no recent form data — neutral assumption
    gamesSampled = 0;
    last10RunDiffPerGame = 0;
    fallbacksUsed.push("last10RunDiffPerGame defaulted to 0 (no recent form data)");
  }

  // ── 3. Offense index ──────────────────────────────────────────────────────
  //
  // Source: recentForm.l10RunsScored / gamesSampled vs. LEAGUE_AVG.runsPerGame
  // This is a PROXY for offensive quality, not a full-season wRC+ equivalent.
  // It captures whether the team has been scoring above or below average recently.
  //
  // Proxy justification: L10 runs/game is directly observable from game logs,
  // requires no external stat APIs, and correlates strongly with team offense quality.
  //
  // Fallback: derive from season run diff (split evenly between offense and pitching)
  let offenseIndex: number;

  if (recentForm && recentForm.gamesSampled > 0) {
    const l10RPG = recentForm.l10RunsScored / recentForm.gamesSampled;
    // Centered around 0: positive means scoring more than league average
    offenseIndex = l10RPG - LEAGUE_AVG.runsPerGame;
  } else {
    // FALLBACK: approximate from season run differential
    // Split the RD evenly between offense and pitching as a neutral prior
    // (e.g., +0.6 RD/G → assume +0.3 from offense, +0.3 from pitching)
    offenseIndex = seasonRunDiffPerGame * 0.5;
    fallbacksUsed.push("offenseIndex approximated from season run diff (no recent form)");
  }

  // ── 4. Pitching index ─────────────────────────────────────────────────────
  //
  // Source: recentForm.l10RunsAllowed / gamesSampled vs. LEAGUE_AVG.runsPerGame
  // Inverted: a team that ALLOWS fewer runs than average gets a POSITIVE index.
  // This is a proxy for pitching quality (ERA/FIP proxy from allowed runs).
  //
  // Proxy justification: runs allowed per game is the direct output of pitching
  // quality plus defense; it's an appropriate L10 proxy for "how good is this
  // staff right now?" before we have Statcast/FIP data.
  //
  // Fallback: same split-from-run-diff approach as offenseIndex
  let pitchingIndex: number;

  if (recentForm && recentForm.gamesSampled > 0) {
    const l10AllowedPG = recentForm.l10RunsAllowed / recentForm.gamesSampled;
    // Centered around 0: positive means allowing FEWER runs than league average
    pitchingIndex = LEAGUE_AVG.runsPerGame - l10AllowedPG;
  } else {
    // FALLBACK: same as offense fallback
    pitchingIndex = seasonRunDiffPerGame * 0.5;
    fallbacksUsed.push("pitchingIndex approximated from season run diff (no recent form)");
  }

  // ── 5. Home field adjustment ──────────────────────────────────────────────
  //
  // MLB home teams win ~53-54% historically. On a 0–100 scale centered at 50,
  // a ~3-4% win% edge translates to roughly +2–3 rating points.
  const homeFieldAdjustment = isHome ? PREVIEW_WEIGHTS.homeField : 0;

  // ── 6. Composite rating ───────────────────────────────────────────────────
  //
  // All factor contributions, signed (positive = favors this team)
  const seasonContrib  = seasonRunDiffPerGame  * PREVIEW_WEIGHTS.seasonRunDiff;
  const recentContrib  = last10RunDiffPerGame  * PREVIEW_WEIGHTS.recentRunDiff;
  const offenseContrib = offenseIndex          * PREVIEW_WEIGHTS.offense;
  const pitchContrib   = pitchingIndex         * PREVIEW_WEIGHTS.pitching;
  const homeContrib    = homeFieldAdjustment;

  const rawRating =
    50 + seasonContrib + recentContrib + offenseContrib + pitchContrib + homeContrib;

  const rating = clamp(rawRating, RATING_CLAMP.min, RATING_CLAMP.max);

  // ── 7. Driver notes ───────────────────────────────────────────────────────
  //
  // Identify the top 3 contributors (by absolute magnitude) in plain English.
  const contributions: Contribution[] = [
    {
      label: `season run diff (${fmt(seasonRunDiffPerGame)} R/G)`,
      pts: seasonContrib,
    },
    {
      label: `recent form (${fmt(last10RunDiffPerGame)} R/G L${gamesSampled})`,
      pts: recentContrib,
    },
    {
      label: recentForm
        ? `offense — ${(recentForm.l10RunsScored / Math.max(gamesSampled, 1)).toFixed(1)} R/G L${gamesSampled}`
        : "offense (proxy)",
      pts: offenseContrib,
    },
    {
      label: recentForm
        ? `pitching — ${(recentForm.l10RunsAllowed / Math.max(gamesSampled, 1)).toFixed(1)} allowed/G L${gamesSampled}`
        : "pitching (proxy)",
      pts: pitchContrib,
    },
    ...(isHome ? [{ label: "home field", pts: homeContrib }] : []),
  ];

  const driverNotes = buildDriverNotes(contributions);

  // ── 8. Data quality metadata ──────────────────────────────────────────────
  const dataQuality: StrengthDataQuality = {
    usedRealRecentForm: recentForm !== null && !recentForm.isApproximated,
    usedSeasonStats: seasonRecord !== null,
    fallbacksUsed,
  };

  return {
    teamId,
    teamName,
    abbr,
    rating,
    offenseIndex,
    pitchingIndex,
    seasonRunDiffPerGame,
    last10RunDiffPerGame,
    homeFieldAdjustment,
    driverNotes,
    dataQuality,
  };
}
