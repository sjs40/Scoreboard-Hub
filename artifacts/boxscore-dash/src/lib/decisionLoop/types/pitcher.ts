/**
 * Pitcher shape types.
 *
 * PitcherArchetype classifies how a starter gets outs — relevant for predicting
 * which lineup types they match up well or poorly against.
 *
 * ArsenalVulnerability identifies specific conditions that give opposing offenses
 * a systematic opening against this pitcher.
 *
 * DeteriorationWatch tracks whether the pitcher's current-game performance is
 * trending toward an early exit — used by the Live State Engine to raise pull
 * alerts before the manager makes the move.
 *
 * PitcherShape is the bundled output combining all three for a single starter.
 */

// ─── Archetype ────────────────────────────────────────────────────────────

export interface PitcherArchetype {
  /**
   * How this pitcher gets outs:
   *  - bat_misser:              high K-BB% — generates swings-and-misses; dominant when healthy
   *  - weak_contact:            generates weak contact via pitch mix; not a strikeout arm
   *  - command_technician:      relies on location and sequencing; vulnerable when control lapses
   *  - ground_ball_stabilizer:  durable contact-inducer; keeps the ball in the yard
   *  - fly_ball_risk:           allows elevated exit velocity / home runs; parks matter
   */
  label:
    | "bat_misser"
    | "weak_contact"
    | "command_technician"
    | "ground_ball_stabilizer"
    | "fly_ball_risk";

  /**
   * One-sentence explanation to display in the UI, referencing the specific
   * stat or pattern that drives the classification.
   */
  explanation: string;
}

// ─── Arsenal vulnerability ────────────────────────────────────────────────

/**
 * A specific, exploitable weakness in this pitcher's profile at the moment of
 * this game.  null when no meaningful vulnerability is detected above threshold.
 */
export interface ArsenalVulnerability {
  /**
   * Short title for UI display, e.g. "High ERA exposure" or "Early exit risk".
   */
  title: string;

  /**
   * Full explanation with supporting stats, e.g.
   * "5.12 ERA over last 8 starts — power lineups should target this starter
   * aggressively in favorable counts."
   */
  explanation: string;

  /**
   * Confidence in this vulnerability based on sample size and data source.
   * Low confidence is displayed with a softer style and a sample-size caveat.
   */
  confidence: "high" | "medium" | "low";
}

// ─── Deterioration watch ──────────────────────────────────────────────────

/**
 * Tracks whether a starter is trending toward an early pull.
 * At pregame this is a forecast; during the game the Live State Engine
 * updates it based on pitch count, walks, and hard contact events.
 */
export interface DeteriorationWatch {
  /**
   *  - stable:     no meaningful pull signals expected
   *  - slipping:   below-average projection; watch first-inning command
   *  - danger:     clear early-exit risk — model expects a short start
   *  - pull_soon:  live — real-time signals (pitch count, base traffic) suggest
   *                pull decision is imminent (used by Live State Engine only)
   */
  status: "stable" | "slipping" | "danger" | "pull_soon";

  /**
   * The specific factors driving the deterioration status, e.g.
   * ["StarterScore 32/100", "5.44 ERA", "avg 4.6 IP/gs"].
   * Empty when status is "stable".
   */
  triggers: string[];

  /**
   * One-sentence narrative for the user, e.g.
   * "Pitcher is below league average in current form — watch for elevated
   * pitch counts or walks as an early pull signal."
   */
  explanation: string;
}

// ─── Full pitcher shape bundle ─────────────────────────────────────────────

/**
 * Aggregated pitcher shape for a single starter.
 * This is the output unit passed into PregameIntelligence and displayed in the
 * Pitcher Shape sub-section.
 */
export interface PitcherShape {
  teamId: number;
  pitcherName: string;
  archetype: PitcherArchetype;

  /**
   * null when no vulnerability clears the detection threshold.
   */
  vulnerability: ArsenalVulnerability | null;

  deterioration: DeteriorationWatch;
}
