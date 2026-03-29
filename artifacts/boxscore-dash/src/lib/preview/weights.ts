/**
 * preview/weights.ts
 *
 * All formula constants for the TrueTeamStrength model in one place.
 * Change numbers here only — the computation logic in trueTeamStrength.ts
 * reads from this file exclusively, so tuning never requires touching formulas.
 *
 * --- TUNING GUIDE ---
 * Each weight represents "points added to the 0–100 rating per unit of that factor."
 *
 * seasonRunDiff: season run differential per game (typical range ±1.5 R/G)
 *   → weight=3.5 → a league-best team (+1.5 R/G) gains ≈ +5.25 pts from this factor
 *
 * recentRunDiff: L10 run diff per game (typical range ±3.0 R/G over 10 games)
 *   → weight=4.0 → a team on a dominant L10 (+3 RD/G) gains ≈ +12 pts from this factor
 *   → deliberately higher than season — recent form matters more for upcoming games
 *
 * offense / pitching: normalized L10 runs scored/allowed vs. league avg
 *   → index range is roughly ±1.5 (per-game deviation from avg)
 *   → weight=2.0 → top offense (+1.5 R/G) gains ≈ +3 pts
 *   → these add independent offense/pitching signal BEYOND what run diff already captures
 *
 * homeField: flat bonus for being the home team
 *   → MLB home teams historically win ≈ 53-54% of games
 *   → +2.5 pts on a 0–100 scale approximates that edge
 */
export const PREVIEW_WEIGHTS = {
  seasonRunDiff:   3.5,   // per run/game of season run differential
  recentRunDiff:   4.0,   // per run/game of L10 run differential (heavier recency)
  offense:         2.0,   // per run/game above/below league average (L10 offense)
  pitching:        2.0,   // per run/game above/below league average (L10 pitching)
  homeField:       2.5,   // flat bonus when team is designated home team
} as const;

/**
 * League average constants — update at the start of each season or if the
 * run-environment changes significantly (e.g., deadened ball rule changes).
 *
 * Source: MLB season averages; 2023–2025 range ≈ 4.3–4.5 R/G per team.
 */
export const LEAGUE_AVG = {
  runsPerGame: 4.4,       // MLB average runs scored per team per game
} as const;

/**
 * Hard clamp for the final rating.
 * We don't let any team reach true 0 or 100 — extreme ratings are
 * usually noise from small sample sizes (early season, bad L10 luck).
 */
export const RATING_CLAMP = {
  min: 10,
  max: 90,
} as const;
