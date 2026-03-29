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
 *
 * Formula (see weights.ts for constants):
 *   rating = 50
 *     + seasonRunDiffPerGame  * WEIGHTS.seasonRunDiff
 *     + last10RunDiffPerGame  * WEIGHTS.recentRunDiff
 *     + offenseIndex          * WEIGHTS.offense
 *     + pitchingIndex         * WEIGHTS.pitching
 *     + homeFieldAdjustment   (= WEIGHTS.homeField or 0)
 *   clamped to [CLAMP.min, CLAMP.max]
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
   * Source: teamRecentForm.l10RunsScored / gamesSampled
   */
  offenseIndex: number;

  /**
   * League average minus L10 runs allowed per game, normalized.
   * Positive = above-average pitching (allows fewer runs).
   * Source: teamRecentForm.l10RunsAllowed / gamesSampled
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

// ─── Preview Game Context ─────────────────────────────────────────────────────

/**
 * All context needed to render a full upcoming-game preview card.
 * Assembles data from standings, recent form, and probable pitchers.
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
}

// ─── Raw standings row (internal, used by fetch.ts) ──────────────────────────

/** Minimal fields we need from the MLB standings API per team. */
export interface TeamSeasonRecord {
  teamId: number;
  gamesPlayed: number;
  runDifferential: number; // season total (positive = runs scored > runs allowed)
}
