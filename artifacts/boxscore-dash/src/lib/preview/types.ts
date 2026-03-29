/**
 * preview/types.ts
 *
 * Core type definitions for the upcoming game preview model.
 * All types are designed to be pluggable — fields marked nullable
 * represent data that may not yet be available (e.g., sportsbook odds,
 * advanced Statcast metrics). Fallbacks are always explicit.
 */

// ─── Probable Pitcher ─────────────────────────────────────────────────────────

/**
 * A probable starting pitcher for an upcoming game.
 * All stat fields are nullable — not all pitchers will have season stats
 * available (e.g., call-ups, opener days, not-yet-announced starters).
 */
export interface PreviewPitcher {
  id: number;
  fullName: string;
  era: number | null;             // Season ERA — null if unavailable
  wins: number | null;            // Season wins
  losses: number | null;          // Season losses
  inningsPitchedDecimal: number | null; // Season IP as decimal (6.2 → 6.667)
  k9: number | null;              // K/9 proxy: (season K / IP) * 9
  whip: number | null;            // (season BB + H) / IP
  note: string | null;            // Injury note / game-time decision / etc.
  /** Where this data came from — always be explicit about source quality. */
  dataSource: "api" | "missing";
}

/** Sentinel for games where no probable pitcher has been announced. */
export const NO_PROBABLE_PITCHER: PreviewPitcher = {
  id: 0,
  fullName: "TBD",
  era: null,
  wins: null,
  losses: null,
  inningsPitchedDecimal: null,
  k9: null,
  whip: null,
  note: null,
  dataSource: "missing",
};

// ─── True Team Strength ───────────────────────────────────────────────────────

/**
 * Tracks exactly where each data point came from and whether any fallback
 * logic was used. This is critical for understanding output reliability.
 */
export interface StrengthDataQuality {
  /** True when L10 form came from real game logs (vs. standings approximation). */
  usedRealRecentForm: boolean;
  /** True when season run differential came from the standings API. */
  usedSeasonStats: boolean;
  /**
   * Explicit list of any fallbacks used, in plain English.
   * Empty array = all primary data sources succeeded.
   */
  fallbacksUsed: string[];
}

/**
 * Per-team strength rating for an upcoming game.
 * Centered around 50 — above 50 is stronger than average, below is weaker.
 */
export interface TrueTeamStrength {
  teamId: number;
  teamName: string;
  abbr: string;

  /** 0–100 composite rating, centered around 50. */
  rating: number;

  /**
   * L10 runs scored per game minus league average, normalized.
   * Positive = above-average offense. Uses L10 window, NOT season.
   */
  offenseIndex: number;

  /**
   * League average minus L10 runs allowed per game, normalized.
   * Positive = above-average pitching (allows fewer runs).
   */
  pitchingIndex: number;

  /** Season run differential per game from MLB standings API. */
  seasonRunDiffPerGame: number;

  /** L10 run differential per game from real game logs. */
  last10RunDiffPerGame: number;

  /** +WEIGHTS.homeField when this team is home, 0 when away. */
  homeFieldAdjustment: number;

  /**
   * Human-readable explanation of the top drivers of the rating.
   * Sorted by absolute contribution, largest first. Max 3 notes.
   */
  driverNotes: string[];

  /** Provenance tracking — always check this when using the rating. */
  dataQuality: StrengthDataQuality;
}

// ─── Starter Preview Model ────────────────────────────────────────────────────

/**
 * Internal season stats fetched per pitcher via /people/{id} hydration.
 * All fields nullable — early season or call-up may have zero stats.
 *
 * FALLBACK NOTE: xFIP and FIP are NOT available from the free MLB Stats API.
 * ERA + WHIP + derived K-BB% are used as the best available proxies.
 */
export interface StarterSeasonStats {
  era: number | null;
  whip: number | null;
  wins: number | null;
  losses: number | null;
  gamesStarted: number | null;
  inningsPitchedDecimal: number | null; // IP as decimal (6.2 → 6.667)
  strikeouts: number | null;
  walks: number | null;
  hits: number | null;
  /**
   * K-BB% proxy: (K - BB) / (K + BB + H).
   * This approximates true K-BB% (which uses TBF) when TBF is unavailable.
   * Positive = more Ks than walks relative to balls in play. League avg ≈ 0.15.
   */
  kMinusBbPct: number | null;
  /**
   * Average innings per start, derived from IP / GS.
   * Measures durability / ability to go deep into games.
   */
  avgInningsPerStart: number | null;
}

