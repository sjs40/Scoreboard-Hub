/**
 * Lineup analysis types.
 *
 * LineupFragility captures how concentrated or distributed a team's offensive
 * production is — relevant for matching up against specific pitcher archetypes.
 *
 * PressurePocket identifies specific inning windows where the game state is
 * most likely to shift sharply, derived from starter durability and bullpen
 * freshness (currently available) and lineup construction (future).
 *
 * Note: LineupFragility requires per-game lineup data from the MLB Stats API
 * /schedule?hydrate=lineups endpoint.  That integration is planned for a
 * future prompt.  PressurePocket is currently derived from starter/bullpen
 * signals already available in PreviewGameContext.
 */

// ─── Lineup fragility ─────────────────────────────────────────────────────

export interface LineupFragility {
  /**
   * The dominant structural label for this lineup.
   *  - top_heavy:        run production heavily concentrated in spots 1–4
   *  - deep:             balanced production across 1–8; resistant to matchup-targeting
   *  - power_dependent:  relies on extra-base hits; vulnerable to contact-suppression starters
   *  - contact_light:    low batting average / contact rate; lives on walks and power
   *  - split_reliant:    strong vs. one handedness, fragile vs. the other
   */
  label:
    | "top_heavy"
    | "deep"
    | "power_dependent"
    | "contact_light"
    | "split_reliant";

  /**
   * One-sentence explanation readable in the UI, e.g.
   * "Production concentrated in the top three spots — neutralize Judge and
   * Stanton and the lineup loses most of its extra-base threat."
   */
  explanation: string;

  /**
   * 0–100 concentration score.  Higher = more concentrated / fragile.
   * A deep, balanced lineup scores near 20; a top-heavy lineup near 80.
   * Calculated from the wRC+ distribution across batting order positions when
   * lineup data is available; derived from team profile when not.
   */
  concentrationScore: number;

  /**
   * How this fragility assessment was derived.
   *  - "lineup_data":    computed from actual per-player lineup composition
   *                      (requires roster + lineup API integration — future)
   *  - "team_profile":   inferred from aggregate team strength / offense index
   *                      (current implementation — conservative and honest)
   */
  dataSource: "lineup_data" | "team_profile";
}

// ─── Pressure pockets ─────────────────────────────────────────────────────

/**
 * A pressure pocket is a specific inning window where a meaningful game-state
 * shift is more likely than average — based on starter durability, bullpen
 * freshness, and (in future) lineup split mismatches.
 *
 * They are used both in the Pregame Intelligence view (as a preview heads-up)
 * and by the Live State Engine (to raise tracking sensitivity during that window).
 */
export interface PressurePocket {
  /**
   * The inning window as a readable string, e.g. "5th–6th", "7th–9th", "8th–9th".
   * Used as a section label in the UI.
   */
  inningWindow: string;

  /**
   * Human-readable explanation of why this window carries elevated risk,
   * referencing the specific driver (starter durability, bullpen fatigue, etc.)
   */
  explanation: string;

  /**
   * Signal confidence for this pocket.  Mirrors the originating data source's
   * confidence level — low-confidence pockets are displayed with a softer style.
   */
  confidence: "high" | "medium" | "low";
}
