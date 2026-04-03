/**
 * deepDive/advancedTeamStats.ts
 *
 * Computes game-level advanced offensive stats from boxscore batter data.
 * Source: BoxscorePlayer[].batting — no play-by-play required.
 *
 * Formulas (game-level approximations):
 *   OBP = (H + BB) / (AB + BB)          — omits HBP, SF (not in boxscore)
 *   SLG = totalBases / AB
 *   OPS = OBP + SLG
 *   bbRate = BB / (AB + BB)
 *   kRate  = K  / (AB + BB)
 *
 * Note: OBP is slightly understated without HBP/SF, but those are rare enough
 * (<2% of PAs) that the approximation is fine for display purposes.
 */

import type { TeamBoxscore } from "@/types";
import type { TeamAdvancedStats } from "./types";
import { sumTeamBatting } from "./helpers";

// ─── Interpretation thresholds ────────────────────────────────────────────────

const HIGH_OBP       = 0.350;   // "High traffic" threshold
const LOW_CONVERSION = 0.40;    // runs/runner threshold for "weak conversion"
const POWER_XBH      = 3;       // XBH count for "Power-driven offense"
const HIGH_K_RATE    = 0.28;    // "Low-contact game"
const HIGH_BB_RATE   = 0.12;    // "Disciplined approach"
const EMPTY_OBP_OBP  = 0.320;   // OBP floor for "Empty OBP" (good OBP but few runs)
const EMPTY_OBP_RUNS = 2;       // max runs to call it "Empty OBP"

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number, decimals = 3): string {
  return n.toFixed(decimals).replace(/^0/, ""); // ".342" not "0.342"
}

function selectInterpretation(
  obp: number, runs: number,
  bbRate: number, kRate: number,
  xbh: number, ab: number,
): string {
  // OBP good but scored few → stranded runners
  if (obp >= EMPTY_OBP_OBP && runs <= EMPTY_OBP_RUNS) return "Empty OBP";

  // High OBP but low conversion (runs vs expected)
  const runners = ab > 0 ? (obp * (ab + ab * bbRate / (1 - bbRate))) : 0;
  if (obp >= HIGH_OBP && runners > 0 && runs / runners < LOW_CONVERSION) {
    return "High traffic, weak conversion";
  }

  // Power offensive profile
  if (xbh >= POWER_XBH) return "Power-driven offense";

  // Contact quality
  if (kRate >= HIGH_K_RATE) return "Low-contact game";
  if (bbRate >= HIGH_BB_RATE) return "Disciplined approach";

  return "Balanced offensive output";
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function computeTeamAdvancedStats(team: TeamBoxscore): TeamAdvancedStats {
  const s = sumTeamBatting(team.batters);
  const pa = s.ab + s.bb;   // plate appearances proxy (omits HBP/SF — acceptable)

  const obp = pa > 0 ? (s.h + s.bb) / pa : 0;
  const slg = s.ab > 0 ? s.totalBases / s.ab : 0;
  const ops = obp + slg;
  const bbRate = pa > 0 ? s.bb / pa : 0;
  const kRate  = pa > 0 ? s.k  / pa : 0;
  const xbh    = s.doubles + s.triples + s.hr;

  const displayLine = [
    `OBP ${fmt(obp)}`,
    `SLG ${fmt(slg)}`,
    `OPS ${fmt(ops)}`,
  ].join(" · ");

  return {
    teamId: team.teamId,
    abbr:   team.abbr,
    obp,
    slg,
    ops,
    bbRate,
    kRate,
    bb: s.bb,
    k:  s.k,
    bf: pa,
    h:  s.h,
    extraBaseHits: xbh,
    totalBases: s.totalBases,
    displayLine,
    interpretation: selectInterpretation(obp, team.runs, bbRate, kRate, xbh, s.ab),
  };
}
