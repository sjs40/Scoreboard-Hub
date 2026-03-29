/**
 * Bullpen model types.
 *
 * BullpenBoard is the team-level view: overall health, danger meter, and a
 * leverage ladder of individual relievers sorted by importance.
 *
 * BullpenRelieverStatus represents a single reliever's availability and
 * freshness at game time.
 *
 * Note: The current preview model exposes only an aggregate freshnessScore
 * and edgeMagnitude (from BullpenDifferential).  Per-reliever data requires
 * the MLB Stats API /schedule?hydrate=linescore,person endpoint — that
 * integration is planned for a future prompt.  Until then, BullpenBoard will
 * be constructed from aggregate signals and leverageLadder will be empty.
 */

// ─── Individual reliever ──────────────────────────────────────────────────

export interface BullpenRelieverStatus {
  /**
   * MLB player ID — present only when populated from the API.
   * Optional so stub/placeholder entries are valid.
   */
  pitcherId?: number;

  pitcherName: string;

  /**
   * The reliever's expected role in the leverage ladder.
   *  - closer:  9th inning, save situations
   *  - setup:   7th–8th, high leverage
   *  - middle:  4th–7th, medium leverage / bridge
   *  - bulk:    long-man / opener follow
   */
  role: "closer" | "setup" | "middle" | "bulk";

  /**
   * Availability classification at game time.
   *  - available:  rested ≥2 days or low recent pitch count
   *  - limited:    usable but not ideal — recent work reduces sharpness
   *  - unlikely:   pitched 2+ days in a row or high pitch count yesterday
   */
  availability: "available" | "limited" | "unlikely";

  /**
   * 0–100 score representing how rested and effective this reliever is
   * projected to be tonight.  Mirrors the aggregate freshnessScore logic from
   * the preview BullpenDifferential.
   */
  freshnessScore: number;

  /**
   * Short, human-readable notes that explain the availability classification,
   * e.g. ["Pitched yesterday (18 pitches)", "Highest-leverage arm available"].
   */
  usageNotes: string[];
}

// ─── Team-level bullpen board ─────────────────────────────────────────────

export interface BullpenBoard {
  teamId: number;
  teamName: string;

  /**
   * Headline health classification derived from the aggregate freshnessScore
   * and leverageLadder availability distribution.
   *  - stable:     key arms rested, depth adequate
   *  - thin:       depth is limited but top arms are available
   *  - overworked: multiple key arms pitched recently; freshness is below 45
   *  - fragile:    all key arms limited or unlikely; high-leverage gap exists
   */
  overallStatus: "stable" | "thin" | "overworked" | "fragile";

  /**
   * 0–100 scale.  Higher = more danger tonight.
   * Derived from (100 - aggregate freshnessScore) + leverage-gap penalty.
   */
  dangerMeter: number;

  /**
   * Sorted high-to-low by leverage importance.  Each entry gives the user a
   * scannable relief hierarchy for tonight's game.
   * Empty array until per-reliever data is integrated.
   */
  leverageLadder: BullpenRelieverStatus[];

  /**
   * One-sentence narrative, e.g. "Closer available; setup arm limited after
   * 2 consecutive appearances.  Expect reduced leverage in the 7th."
   */
  summary: string;
}
