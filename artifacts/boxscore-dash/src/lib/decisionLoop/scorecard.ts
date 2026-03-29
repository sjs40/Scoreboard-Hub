/**
 * Model Scorecard — localStorage persistence layer
 *
 * Records pregame model leans and eventual game results so the scorecard
 * can surface recent model performance.  Framed as nailed / mixed / missed
 * (not win/loss) to keep the focus on model quality, not outcome.
 *
 * Classification:
 *   "nailed" — lean team won AND the lean was meaningful (winProb ≥ 0.58)
 *   "mixed"  — lean team won on a weak lean, OR lean team lost in a close game
 *              (within 1 run after the 8th)
 *   "missed" — lean team lost, not a close game
 *
 * Usage:
 *   recordGameLean(ctx)            — call once at game load, before first pitch
 *   recordGameResult(gamePk, ...)  — call once game is final
 *   getModelScorecard()            — returns the current ModelScorecard for the UI
 */

import type { PreviewGameContext } from "@/lib/preview/types";
import type { ModelScorecard }     from "./types/frontDoor";

const SCORECARD_KEY = "boxscore_model_scorecard_v1";
const MAX_RECORDS   = 25;

// ─── Internal stored record ────────────────────────────────────────────────

interface StoredLeanRecord {
  gamePk:         number;
  date:           string;           // ISO "YYYY-MM-DD"
  leanTeamAbbr:   string;
  leanWinProb:    number;           // model's projected win prob for the lean team
  confidence:     "high" | "medium" | "low";
  result:         "nailed" | "mixed" | "missed" | null; // null = not yet resolved
}

// ─── Public API ────────────────────────────────────────────────────────────

/**
 * Records a pregame lean for a game.  Safe to call multiple times —
 * duplicate gamePk entries are ignored.
 */
export function recordGameLean(ctx: PreviewGameContext): void {
  const records = loadRecords();
  if (records.some(r => r.gamePk === ctx.gamePk)) return;

  const isHomeLean = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId;
  const leanWinProb = isHomeLean
    ? ctx.projection.homeWinProb
    : ctx.projection.awayWinProb;

  const record: StoredLeanRecord = {
    gamePk:       ctx.gamePk,
    date:         new Date().toISOString().slice(0, 10),
    leanTeamAbbr: isHomeLean ? ctx.homeTeamAbbr : ctx.awayTeamAbbr,
    leanWinProb,
    confidence:   ctx.projection.confidence,
    result:       null,
  };

  saveRecords([record, ...records].slice(0, MAX_RECORDS));
}

/**
 * Marks a game result after it is final.
 *
 * @param gamePk        The MLB game ID
 * @param leanTeamWon   Did the model's lean team win?
 * @param wasClose      Was the final margin ≤ 1 run?  (affects mixed vs. missed)
 */
export function recordGameResult(
  gamePk:      number,
  leanTeamWon: boolean,
  wasClose:    boolean
): void {
  const records = loadRecords();
  const idx     = records.findIndex(r => r.gamePk === gamePk);
  if (idx < 0) return;

  const record = records[idx];
  let result: "nailed" | "mixed" | "missed";

  if (leanTeamWon && record.leanWinProb >= 0.58) {
    result = "nailed";
  } else if (leanTeamWon || wasClose) {
    result = "mixed";
  } else {
    result = "missed";
  }

  records[idx] = { ...record, result };
  saveRecords(records);
}

/**
 * Returns the current ModelScorecard for display in DailyFrontDoor or the UI.
 * Degrades gracefully when no records exist yet.
 */
export function getModelScorecard(): ModelScorecard {
  const records  = loadRecords();
  const resolved = records.filter(r => r.result !== null);

  if (resolved.length === 0) {
    return {
      recentCalls: [],
      summary:
        "Scorecard populates as games complete — check back after tonight's slate.",
    };
  }

  const recentCalls = resolved.slice(0, 10).map(r => ({
    gamePk:   r.gamePk,
    leanTeam: r.leanTeamAbbr,
    result:   r.result as "nailed" | "mixed" | "missed",
  }));

  const n       = resolved.length;
  const nailed  = resolved.filter(r => r.result === "nailed").length;
  const mixed   = resolved.filter(r => r.result === "mixed").length;
  const missed  = n - nailed - mixed;

  // Weighted on-target rate: nailed = 1.0, mixed = 0.5, missed = 0
  const onTargetPct = Math.round(((nailed + mixed * 0.5) / n) * 100);

  return {
    recentCalls,
    summary:
      `Last ${n} tracked games — ${nailed} nailed, ${mixed} mixed, ${missed} missed ` +
      `(${onTargetPct}% on-target).`,
  };
}

// ─── Internal helpers ──────────────────────────────────────────────────────

function loadRecords(): StoredLeanRecord[] {
  try {
    const raw = localStorage.getItem(SCORECARD_KEY);
    return raw ? (JSON.parse(raw) as StoredLeanRecord[]) : [];
  } catch {
    return [];
  }
}

function saveRecords(records: StoredLeanRecord[]): void {
  try {
    localStorage.setItem(SCORECARD_KEY, JSON.stringify(records));
  } catch {
    // localStorage unavailable (SSR, private mode, quota exceeded) — silent fail
  }
}