/** Single game log entry from /people/{id}/stats?stats=gameLog */
export interface StarterGameLog {
  date: string;             // YYYY-MM-DD
  opponent: string;         // Team name
  inningsPitched: number;   // Decimal
  earnedRuns: number;
  strikeouts: number;
  walks: number;
  hits: number;
  gameEra: number;          // ER * 9 / IP for this start
}

/**
 * Scored preview output for a single starting pitcher.
 * starterScore is centered at 50 (league average) and ranges [10, 90].
 */
export interface StarterPreviewScore {
  pitcherId?: number;
  pitcherName: string;
  teamId: number;
  handedness?: string;      // Not available from the free API; plug-in point
  starterScore: number;     // 0–100, centered at 50
  confidence: "high" | "medium" | "low";
  keyStats: {
    era?: number;
    fip?: number;           // Not available from free API (null always)
    xfip?: number;          // Not available from free API (null always)
    kMinusBbPct?: number;
    avgInningsPerStart?: number;
    last3StartsSummary?: string; // e.g., "2 ER/6.0 IP, 1 ER/7.0 IP, 3 ER/5.1 IP"
  };
  explanation: string;      // Plain-English summary of key score drivers
}

/**
 * Comparison of two probable starters for an upcoming game.
 * edgeMagnitude is the raw score gap between the two StarterPreviewScores.
 */
export interface StarterAdvantage {
  homeStarter: StarterPreviewScore | null;
  awayStarter: StarterPreviewScore | null;
  edgeTeamId?: number;      // Team that has the edge (undefined if Even/Unknown)
  edgeMagnitude: number;    // Absolute score gap (0 if Even/Unknown)
  edgeLabel: "Clear Edge" | "Slight Edge" | "Even" | "Unknown";
  explanation: string;
}

// ─── Bullpen Preview Model ────────────────────────────────────────────────────

/**
 * A single recent game result used to compute bullpen freshness signals.
 * Fetched from the schedule API with linescore hydration.
 */
export interface TeamRecentGameResult {
  date: string;             // YYYY-MM-DD
  wasHome: boolean;
  runsScored: number;
  runsAllowed: number;
  marginOfVictory: number;  // abs(runsScored - runsAllowed); signed value in margin field
  extraInnings: boolean;    // true if game exceeded 9 innings
  innings: number;          // final inning count
  status: "Final" | "Other";
}

/**
 * Aggregate team pitching stats from the team stats endpoint.
 * Includes starters + relievers (not split separately from the free API).
 *
 * FALLBACK NOTE: The free MLB Stats API does not expose bullpen-only ERA
 * separately from starters. Team aggregate ERA is used as a quality proxy.
 * Per-reliever pitch counts require additional roster+game-log calls that
 * are not included in v1 (too expensive for a full 15-game slate).
 */
export interface BullpenSeasonStats {
  era: number | null;
  whip: number | null;
  gamesPlayed: number;      // used to detect early-season small samples
  saves: number | null;
  blownSaves: number | null;
}

/**
 * Scored bullpen preview for one team.
 * bullpenScore is centered at 50 and ranges [10, 90].
 * freshnessScore is a separate 0–100 signal focused only on workload recency.
 */
export interface BullpenPreviewScore {
  teamId: number;
  bullpenScore: number;     // 0–100, centered at 50
  freshnessScore: number;   // 0–100 display scale (50 = neutral, >50 = rested)
  confidence: "high" | "medium" | "low";
  explanation: string;
  usageNotes: string[];     // Specific freshness signals (e.g., "played 2 of last 3 days")
}

/**
 * Comparison of two teams' bullpens for an upcoming game.
 * edgeMagnitude is the raw bullpenScore gap.
 */
export interface BullpenDifferential {
  homeBullpen: BullpenPreviewScore;
  awayBullpen: BullpenPreviewScore;
  edgeTeamId?: number;
  edgeMagnitude: number;
  edgeLabel: "Fresh Edge" | "Skill Edge" | "Usage Concern" | "Even";
  explanation: string;
}

