/**
 * buildLineupFragilityFromProfile
 *
 * Derives a lineup fragility assessment from the team's aggregate strength
 * profile (TrueTeamStrength).  Actual per-player lineup data is NOT available
 * from the MLB free API without additional roster+game hydration calls.
 *
 * FALLBACK APPROACH:
 *   - offenseIndex:   L10 runs scored above/below league average (normalized)
 *   - rating:         composite team quality (0–100, centered at 50)
 *   - last10RunDiffPerGame: recent run differential context
 *
 * Classification rules (ordered by priority):
 *   1. "deep"             — rating ≥ 58 AND offenseIndex ≥ 0.25
 *   2. "top_heavy"        — offenseIndex ≥ 0.35 AND rating < 54 (hot at top, limited depth)
 *   3. "power_dependent"  — rating ≥ 54 AND offenseIndex between -0.1 and 0.25
 *                           (decent team but offense not consistently above average)
 *   4. "contact_light"    — offenseIndex < -0.15 (below-average run scoring)
 *   5. "split_reliant"    — detected when driverNotes mention handedness split signals
 *                           (rare fallback — only if explicit mention in driverNotes)
 *   6. default: "deep"    — balanced profile, no strong structural signal
 *
 * concentrationScore: 0–100, higher = more concentrated / fragile.
 *   deep               → 20–30
 *   top_heavy          → 65–75
 *   power_dependent    → 50–60
 *   contact_light      → 45–55
 *   split_reliant      → 60–70
 *
 * dataSource is always "team_profile" here — will be overridden to
 * "lineup_data" when actual lineup API data is integrated.
 */

import type { TrueTeamStrength } from "@/lib/preview/types";
import type { LineupFragility }  from "../types/lineup";

export function buildLineupFragilityFromProfile(
  strength: TrueTeamStrength
): LineupFragility {
  const { rating, offenseIndex, last10RunDiffPerGame, driverNotes, abbr } = strength;

  // ── Rule 5: split-reliant detection (rare, via driverNotes heuristic) ──
  const splitMentioned = driverNotes.some(
    n => /split|platoon|lefty|righty|hand/i.test(n)
  );
  if (splitMentioned) {
    return {
      label: "split_reliant",
      explanation:
        `${abbr}'s offensive profile shows a noted handedness split pattern — ` +
        `effectiveness may vary significantly based on the opposing starter's arm side.`,
      concentrationScore: 65,
      dataSource: "team_profile",
    };
  }

  // ── Rule 1: deep ────────────────────────────────────────────────────────
  if (rating >= 58 && offenseIndex >= 0.25) {
    return {
      label: "deep",
      explanation:
        `Strong overall team (${rating.toFixed(0)}/100) with above-average recent ` +
        `offense (offenseIndex ${offenseIndex.toFixed(2)}) — production projects to ` +
        `be distributed across the batting order rather than concentrated at the top.`,
      concentrationScore: Math.max(15, Math.round(35 - offenseIndex * 20)),
      dataSource: "team_profile",
    };
  }

  // ── Rule 2: top_heavy ────────────────────────────────────────────────────
  if (offenseIndex >= 0.35 && rating < 54) {
    return {
      label: "top_heavy",
      explanation:
        `${abbr} scores above average recently (offenseIndex ${offenseIndex.toFixed(2)}) ` +
        `but overall team quality is limited — production is likely concentrated ` +
        `in the top of the order; neutralizing those spots reduces the threat significantly.`,
      concentrationScore: 70,
      dataSource: "team_profile",
    };
  }

  // ── Rule 4: contact_light ────────────────────────────────────────────────
  if (offenseIndex < -0.15) {
    const rdLabel =
      last10RunDiffPerGame < -1.0 ? "and run differential is negative" :
      last10RunDiffPerGame > 0   ? "despite positive run differential" :
      "";
    return {
      label: "contact_light",
      explanation:
        `${abbr} is scoring below league average recently (offenseIndex ` +
        `${offenseIndex.toFixed(2)}) ${rdLabel} — lineup struggles to sustain ` +
        `rallies and is most vulnerable to strikeout-heavy pitching profiles.`,
      concentrationScore: Math.min(65, Math.round(50 - offenseIndex * 25)),
      dataSource: "team_profile",
    };
  }

  // ── Rule 3: power_dependent ─────────────────────────────────────────────
  if (rating >= 54 && offenseIndex < 0.25) {
    return {
      label: "power_dependent",
      explanation:
        `${abbr} is a solid team overall (${rating.toFixed(0)}/100) but recent ` +
        `run-scoring is modest (offenseIndex ${offenseIndex.toFixed(2)}) — likely ` +
        `dependent on extra-base contact for runs; ground-ball pitchers match up favorably.`,
      concentrationScore: 55,
      dataSource: "team_profile",
    };
  }

  // ── Default: balanced deep ───────────────────────────────────────────────
  return {
    label: "deep",
    explanation:
      `Balanced offensive profile for ${abbr} — no strong structural concentration ` +
      `or weakness detected from available team-level signals.`,
    concentrationScore: 30,
    dataSource: "team_profile",
  };
}
