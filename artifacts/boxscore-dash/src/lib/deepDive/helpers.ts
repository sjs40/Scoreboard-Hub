/**
 * deepDive/helpers.ts
 * Shared pure helpers used across the deep-dive modules.
 * No side-effects. No network calls.
 */

import type { Play, BattingStats, BoxscorePlayer } from "@/types";
import type { PitcherLineSummary } from "./types";
import { parseIP } from "@/api/gameDetail";

// ─── Pre-play base state tracking ────────────────────────────────────────────

export type BaseLabel = "1B" | "2B" | "3B";

export interface PrePlayState {
  /** Which bases were occupied BEFORE the play started. */
  bases: BaseLabel[];
  /** Out count BEFORE the play (derived from count.outs and whether the play produced an out). */
  outs: number;
}

/**
 * For every play, compute the pre-play base state and pre-play out count.
 *
 * Pre-play base state = the previous play's `matchup.postOn*` fields.
 * This correctly handles stationary runners (who don't appear in `runners[]`).
 *
 * `count.outs` is the out count AFTER the play. Pre-play outs are derived as:
 *   - If count.outs increased vs the half-inning tracker → the play made an out → preOuts = count.outs - 1
 *   - Otherwise → no out was made → preOuts = count.outs
 *
 * Returns a parallel array to `plays` with the pre-play state for each play.
 */
export function buildPrePlayStates(plays: Play[]): PrePlayState[] {
  const states: PrePlayState[] = [];
  let prevPost: { first: boolean; second: boolean; third: boolean } = { first: false, second: false, third: false };
  let prevHalf = "";
  let prevInning = -1;

  for (let i = 0; i < plays.length; i++) {
    const play = plays[i];
    const { halfInning, inning } = play.about;

    // Reset base state at inning-half boundaries
    const halfKey = `${inning}-${halfInning}`;
    if (halfKey !== `${prevInning}-${prevHalf}`) {
      prevPost = { first: false, second: false, third: false };
      prevHalf = halfInning;
      prevInning = inning;
    }

    const bases: BaseLabel[] = [];
    if (prevPost.first)  bases.push("1B");
    if (prevPost.second) bases.push("2B");
    if (prevPost.third)  bases.push("3B");

    // Pre-play outs: count.outs is post-play. If the play made an out, subtract 1.
    const outsAfter = play.count.outs;
    // Determine if the play added an out by comparing to previous outsAfter
    // Simpler heuristic: if event is an out-producing event, preOuts = outsAfter - 1
    const evt = play.result.event.toLowerCase();
    const isOutEvent = OUT_EVENTS.has(evt);
    const preOuts = isOutEvent ? Math.max(0, outsAfter - 1) : outsAfter;

    states.push({ bases, outs: preOuts });

    // Update post-play base state from this play's matchup.postOn*
    prevPost = {
      first:  !!play.matchup.postOnFirst,
      second: !!play.matchup.postOnSecond,
      third:  !!play.matchup.postOnThird,
    };
  }

  return states;
}

/** Events that consume an out (used for preOuts derivation). */
const OUT_EVENTS = new Set([
  "strikeout", "strikeout double play",
  "groundout", "ground out", "lineout", "line out",
  "flyout", "fly out", "pop out", "pop-out",
  "forceout", "force out",
  "fielders choice", "fielders choice out",
  "double play", "grounded into dp", "triple play",
  "batter out", "bunt groundout", "bunt lineout", "bunt pop out",
]);

// ─── Play classification ──────────────────────────────────────────────────────

/**
 * Events that count as traditional at-bats (not walks/HBP/SF/SB).
 * Lowercase for case-insensitive matching.
 */
const AB_EVENTS = new Set([
  "single", "double", "triple", "home run",
  "strikeout", "strikeout double play",
  "groundout", "ground out", "lineout", "line out",
  "flyout", "fly out", "pop out", "pop-out",
  "forceout", "force out", "fielders choice", "fielders choice out",
  "double play", "grounded into dp", "triple play",
  "batter out", "bunt groundout", "bunt lineout", "bunt pop out",
]);

const HIT_EVENTS = new Set([
  "single", "double", "triple", "home run",
]);

/** Returns true if this play represents a traditional at-bat. */
export function isAtBat(event: string): boolean {
  return AB_EVENTS.has(event.toLowerCase());
}

