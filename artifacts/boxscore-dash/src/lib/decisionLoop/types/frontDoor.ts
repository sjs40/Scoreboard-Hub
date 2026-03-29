/**
 * Daily front door types.
 *
 * The front door is the nightly slate summary — a curated board of the most
 * interesting games across the full day's schedule, plus team-specific briefs
 * for favorited teams and a model scorecard to build accountability.
 *
 * buildDailyFrontDoor() takes the full array of PreviewGameContext objects and
 * returns one DailyFrontDoor for the day.
 */

// ─── Board items ──────────────────────────────────────────────────────────

/**
 * A single featured game on tonight's board.
 * Multiple categories can fire per night; each gets its own item.
 * The UI renders these as a horizontal scroll rail at the top of the Today tab.
 */
export interface TonightsBoardItem {
  gamePk: number;

  /**
   * The classification that earned this game its featured spot:
   *  - best_game:             highest overall model interest (edge + confidence + script)
   *  - best_pitching_duel:    both starters project as strong arms (archetype = "Pitching Duel")
   *  - strongest_lean:        highest edgeScore with medium+ confidence
   *  - most_fragile_favorite: edgeScore ≥ 8 but confidence is "low" — upset window open
   *  - biggest_bullpen_risk:  widest bullpen freshness gap between the two teams
   *  - most_volatile:         archetype = "Volatile Scoring Spot" or both starters project low
   */
  category:
    | "best_game"
    | "best_pitching_duel"
    | "strongest_lean"
    | "most_fragile_favorite"
    | "biggest_bullpen_risk"
    | "most_volatile";

  /**
   * Short headline for the UI chip/card, e.g. "Best Pitching Duel" or
   * "Upset Alert: PHI @ NYM".
   */
  title: string;

  /**
   * One-sentence explanation of why this game earned the category, referencing
   * specific model signals (starter scores, edge score, etc.)
   */
  explanation: string;
}

// ─── Favorite team brief ──────────────────────────────────────────────────

/**
 * A focused pre-game brief for a team the user has favorited.
 * Generated only when that team has a scheduled game today.
 */
export interface FavoriteTeamDailyBrief {
  teamId: number;

  /**
   * Opponent team abbreviation, e.g. "@ NYM" or "vs BOS".
   */
  opponent: string;

  /**
   * The core thesis for this team tonight — a single sentence explaining the
   * model's lean and the primary driver.
   */
  thesis: string;

  /**
   * The single biggest risk to a win for this team, e.g.
   * "Starter averaging 5.0 IP/gs — bullpen exposure begins early."
   */
  biggestRisk: string;

  /**
   * One-sentence bullpen status summary for this team specifically,
   * e.g. "BP: freshnessScore 72 — top arms rested."
   */
  bullpenStatus: string;

  /**
   * The key matchup spotlight for this team's game, if one exists,
   * e.g. "Ace mismatch — Cole (82) vs. opponent TBD."
   * Empty string when no spotlight fired.
   */
  keyMatchup: string;

  confidence: "high" | "medium" | "low";
}

// ─── Watchlist ────────────────────────────────────────────────────────────

/**
 * A single item in the model's "keep an eye on this" watchlist for the day.
 * Generated from edge cases: upset candidates, bullpen warning situations,
 * or specific pitcher situations worth monitoring.
 */
export interface WatchlistItem {
  /**
   * What the watchlist item is tracking:
   *  - team:         a specific team worth following tonight
   *  - game_type:    a situational matchup class (e.g. "volatile scoring game")
   *  - pitcher:      a specific starter in an uncertain situation
   *  - bullpen_spot: a bullpen that could blow up in the late innings
   */
  type: "team" | "game_type" | "pitcher" | "bullpen_spot";

  /**
   * Short display label, e.g. "KC Royals", "Cole vs PHI", "ATL bullpen".
   */
  label: string;

  /**
   * One-sentence reason for watching, e.g.
   * "KC's starter projects as vulnerable — watch for early bullpen exposure."
   */
  reason: string;
}

// ─── Model scorecard ──────────────────────────────────────────────────────

/**
 * Recent model performance summary.
 * Populated from historical game outcome data — requires a persistence layer
 * to store nightly results and compare against model leans.
 *
 * Until that layer is built, this is returned with recentCalls = [] and a
 * stub summary.
 */
export interface ModelScorecard {
  recentCalls: {
    gamePk: number;
    leanTeam: string;
    result: "nailed" | "mixed" | "missed";
  }[];

  /**
   * One-sentence human-readable summary of recent performance, e.g.
   * "4 of last 7 strong leans correct — accuracy in line with model expectation."
   * Returns a stub message until historical data is available.
   */
  summary: string;
}

// ─── Aggregated daily front door ──────────────────────────────────────────

export interface DailyFrontDoor {
  /** ISO date string e.g. "2025-04-12" */
  date: string;

  /**
   * Featured games for the day — up to one item per category.
   * Empty when fewer than 3 games are scheduled.
   */
  boardItems: TonightsBoardItem[];

  /**
   * One brief per favorited team that has a game today.
   * Empty when no favorited teams are playing.
   */
  favoriteTeamBriefs: FavoriteTeamDailyBrief[];

  /**
   * Situational items worth tracking tonight regardless of favorites.
   */
  watchlistItems: WatchlistItem[];

  modelScorecard: ModelScorecard;
}
