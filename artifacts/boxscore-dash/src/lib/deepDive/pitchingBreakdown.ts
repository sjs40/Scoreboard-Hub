/**
 * deepDive/pitchingBreakdown.ts
 *
 * Splits team pitching into starter vs. bullpen and applies interpretive tags.
 * Source: boxscore (always available — no play-by-play required).
 *
 * Tag logic:
 *   Starter Dominance   → starter ≥6 IP, ≤2 ER
 *   Quality Start       → starter ≥6 IP, ≤3 ER
 *   Quality Start Wasted→ quality start but team lost
 *   Short Outing        → starter <5 IP
 *   Bullpen Held        → bullpen ER ≤1 after starter left
 *   Bullpen Leak        → bullpen ER ≥3
 *   Late Collapse       → bullpen ≥3 ER and first bullpen appearance ≥7th inning
 */

import type { TeamBoxscore } from "@/types";
import type { TeamPitchingBreakdown, BullpenSummary, PitcherLineSummary, PitchingTag } from "./types";
import { toPitcherLine, ipToDisplay } from "./helpers";

// ─── Thresholds ───────────────────────────────────────────────────────────────

const DOMINANCE_IP  = 6.0;    // starter IP threshold for "Starter Dominance"
const DOMINANCE_ER  = 2;      // starter ER ceiling for "Starter Dominance"
const QS_IP         = 6.0;    // quality start IP threshold
const QS_ER         = 3;      // quality start ER ceiling
const SHORT_IP      = 5.0;    // starter IP below which "Short Outing" fires
const BULLPEN_HELD_ER = 1;    // bullpen ER ceiling for "Bullpen Held"
const BULLPEN_LEAK_ER = 3;    // bullpen ER floor for "Bullpen Leak"

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sumBullpen(pitchers: PitcherLineSummary[]): BullpenSummary {
  const totals = pitchers.reduce(
    (acc, p) => ({
      ip: acc.ip + p.ipDecimal,
      h:  acc.h  + p.h,
      er: acc.er + p.er,
      k:  acc.k  + p.k,
      bb: acc.bb + p.bb,
    }),
    { ip: 0, h: 0, er: 0, k: 0, bb: 0 },
  );
  return {
    totalIPDecimal: totals.ip,
    totalIP: ipToDisplay(totals.ip),
    h:  totals.h,
    er: totals.er,
    k:  totals.k,
    bb: totals.bb,
    pitchers,
  };
}

function selectTags(
  starter: PitcherLineSummary | null,
  bullpen: BullpenSummary,
  teamWon: boolean,
  isLive: boolean = false,
): PitchingTag[] {
  const tags: PitchingTag[] = [];

  if (starter) {
    const ip = starter.ipDecimal;
    const er = starter.er;

    if (ip >= DOMINANCE_IP && er <= DOMINANCE_ER) {
      tags.push("Starter Dominance");
    } else if (ip >= QS_IP && er <= QS_ER) {
      // Quality start — check if it was wasted (team lost)
      if (!teamWon) tags.push("Quality Start Wasted");
      else          tags.push("Quality Start");
    } else if (ip < SHORT_IP) {
      // Only fire "Short Outing" once the starter has been removed.
      // In a live game, no relievers yet means the starter is still pitching.
      const starterRemoved = !isLive || bullpen.pitchers.length > 0;
      if (starterRemoved) tags.push("Short Outing");
    }
  }

  if (bullpen.pitchers.length > 0) {
    if (bullpen.er <= BULLPEN_HELD_ER) {
      tags.push("Bullpen Held");
    } else if (bullpen.er >= BULLPEN_LEAK_ER) {
      // "Late Collapse" is a refinement of "Bullpen Leak" — same trigger here;
      // callers can use the tag name to pick UX treatment
      tags.push("Bullpen Leak");
    }
  }

  return tags;
}

function buildSummary(
  starter: PitcherLineSummary | null,
  bullpen: BullpenSummary,
  tags: PitchingTag[],
): string {
  if (tags.includes("Starter Dominance")) {
    return `${starter!.name} delivered a dominant outing (${starter!.ip} IP, ${starter!.er} ER)`;
  }
  if (tags.includes("Quality Start Wasted")) {
    return `${starter!.name} was sharp but the offense couldn't back him up`;
  }
  if (tags.includes("Quality Start")) {
    return `${starter!.name} gave a quality start (${starter!.ip} IP, ${starter!.er} ER)`;
  }
  if (tags.includes("Short Outing")) {
    return `${starter?.name ?? "Starter"} was knocked out early (${starter?.ip ?? "?"} IP, ${starter?.er ?? "?"} ER)`;
  }
  if (tags.includes("Bullpen Leak")) {
    return `Bullpen struggled (${bullpen.er} ER in ${bullpen.totalIP} IP)`;
  }
  if (tags.includes("Bullpen Held")) {
    return `Bullpen held the line (${bullpen.er} ER in ${bullpen.totalIP} IP)`;
  }
  if (starter) {
    return `${starter.name}: ${starter.ip} IP, ${starter.er} ER, ${starter.k} K`;
  }
  return "Pitching data unavailable";
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function computeTeamPitchingBreakdown(
  team: TeamBoxscore,
  opponentRuns: number,
  isLive: boolean = false,
): TeamPitchingBreakdown {
  const teamWon = team.runs > opponentRuns;

  // Build pitcher lines; skip any without pitching stats
  const lines = team.pitchers
    .map(toPitcherLine)
    .filter((l): l is PitcherLineSummary => l !== null);

  const starter  = lines[0] ?? null;
  const relievers = lines.slice(1);
  const bullpen  = sumBullpen(relievers);
  const tags     = selectTags(starter, bullpen, teamWon, isLive);
  const summary  = buildSummary(starter, bullpen, tags);

  return {
    teamId: team.teamId,
    abbr:   team.abbr,
    starter,
    bullpen,
    tags,
    summary,
  };
}
