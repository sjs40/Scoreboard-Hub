/**
 * Decision Loop — Configurable Thresholds
 *
 * All numeric thresholds and boundary values used by the decision-loop builders
 * live here.  This makes it easy to tune the model without hunting through
 * business logic.
 *
 * Convention:
 *  - UPPER_CASE keys within each group for readability
 *  - Comments on every threshold explain its meaning and where it is used
 */

// ─── Starter quality thresholds ───────────────────────────────────────────

export const STARTER = {
  /** StarterScore cutoff above which a pitcher is classified as "strong" (green). */
  STRONG_SCORE:     65,

  /** StarterScore cutoff below which a pitcher is classified as "weak" (orange). */
  WEAK_SCORE:       40,

  /** Average innings per start below which the "early exit risk" pocket fires. */
  SHORT_DURABILITY: 5.0,

  /**
   * Average innings per start above which the pitcher is considered a
   * "ground_ball_stabilizer" archetype candidate.
   */
  DURABLE_IP:       6.0,

  /** K-BB% above which the "bat_misser" archetype fires. */
  HIGH_KBB_PCT:     0.18,

  /** K-BB% below which the "command_technician" archetype fires instead of bat_misser. */
  LOW_KBB_PCT:      0.08,

  /** ERA above which the "fly_ball_risk" archetype fires. */
  HIGH_ERA:         4.8,

  /** ERA above which the ArsenalVulnerability "High ERA exposure" card fires. */
  VULN_ERA:         5.0,

  /**
   * StarterScore below which DeteriorationWatch.status = "danger".
   * Calibrated to roughly bottom-quartile MLB starters.
   */
  DANGER_SCORE:     35,

  /**
   * StarterScore range [DANGER_SCORE, SLIPPING_MAX) → status = "slipping".
   */
  SLIPPING_MAX:     55,
} as const;

// ─── Bullpen thresholds ───────────────────────────────────────────────────

export const BULLPEN = {
  /** FreshnessScore below which a team's bullpen is classified as "overworked". */
  OVERWORKED_SCORE:   45,

  /** FreshnessScore below which the late-inning PressurePocket fires. */
  PRESSURE_POCKET_SCORE: 40,

  /**
   * Edge magnitude (absolute difference in freshnessScore) above which a
   * bullpen watchlist item is generated for the weaker side.
   */
  WATCHLIST_GAP:      20,
} as const;

// ─── Edge indicator thresholds ────────────────────────────────────────────

export const EDGE = {
  /**
   * edgeScore ≥ LEAN_THRESHOLD → game has a meaningful lean.
   * Below this is "Coin Flip" territory for board item purposes.
   */
  LEAN_THRESHOLD:     5,

  /**
   * edgeScore ≥ STRONG_LEAN → qualifies for "strongest_lean" board item
   * (combined with confidence medium+).
   */
  STRONG_LEAN:        10,

  /**
   * edgeScore ≥ UPSET_THRESHOLD with confidence = "low" → "most_fragile_favorite"
   * board item fires.
   */
  UPSET_THRESHOLD:    8,
} as const;

// ─── Daily front door board item limits ───────────────────────────────────

export const BOARD = {
  /**
   * Minimum number of games on the slate for the front door board to generate
   * board items.  With fewer games, the signal pool is too small to be meaningful.
   */
  MIN_SLATE_SIZE:     3,

  /**
   * Maximum number of watchlist items to generate per slate.
   * Keeps the list scannable without overwhelming the user.
   */
  MAX_WATCHLIST_ITEMS: 4,
} as const;

// ─── Pressure pocket thresholds ───────────────────────────────────────────

export const PRESSURE_POCKET = {
  /**
   * Win probability of the leading team below which a close-game late-inning
   * pressure pocket fires.  Mirrors the edge threshold logic.
   */
  CLOSE_GAME_WIN_PROB: 0.60,
} as const;