// ─── Game Projection ─────────────────────────────────────────────────────────

/**
 * Per-team adjusted strength — TrueTeamStrength rating augmented by
 * starting pitcher and bullpen edge contributions.
 *
 * Formula:
 *   adjustedStrength = teamStrength.rating
 *     + (starterScore - 50) * PROJECTION_WEIGHTS.starterImpact
 *     + (bullpenScore - 50) * PROJECTION_WEIGHTS.bullpenImpact
 *
 * NOTE: teamStrength.rating already includes homeFieldAdjustment (+2.5 for home, 0 away).
 * No additional home field term is needed here — it is already captured.
 * When a starter or bullpen score is unavailable, 50 (neutral) is used so the
 * component contributes 0 pts — an explicit neutral assumption, not an omission.
 */
export interface GameProjection {
  homeAdjustedStrength: number;
  awayAdjustedStrength: number;

  /**
   * Net rating = homeAdjustedStrength - awayAdjustedStrength.
   * Positive → home team projected to win. Negative → away team.
   * Typical meaningful range: ±5 to ±25. Values beyond ±30 are extreme and rare.
   */
  netRating: number;

  /**
   * Projected home team win probability from a logistic curve.
   * Range [0, 1]. Centered at 0.5 when netRating = 0.
   * Scale calibrated to MLB single-game reality (≤ 70% even for best vs worst).
   */
  homeWinProb: number;

  /** Complement of homeWinProb. Always homeWinProb + awayWinProb = 1.0. */
  awayWinProb: number;

  /**
   * Aggregate confidence across all model inputs.
   * Reflects: real recent form availability + starter confidence + bullpen confidence.
   * "high"   = all three components available with good data
   * "medium" = two of three
   * "low"    = only team strength, no starter or bullpen data
   */
  confidence: "high" | "medium" | "low";

  /**
   * Top 2–3 plain-English drivers of the netRating, sorted by absolute contribution.
   * Designed for display in debug output and future UI.
   * Example: "+4.5 pts from team strength gap (NYY much stronger season + L10)"
   */
  projectionDrivers: string[];
}

/**
 * Model fair odds derived from projected win probabilities.
 * These are what the model thinks a fair price is — NOT a betting recommendation.
 *
 * American odds format:
 *   Favorites (>50%): expressed as negative  e.g. "-150" (risk $150 to win $100)
 *   Underdogs (<50%): expressed as positive  e.g. "+130" (risk $100 to win $130)
 *
 * Calculation (standard American odds formula, no vig):
 *   p >= 0.5: round(-(p / (1-p)) * 100)   →  p=0.60 → "-150"
 *   p < 0.5:  round((1/p - 1) * 100)      →  p=0.40 → "+150"
 *
 * FUTURE MARKET INTEGRATION:
 *   When sportsbook odds are available, add `marketOddsHome` and `marketOddsAway`
 *   to this type, and compute modelEdge = impliedModelProb - impliedMarketProb.
 *   The current architecture is designed for this extension without refactoring.
 */
export interface ModelFairOdds {
  homeFairOddsAmerican: string;   // e.g. "-150" or "+130"
  awayFairOddsAmerican: string;
  /** Implied probabilities stored for easy market comparison when odds are added later. */
  homeImpliedProb: number;
  awayImpliedProb: number;
}

/**
 * Model-only edge indicator for an upcoming game.
 *
 * IMPORTANT: This is NOT a betting recommendation. It represents the model's
 * current lean based solely on internal model inputs (team strength, starters,
 * bullpen). It does NOT compare against market odds — that requires a future
 * sportsbook integration phase.
 *
 * leanTeamId: which team the model leans toward (undefined if Coin Flip)
 * leanLabel: categorical label for the strength of the lean
 * edgeScore: abs(winProb - 0.5) * 100 — ranges 0 to 50; larger = stronger lean
 * explanation: plain-English summary of the lean and its drivers
 */
export interface ModelEdgeIndicator {
  leanTeamId?: number;
  leanLabel: "Strong Lean" | "Moderate Lean" | "Slight Lean" | "Coin Flip" | "Unknown";
  confidence: "high" | "medium" | "low";
  edgeScore: number;          // 0–50; 0 = pure coin flip, 50 = certainty (unreachable)
  explanation: string;
}

