/**
 * Swing points — conditional game-state pivots for a single game.
 *
 * A swing point is a plain-English "if X happens, then Y follows" statement
 * generated from the model's existing signals.  They are intentionally concise
 * and game-specific — not generic advice.
 *
 * 2–3 swing points are generated per game.  The generator suppresses weak or
 * redundant points so every item in the list earns its place.
 */

export interface SwingPoint {
  /**
   * The triggering condition, written in present-tense "if" form.
   * e.g. "If the home starter exits before the sixth inning"
   */
  condition: string;

  /**
   * The expected game-state consequence when the condition fires.
   * e.g. "the bullpen load increases and the freshness edge swings to the away side"
   */
  impact: string;

  /**
   * How this swing point relates to the lean team.
   *  - "positive":  condition firing would benefit the lean team
   *  - "negative":  condition firing would hurt the lean team (thesis risk)
   *  - "neutral":   condition firing changes the game environment without a
   *                 clear directional advantage (e.g. volatile scoring context)
   */
  direction: "positive" | "negative" | "neutral";
}
