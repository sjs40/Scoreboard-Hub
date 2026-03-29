/**
 * deepDive/playerDeepDive.ts
 *
 * Produces a richer analytical view for a specific player.
 * Source: boxscore (always available — no play-by-play required).
 *
 * Design: two factory functions returned as closures over the full boxscore
 * so the caller can call getHitterDeepDive / getPitcherDeepDive on demand
 * rather than computing for every player on load.
 */

import type { TeamBoxscore, BoxscorePlayer, BattingStats } from "@/types";
import type {
  HitterDeepDive,
  PitcherDeepDive,
  HitterInterpretation,
  PitcherInterpretation,
} from "./types";
import { parseIP } from "@/api/gameDetail";

// ─── Thresholds ───────────────────────────────────────────────────────────────

/** contributionPct above which a hitter "Carried Offense" */
const CARRIED_PCT   = 60;
/** RBI count for "Big RBI Night" when contribution isn't that high */
const BIG_RBI       = 3;
/** Empty line: ≤1 H in ≥4 AB */
const EMPTY_H_MAX   = 1;
const EMPTY_AB_MIN  = 4;

const DOMINANT_K_MIN = 8;    // K count for "Dominant Start"
const DOMINANT_ER_MAX = 1;
const DOMINANT_IP_MIN = 6.0;
const SOLID_IP_MIN    = 5.0;
const SOLID_ER_MAX    = 3;
const DAMAGE_ER_MIN   = 4;   // ER count for "Damage Outing"

// ─── Hitter helpers ───────────────────────────────────────────────────────────

function buildHitterLine(b: BattingStats): string {
  const extras: string[] = [];
  if (b.hr > 0)      extras.push(`${b.hr}HR`);
  if (b.doubles > 0) extras.push(`${b.doubles}2B`);
  if (b.triples > 0) extras.push(`${b.triples}3B`);
  if (b.rbi > 0)     extras.push(`${b.rbi}RBI`);
  if (b.bb > 0)      extras.push(`${b.bb}BB`);
  const base = `${b.h}-${b.ab}`;
  return extras.length > 0 ? `${base}, ${extras.join(", ")}` : base;
}

function selectHitterInterpretation(
  b: BattingStats,
  contributionPct: number,
): HitterInterpretation {
  if (contributionPct >= CARRIED_PCT && b.rbi >= 2) return "Carried Offense";
  if (b.rbi >= BIG_RBI)                              return "Big RBI Night";
  if (b.ab >= EMPTY_AB_MIN && b.h <= EMPTY_H_MAX && b.bb === 0) return "Empty Line";
  if (b.h >= 2 || b.rbi >= 2 || b.runs >= 2)        return "Quietly Productive";
  return "Struggled";
}

// ─── Pitcher helpers ──────────────────────────────────────────────────────────

function selectPitcherInterpretation(
  ipDecimal: number,
  er: number,
  k: number,
  role: "starter" | "reliever",
): PitcherInterpretation {
  if (role === "starter") {
    if (ipDecimal >= DOMINANT_IP_MIN && er <= DOMINANT_ER_MAX && k >= DOMINANT_K_MIN) {
      return "Dominant Start";
    }
    if (ipDecimal >= DOMINANT_IP_MIN && er <= DOMINANT_ER_MAX) return "Solid Outing";
    if (ipDecimal >= SOLID_IP_MIN && er <= SOLID_ER_MAX)        return "Serviceable";
    if (er >= DAMAGE_ER_MIN)                                     return "Damage Outing";
    return "Quality Start Wasted";
  }
  // Reliever interpretation
  if (er === 0 && k >= 2)  return "High-Leverage Relief";
  if (er >= DAMAGE_ER_MIN) return "Damage Outing";
  if (er === 0)            return "Solid Outing";
  return "Mop-Up";
}

// ─── Factory closures ─────────────────────────────────────────────────────────

/**
 * Build the on-demand hitter lookup function.
 * Closes over both teams so it can find any player by ID.
 */
export function buildHitterLookup(away: TeamBoxscore, home: TeamBoxscore) {
  // Index all batters by id for O(1) lookup
  const all = new Map<number, { player: BoxscorePlayer; abbr: string; teamRuns: number }>();
  for (const p of away.batters) all.set(p.id, { player: p, abbr: away.abbr, teamRuns: away.runs });
  for (const p of home.batters) all.set(p.id, { player: p, abbr: home.abbr, teamRuns: home.runs });

  return function getHitterDeepDive(
    args: { id: number; name: string; abbr: string; teamRuns: number },
  ): HitterDeepDive | null {
    const entry = all.get(args.id);
    const player = entry?.player;
    if (!player?.batting) return null;

    const b = player.batting;
    const teamRuns = args.teamRuns > 0 ? args.teamRuns : 1;   // guard / 0
    const contributionPct = Math.round((b.rbi / teamRuns) * 100);
    const xbh = b.doubles + b.triples + b.hr;

    // RISP contribution — only if team RISP data is available and player has AB
    // (Individual RISP is not in the boxscore — mark as null)
    const rispContribution: string | null = null;

    return {
      playerId: player.id,
      name:     player.name,
      teamAbbr: args.abbr,
      line:     buildHitterLine(b),
      rbi:      b.rbi,
      runs:     b.runs,
      extraBaseHits: xbh,
      strikeouts: b.k,
      lob:      b.lob,
      rispContribution,
      contributionPct,
      interpretation: selectHitterInterpretation(b, contributionPct),
    };
  };
}

/**
 * Build the on-demand pitcher lookup function.
 */
export function buildPitcherLookup(away: TeamBoxscore, home: TeamBoxscore) {
  const all = new Map<number, { player: BoxscorePlayer; abbr: string }>();
  for (const p of away.pitchers) all.set(p.id, { player: p, abbr: away.abbr });
  for (const p of home.pitchers) all.set(p.id, { player: p, abbr: home.abbr });

  return function getPitcherDeepDive(
    args: { id: number; name: string; abbr: string },
  ): PitcherDeepDive | null {
    const entry = all.get(args.id);
    const player = entry?.player;
    if (!player?.pitching) return null;

    const pt = player.pitching;
    const role: "starter" | "reliever" = player.isStarter ? "starter" : "reliever";
    const kBBRatio = pt.bb > 0 ? Math.round((pt.k / pt.bb) * 10) / 10 : null;

    return {
      playerId: player.id,
      name:     player.name,
      teamAbbr: args.abbr,
      role,
      ip:       pt.ip,
      ipDecimal: pt.ipDecimal,
      h:        pt.h,
      er:       pt.er,
      k:        pt.k,
      bb:       pt.bb,
      hrAllowed: pt.hr,
      inheritedRunnersStranded: 0,   // not in boxscore; reserved for future use
      inheritedRunnersScored:   0,
      kBBRatio,
      interpretation: selectPitcherInterpretation(pt.ipDecimal, pt.er, pt.k, role),
    };
  };
}