/** Returns true if this at-bat resulted in a hit. */
export function isHit(event: string): boolean {
  return HIT_EVENTS.has(event.toLowerCase());
}

/**
 * Describe the base-out situation as a human string.
 * e.g. "Bases loaded, 1 out", "Runners on 2nd and 3rd, 0 outs"
 */
export function describeBaseOutState(bases: BaseLabel[], outs: number): string {
  const outsLabel = outs === 1 ? "1 out" : `${outs} outs`;
  const on1 = bases.includes("1B");
  const on2 = bases.includes("2B");
  const on3 = bases.includes("3B");
  const count = (on1 ? 1 : 0) + (on2 ? 1 : 0) + (on3 ? 1 : 0);

  if (count === 3) return `Bases loaded, ${outsLabel}`;
  if (count === 0) return `Bases empty, ${outsLabel}`;
  if (on2 && on3)  return `Runners on 2nd and 3rd, ${outsLabel}`;
  if (on1 && on3)  return `Runners on 1st and 3rd, ${outsLabel}`;
  if (on1 && on2)  return `Runners on 1st and 2nd, ${outsLabel}`;
  if (on3)         return `Runner on 3rd, ${outsLabel}`;
  if (on2)         return `Runner on 2nd, ${outsLabel}`;
  return `Runner on 1st, ${outsLabel}`;
}

/**
 * Leverage score for a missed-opportunity play.
 * Higher = more critical moment. Used for sorting only, not displayed.
 */
export function leverageScore(bases: BaseLabel[], outs: number, inning: number): number {
  const baseCount = bases.length;
  const risp = bases.some((b) => b === "2B" || b === "3B");
  const loaded = baseCount === 3;

  let score = 0;
  if (loaded)        score += 40;
  else if (risp)     score += 25;
  else if (baseCount > 0) score += 10;

  // Fewer outs = more opportunity wasted
  score += (2 - outs) * 15;

  // Later innings are higher leverage
  if (inning >= 8)   score += 20;
  else if (inning >= 7) score += 10;
  else if (inning >= 5) score += 5;

  return score;
}

// ─── Batting aggregation ──────────────────────────────────────────────────────

/** Sum key batting stats across all batters who have stats. */
export function sumTeamBatting(batters: BoxscorePlayer[]): {
  ab: number; h: number; bb: number; k: number;
  doubles: number; triples: number; hr: number; totalBases: number;
  runs: number; rbi: number; lob: number;
} {
  const zero = { ab:0, h:0, bb:0, k:0, doubles:0, triples:0, hr:0, totalBases:0, runs:0, rbi:0, lob:0 };
  return batters.reduce((acc, b) => {
    if (!b.batting) return acc;
    const s = b.batting as BattingStats;
    return {
      ab:         acc.ab + s.ab,
      h:          acc.h + s.h,
      bb:         acc.bb + s.bb,
      k:          acc.k + s.k,
      doubles:    acc.doubles + s.doubles,
      triples:    acc.triples + s.triples,
      hr:         acc.hr + s.hr,
      totalBases: acc.totalBases + s.totalBases,
      runs:       acc.runs + s.runs,
      rbi:        acc.rbi + s.rbi,
      lob:        acc.lob + s.lob,
    };
  }, zero);
}

// ─── Pitcher line builder ─────────────────────────────────────────────────────

/** Build a PitcherLineSummary from a BoxscorePlayer who has pitching stats. */
export function toPitcherLine(p: BoxscorePlayer): PitcherLineSummary | null {
  if (!p.pitching) return null;
  const pt = p.pitching;
  return {
    playerId: p.id,
    name: p.name,
    note: pt.note,
    ip: pt.ip,
    ipDecimal: pt.ipDecimal,
    h: pt.h,
    er: pt.er,
    k: pt.k,
    bb: pt.bb,
    hr: pt.hr,
    pitches: pt.pitches,
  };
}

// ─── IP decimal to display string ────────────────────────────────────────────

/** Convert decimal IP back to display string: 5.667 → "5.2", 6.0 → "6.0" */
export function ipToDisplay(ipDecimal: number): string {
  const whole = Math.floor(ipDecimal);
  const thirds = Math.round((ipDecimal - whole) * 3);
  return `${whole}.${thirds}`;
}
