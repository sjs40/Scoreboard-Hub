/**
 * liveEngine.ts — output types for the 7 Live State Engine components.
 *
 * Each component is independently renderable: minimal cross-dependencies,
 * testable in isolation, and safe to null/suppress when data is weak.
 *
 * Components:
 *   1. LiveScriptTracker    — pregame script vs. actual game evolution
 *   2. LiveEdgeMovement     — direction of model edge from pregame to now
 *   3. LiveBullpenState     — per-team bullpen depletion from live usage
 *   4. ActivePressurePocket — which pregame pocket is live/upcoming
 *   5. LiveDeteriorationState — live pitcher stress signals
 *   6. LeverageAlert        — high-signal-only late-game situation alert
 *   7. NextInningWatchpoint — one concise next-inning note
 */

// ─── 1. Live Script Tracker ───────────────────────────────────────────────

/**
 * Whether the pregame script is playing out as predicted.
 *
 *  on_track:  game is unfolding as the pregame model expected
 *  drifting:  early signals are inconsistent — watch closely
 *  broken:    the script's core assumption has failed
 *  pivoting:  game entered a state the pregame model didn't anticipate
 */
export type ScriptStatus = "on_track" | "drifting" | "broken" | "pivoting";

export interface LiveScriptTracker {
  status: ScriptStatus;
  /** One-sentence explanation (compact — max ~15 words) */
  explanation: string;
  /** 1–2 specific triggers driving this assessment */
  reasons: string[];
}

// ─── 2. Live Edge Movement ────────────────────────────────────────────────

/**
 *  up:      lean team's edge has grown since pregame
 *  down:    lean team's edge has eroded (still same side)
 *  flipped: the opposing team now holds the edge
 *  stable:  no meaningful movement — game tracking as projected
 */
export type EdgeDirection = "up" | "down" | "flipped" | "stable";

export interface LiveEdgeMovement {
  /** Abbreviated name of which team the model currently favors */
  currentLeanAbbr: string;
  currentLeanTeamId: number;
  direction: EdgeDirection;
  /**
   * Estimated live win probability for the lean team (0–100).
   * Derived from score, inning, and pregame edge — not a full win-expectancy model.
   */
  estimatedLiveProb: number;
  /** Shift from pregame win probability (positive = stronger, negative = weaker) */
  probShift: number;
  /** One-sentence explanation of what drove the movement */
  explanation: string;
}

// ─── 3. Live Bullpen State ────────────────────────────────────────────────

/**
 *  intact:    no meaningful relief usage — pregame assessment still holds
 *  stretched: 1–2 relievers have worked; some arms consumed but depth remains
 *  depleted:  3+ relievers or 3+ relief IP; late-game coverage may be short
 */
export type BullpenLiveStatus = "intact" | "stretched" | "depleted";

export interface LiveBullpenState {
  teamId: number;
  teamAbbr: string;
  relieversUsed: number;
  totalReliefIP: number;
  status: BullpenLiveStatus;
  /**
   * Proxy for whether later-inning, higher-leverage arms have already appeared.
   * True when last-listed relievers have pitched (tend to be closer/setup role).
   */
  dangerArmsUsed: boolean;
  /** Short note on what changed since pregame — e.g. "2 relievers (2.1 IP) since pregame" */
  changeFromPregame: string;
  summary: string;
}

// ─── 4. Active Pressure Pocket ────────────────────────────────────────────

/**
 *  active:   currently inside the pressure window
 *  upcoming: arriving within 1–2 innings
 *  passed:   window already elapsed
 *  avoided:  window passed without the predicted event materializing
 */
export type PocketTiming = "active" | "upcoming" | "passed" | "avoided";

export interface ActivePressurePocket {
  timing: PocketTiming;
  /** Human-readable inning reference, e.g. "7th–9th" */
  inningRef: string;
  description: string;
  explanation: string;
  confidence: "high" | "medium" | "low";
}

// ─── 5. Live Deterioration State ─────────────────────────────────────────

/**
 * Live, in-game deterioration assessment from actual pitch count and game stats.
 * More specific than the pregame DeteriorationWatch — derived from:
 * pitch count, strike %, WHIP proxy, ER rate.
 * Degrades to inning-based proxy when pitch data is unavailable.
 */
export interface LiveDeteriorationState {
  pitcherName: string;
  pitchCount: number;
  /** Strike % for this start (0–1); null if pitch count data unavailable */
  strikeRate: number | null;
  /** (H + BB) / IP for this start — proxy WHIP; null if IP = 0 */
  whipProxy: number | null;
  /** Derived ERA proxy: (ER / IP) * 9; null if IP = 0 */
  eraProxy: number | null;
  status: "stable" | "slipping" | "danger" | "pull_soon";
  triggers: string[];
  explanation: string;
}

// ─── 6. Leverage Alert ────────────────────────────────────────────────────

/**
 * High-signal-only alert — suppressed when the situation doesn't justify
 * elevating user attention.
 */
export type LeverageAlertType =
  | "close_game_late"
  | "thesis_risk"
  | "tying_run_up"
  | "go_ahead_run_up"
  | "bullpen_entered_key_spot";

export interface LeverageAlert {
  type: LeverageAlertType;
  /** Short headline for display, e.g. "Tying run on base, 8th inning" */
  headline: string;
  /** One sentence of context */
  explanation: string;
  urgency: "watch" | "critical";
}

// ─── 7. Next Inning Watchpoint ────────────────────────────────────────────

/** What triggered the watchpoint — drives priority when multiple apply. */
export type WatchpointTrigger =
  | "third_time_through"
  | "pressure_pocket_active"
  | "bullpen_takeover"
  | "close_game_top_order"
  | "general";

export interface NextInningWatchpoint {
  /** Single compact note for next-inning display */
  note: string;
  trigger: WatchpointTrigger;
}
