/**
 * preview/weights.ts
 *
 * All formula constants for the preview model in one place.
 * Change numbers here only — computation logic reads from this file exclusively.
 *
 * --- TUNING GUIDE ---
 * Each weight represents "points added to the 0–100 rating per unit of that factor."
 */

// ─── TrueTeamStrength weights ─────────────────────────────────────────────────

/**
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
  runsPerGame:     4.4,   // MLB average runs scored per team per game
  starterEra:      4.40,  // average starter ERA (shared with bullpen ERA baseline)
  starterWhip:     1.30,  // average starter WHIP
  kbbPct:          0.15,  // average K-BB% proxy across starters (~12-18% range)
  ipPerStart:      5.5,   // average IP per start (modern era; openers shift this lower)
  bullpenEra:      4.20,  // slightly below starter avg (bullpens typically outperform)
} as const;

/**
 * Hard clamp for the final TrueTeamStrength rating.
 * We don't let any team reach true 0 or 100 — extreme ratings are
 * usually noise from small sample sizes (early season, bad L10 luck).
 */
export const RATING_CLAMP = {
  min: 10,
  max: 90,
} as const;

// ─── Starter scoring weights ───────────────────────────────────────────────────

/**
 * Weights for the StarterPreviewScore model.
 *
 * The score is centered at 50 and built from four components:
 *   1. skill:        season ERA + WHIP + K-BB% composite
 *   2. recentForm:   last 3 starts ERA + IP average
 *   3. durability:   avg IP per start vs. league average
 *   4. matchup:      handedness vs. opposing lineup (placeholder — no data yet)
 *
 * FALLBACK NOTE: xFIP and FIP are NOT available from the free MLB Stats API.
 * ERA + WHIP are the best available proxy. K-BB% is derived from K, BB, and H
 * (using K+BB+H as a TBF approximation since TBF is not always returned).
 * When any component is unavailable, it contributes 0 (neutral) to the score.
 */
export const STARTER_WEIGHTS = {
  // Skill component cap/floor
  skillMax:             20,   // max pts from skill component
  skillMin:            -20,   // min pts from skill component

  // ERA contribution (points per ERA run vs. league avg)
  eraPointsPerRun:       5,   // +5 pts for each ERA run below league avg; -5 above
  eraMax:               10,   // capped (a 2.40 ace → +10 max)
  eraMin:              -10,

  // WHIP contribution
  whipPointsPerUnit:    25,   // points per WHIP unit below/above avg (0.10 → ±2.5 pts)
  whipMax:               7,
  whipMin:              -7,

  // K-BB% contribution
  kbbPointsPerUnit:    100,   // points per K-BB% unit (0.05 → ±5 pts)
  kbbMax:                8,
  kbbMin:               -8,

  // Recent form component (last 3 starts ERA)
  recentFormPointsPerRun: 3,  // +3 per ERA run better than avg in recent starts
  recentFormMax:         15,
  recentFormMin:        -15,

  // Durability component (avg IP per start)
  durabilityPointsPerIP:  4,  // +4 pts per IP above league avg/start
  durabilityMax:         10,
  durabilityMin:         -5,

  // IP-per-start bonus thresholds
  ipBonusLowThresh:      6.0, // >= 6 IP/start → small bonus
  ipBonusLow:            2,
  ipBonusHighThresh:     7.0, // >= 7 IP/start → larger bonus (workhorse)
  ipBonusHigh:           4,

  // Matchup component (placeholder — see comment above)
  matchupScore:          0,   // Currently always 0; update when handedness data is wired

  // Edge label thresholds (StarterAdvantage)
  clearEdgeGap:         10,   // score gap for "Clear Edge"
  slightEdgeGap:         5,   // score gap for "Slight Edge"
  unknownMaxScore:       30,  // if both starters score <= this, label "Unknown"
} as const;

// ─── Bullpen scoring weights ───────────────────────────────────────────────────

/**
 * Weights for the BullpenPreviewScore model.
 *
 * The score is centered at 50 and built from:
 *   1. seasonSkill:  aggregate team ERA (proxy for overall pitching quality)
 *   2. recentSkill:  L10 runs allowed/G from teamRecentForm (all pitchers)
 *   3. freshness:    back-to-back usage, close game count, extra-inning games
 *   4. topReliever:  placeholder — availability requires roster+position data (not yet wired)
 *
 * FALLBACK NOTE: The MLB Stats API does not expose bullpen-only ERA separately from
 * starters in a simple endpoint. Team aggregate ERA includes all pitchers and is
 * used as a proxy. Recent run-allowed data from teamRecentForm is similarly
 * holistic. Per-reliever usage (pitches thrown in the last 3 days) is approximated
 * from game schedule signals (back-to-back, close games, extra innings) rather than
 * actual pitch logs, since fetching individual reliever game logs for all teams on a
 * full 15-game slate would require 45+ additional API calls.
 */
export const BULLPEN_WEIGHTS = {
  // Season skill (team aggregate ERA vs. league avg)
  seasonSkillPointsPerRun:  6,   // pts per ERA run below/above league bullpen avg
  seasonSkillMax:           20,
  seasonSkillMin:          -20,
  earlySeasonGPThreshold:   15,  // < 15 GP → reduce season skill weight (small sample)
  earlySeasonScaleFactor:  0.4,  // multiply season component by this if early season

  // Recent skill (L10 runs allowed per game)
  recentSkillPointsPerRun:  6,   // pts per L10 R/G below/above league avg
  recentSkillMax:           15,
  recentSkillMin:          -15,

  // Freshness penalties/bonuses (these feed the freshnessScore)
  backToBackPenalty:       -5,   // pitched yesterday
  closeGamePenalty:        -3,   // per close game (margin <= 3) in last 3
  closeGameMaxPenalty:     -9,   // capped at 3 close games
  closeGameMarginThresh:    3,   // run margin threshold for "close game"
  extraInningsPenalty:     -5,   // any extra-inning game in last 3
  restDayBonus:             5,   // didn't play yesterday (bullpen fully rested)
  freshnessMax:            15,
  freshnessMin:           -15,

  // freshnessScore display scaling (maps raw ±15 to a 0-100 display scale)
  freshnessDisplayCenter:  50,
  freshnessDisplayScale:   3.0, // multiply raw freshness by this for 0-100 display

  // Edge label thresholds (BullpenDifferential)
  evenGap:                  3,   // total score gap below which label is "Even"
  freshnessEdgeMinFreshGap: 8,   // freshness component difference for "Fresh Edge" label
  usageConcernMaxScore:    45,   // either team below this with freshness penalty → "Usage Concern"
} as const;
