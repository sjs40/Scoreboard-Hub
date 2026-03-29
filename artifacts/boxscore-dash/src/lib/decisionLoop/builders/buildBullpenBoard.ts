/**
 * buildBullpenBoardFromAggregate
 *
 * Constructs a BullpenBoard from the aggregate BullpenPreviewScore already
 * available in PreviewGameContext.bullpenDifferential.
 *
 * LIMITATION: Per-reliever data (leverageLadder) requires an additional
 * MLB Stats API call for individual pitcher usage logs, which is not yet
 * integrated.  The leverageLadder is left empty and the board is built
 * entirely from team-aggregate signals.
 *
 * Classification logic:
 *   freshnessScore ≥ 70  → "stable"
 *   freshnessScore 55–69 → "thin"    (quality may be present, depth is limited)
 *   freshnessScore 40–54 → "overworked"
 *   freshnessScore < 40  → "fragile"
 *
 * dangerMeter formula:
 *   = clamp(round((1 - freshnessScore/100) * 70 + qualityRisk * 0.6), 0, 100)
 *   where qualityRisk = max(0, 50 - bullpenScore)
 *   This weights freshness 70% and quality shortfall 30% of the danger signal.
 */

import type { BullpenPreviewScore } from "@/lib/preview/types";
import type { BullpenBoard }        from "../types/bullpen";

export function buildBullpenBoardFromAggregate(
  bp:       BullpenPreviewScore,
  teamId:   number,
  teamName: string
): BullpenBoard {
  const { freshnessScore, bullpenScore, usageNotes, explanation } = bp;

  // ── Status classification ─────────────────────────────────────────────
  const overallStatus: BullpenBoard["overallStatus"] =
    freshnessScore >= 70 ? "stable"     :
    freshnessScore >= 55 ? "thin"       :
    freshnessScore >= 40 ? "overworked" : "fragile";

  // ── Danger meter ──────────────────────────────────────────────────────
  //    Higher = more likely to crack in a close late-inning situation.
  const freshnessRisk = Math.round((1 - freshnessScore / 100) * 70);
  const qualityRisk   = Math.max(0, 50 - bullpenScore);
  const dangerMeter   = Math.min(100, Math.round(freshnessRisk + qualityRisk * 0.6));

  // ── Leverage ladder ───────────────────────────────────────────────────
  //    Empty until per-reliever usage data integration is complete.
  //    Roles will be: closer → setup → middle → bulk.
  //    NOTE: wire up in the bullpen data integration prompt.

  // ── Summary sentence ──────────────────────────────────────────────────
  const statusLabel =
    overallStatus === "stable"     ? "rested and capable"   :
    overallStatus === "thin"       ? "capable but stretched" :
    overallStatus === "overworked" ? "showing fatigue signs" :
    "running on empty";

  const usageClause = usageNotes.length > 0
    ? ` ${usageNotes[0].trim()}.`
    : "";

  const qualityClause =
    bullpenScore >= 60 ? " Quality profile is solid." :
    bullpenScore <= 40 ? " Quality profile is below average." :
    "";

  const summary =
    `${overallStatus.charAt(0).toUpperCase() + overallStatus.slice(1)} — ` +
    `${statusLabel} (freshnessScore ${freshnessScore}/100, danger ${dangerMeter}/100).` +
    usageClause +
    qualityClause;

  return {
    teamId,
    teamName,
    overallStatus,
    dangerMeter,
    leverageLadder: [], // requires per-reliever API integration
    summary,
  };
}