/**
 * Full aggregated projection for one upcoming game.
 * This is a convenience bundle — all fields are also individually accessible
 * on PreviewGameContext. Use this type when you want everything in one place.
 */
export interface PreviewFullProjection {
  homeStrength: TrueTeamStrength;
  awayStrength: TrueTeamStrength;
  starterAdvantage: StarterAdvantage | null;
  bullpenDifferential: BullpenDifferential | null;
  projection: GameProjection;
  fairOdds: ModelFairOdds;
  edgeIndicator: ModelEdgeIndicator;
}

// ─── Preview Game Context ─────────────────────────────────────────────────────

/**
 * All context needed to render a full upcoming-game preview card.
 * Assembles data from standings, recent form, probable pitchers,
 * starter scoring, bullpen scoring, and game projection.
 */
export interface PreviewGameContext {
  gamePk: number;
  gameTime: string;           // Formatted ET display time, e.g. "7:10 PM ET"
  homeTeamId: number;
  awayTeamId: number;
  homeTeamName: string;
  awayTeamName: string;
  homeTeamAbbr: string;
  awayTeamAbbr: string;
  venueName: string | null;
  homeProbablePitcher: PreviewPitcher | null;
  awayProbablePitcher: PreviewPitcher | null;
  homeStrength: TrueTeamStrength;
  awayStrength: TrueTeamStrength;
  /** Starting pitcher advantage — null if both pitchers are TBD */
  starterAdvantage: StarterAdvantage | null;
  /** Bullpen differential — null if bullpen data fetch failed for both teams */
  bullpenDifferential: BullpenDifferential | null;
  /** Combined win probability projection — always present (uses neutral fallbacks) */
  projection: GameProjection;
  /** Model fair American odds derived from projection.homeWinProb */
  fairOdds: ModelFairOdds;
  /** Model-only edge indicator — does NOT use sportsbook odds */
  edgeIndicator: ModelEdgeIndicator;
  /**
   * 1-sentence game script prediction with archetype classification.
   * Null when data quality is too low to produce anything specific.
   */
  predictedGameScript: PredictedGameScript | null;
  /**
   * Strongest single matchup angle supported by model data.
   * Null when no pattern clears its minimum signal threshold.
   */
  keyMatchupSpotlight: KeyMatchupSpotlight | null;
}

// ─── Game Interpretation Layer ────────────────────────────────────────────────

/**
 * A single-sentence narrative prediction of how the game is most likely to unfold.
 *
 * Built entirely from model outputs — no external data sources.
 * Null is returned (suppressed) when data quality is too low to say anything
 * specific. "Prefer no output over weak output."
 *
 * archetypes:
 *   "Pitching Duel"       — both starters score ≥ 65; expect low runs
 *   "Balanced / Coin Flip"— close matchup, no dominant angle
 *   "Bullpen Decider"     — meaningful bullpen gap, starters roughly even
 *   "Strong Favorite"     — edgeScore ≥ 10, confidence medium+
 *   "Volatile Scoring Spot"— one or both starters project weak
 *   "Upset Watch"         — paper lean exists but model confidence is low
 */
export interface PredictedGameScript {
  script: string;
  archetype:
    | "Pitching Duel"
    | "Balanced / Coin Flip"
    | "Bullpen Decider"
    | "Strong Favorite"
    | "Volatile Scoring Spot"
    | "Upset Watch";
  confidence: "high" | "medium" | "low";
}

/**
 * The single strongest matchup angle for an upcoming game.
 *
 * Null is returned (suppressed) when no pattern clears its minimum threshold.
 * Suppression is intentional — a weak spotlight misleads more than it informs.
 *
 * Example titles:
 *   "Sale brings whiff upside — Red Sox lineup faces a strikeout test"
 *   "NYY's fresher bullpen holds the late-game edge"
 *   "BOS offense has an opening — opposing starter projects as exploitable"
 */
export interface KeyMatchupSpotlight {
  title: string;
  explanation: string;
  confidence: "high" | "medium" | "low";
}

// ─── Raw standings row (internal, used by fetch.ts) ──────────────────────────

/** Minimal fields we need from the MLB standings API per team. */
export interface TeamSeasonRecord {
  teamId: number;
  gamesPlayed: number;
  runDifferential: number; // season total (positive = runs scored > runs allowed)
}
