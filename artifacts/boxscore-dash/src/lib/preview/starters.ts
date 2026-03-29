/**
 * preview/starters.ts
 *
 * Starting Pitcher Advantage model for upcoming game previews.
 *
 * PURPOSE:
 *   Estimate which probable starter gives his team an edge before
 *   bullpen and context effects are applied.
 *
 * DATA SOURCES:
 *   Primary:   MLB Stats API /people/{id} with stats hydration
 *              → ERA, WHIP, IP, GS, K, BB, H (season aggregate)
 *   Secondary: MLB Stats API /people/{id}/stats?stats=gameLog
 *              → Last 3 starts (IP, ER, K, BB per game)
 *   Fallback:  PreviewPitcher from the schedule (ERA/WHIP already attempted;
 *              if null there, the fetch here is the second attempt)
 *
 * MISSING METRICS:
 *   - xFIP/FIP: NOT available from the free MLB Stats API. ERA + WHIP + K-BB%
 *     proxy are used instead. Confidence is explicitly downgraded when only
 *     these proxies are available.
 *   - Handedness matchup vs. opposing lineup: requires batting split data by
 *     pitcher handedness, not available from a simple free endpoint. The
 *     matchup component is built as a placeholder (returns 0 pts) until
 *     that data is wired in.
 *   - Spin rates / Statcast stuff%: Statcast-only, not in MLB Stats API.
 *
 * CONFIDENCE RULES:
 *   "high"   → season ERA available AND >= 3 recent starts logged
 *   "medium" → season ERA available but < 3 recent starts (early season, new arm)
 *   "low"    → no season ERA (TBD pitcher, call-up, or early-season with zero stats)
 */

import { STARTER_WEIGHTS, LEAGUE_AVG } from "./weights";
import type {
  PreviewPitcher,
  StarterSeasonStats,
  StarterGameLog,
  StarterPreviewScore,
  StarterAdvantage,
} from "./types";

const BASE = "https://statsapi.mlb.com/api/v1";

// ─── Internal helpers ─────────────────────────────────────────────────────────

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Parse MLB IP string "6.2" → decimal 6.667 */
function parseIpDecimal(ip: string | undefined | null): number | null {
  if (!ip) return null;
  const [whole, thirds] = ip.split(".").map(Number);
  return (whole ?? 0) + ((thirds ?? 0) / 3);
}

// ─── Fetch: season stats ──────────────────────────────────────────────────────

/**
 * Fetch season pitching stats for a single pitcher.
 *
 * Uses /people/{id}?hydrate=stats(type=season,group=pitching,gameType=R)
 *
 * FALLBACK: Returns null if the pitcher has no data (early season, TBD,
 * or call-up with zero MLB starts). Callers must handle null gracefully.
 *
 * NOTE ON EARLY SEASON: During the first few weeks of the season, GS and IP
 * may be very low (1–2 starts). The caller downgrades confidence when GS < 3.
 */
export async function fetchStarterSeasonStats(
  pitcherId: number,
  season: number,
): Promise<StarterSeasonStats | null> {
  try {
    const res = await fetch(
      `${BASE}/people/${pitcherId}?hydrate=stats(type=season,group=pitching,gameType=R,season=${season})`
    );
    if (!res.ok) return null;

    const data = await res.json();
    const person = data.people?.[0];
    if (!person) return null;

    // The hydration puts stats in an array of stat groups
    const statsArray = person.stats as Array<{
      type: { displayName: string };
      group: { displayName: string };
      splits: Array<{ stat: Record<string, unknown> }>;
    }> | undefined;

    if (!Array.isArray(statsArray)) return null;

    const pitchingGroup = statsArray.find(
      (s) => s.group?.displayName === "pitching"
    );
    if (!pitchingGroup || !pitchingGroup.splits?.length) return null;

    const stat = pitchingGroup.splits[0].stat;

    const era    = stat.era    !== undefined ? parseFloat(String(stat.era))     : null;
    const whip   = stat.whip   !== undefined ? parseFloat(String(stat.whip))    : null;
    const wins   = stat.wins   !== undefined ? Number(stat.wins)                : null;
    const losses = stat.losses !== undefined ? Number(stat.losses)              : null;
    const gs     = stat.gamesStarted !== undefined ? Number(stat.gamesStarted)  : null;
    const ip     = parseIpDecimal(stat.inningsPitched as string | undefined);
    const k      = stat.strikeOuts !== undefined ? Number(stat.strikeOuts)      : null;
    const bb     = stat.baseOnBalls !== undefined ? Number(stat.baseOnBalls)    : null;
    const h      = stat.hits        !== undefined ? Number(stat.hits)           : null;

    // K-BB% proxy: (K - BB) / (K + BB + H)
    // This is a reasonable approximation of true K-BB% when TBF is unavailable.
    // Positive values → more strikeouts relative to total events (good).
    // Typical range: 0.08 (bad) to 0.25 (elite). League avg ≈ 0.15.
    let kMinusBbPct: number | null = null;
    if (k !== null && bb !== null && h !== null) {
      const denominator = k + bb + h;
      kMinusBbPct = denominator > 0 ? (k - bb) / denominator : null;
    }

    // Average IP per start — durability signal
    const avgInningsPerStart =
      ip !== null && gs !== null && gs > 0 ? ip / gs : null;

    return {
      era: era !== null && !isNaN(era) ? era : null,
      whip: whip !== null && !isNaN(whip) ? whip : null,
      wins,
      losses,
      gamesStarted: gs,
      inningsPitchedDecimal: ip,
      strikeouts: k,
      walks: bb,
      hits: h,
      kMinusBbPct,
      avgInningsPerStart,
    };
  } catch {
    return null;
  }
}

// ─── Fetch: recent starts game log ───────────────────────────────────────────

/**
 * Fetch the last N starts for a pitcher from the season game log.
 *
 * Uses /people/{id}/stats?stats=gameLog&group=pitching&gameType=R
 *
 * FALLBACK: Returns [] if no data available. Callers should treat an empty
 * array as "no recent form data" and keep confidence at "medium" not "high".
 *
 * NOTE: gameLog returns all appearances including relief. We filter to
 * entries where IP >= 1.0 as a proxy for starts (relievers typically pitch < 1 IP).
 * This is imperfect for openers but is the best available filter without a "GS" flag
 * in the game log endpoint.
 */
export async function fetchStarterRecentStarts(
  pitcherId: number,
  season: number,
  lastN = 3,
): Promise<StarterGameLog[]> {
  try {
    const res = await fetch(
      `${BASE}/people/${pitcherId}/stats?stats=gameLog&group=pitching&gameType=R&season=${season}`
    );
    if (!res.ok) return [];

    const data = await res.json();
    const splits = data.stats?.[0]?.splits ?? [];

    // Filter to likely starts (IP >= 1.0) and take the last N
    const starts: StarterGameLog[] = [];

    for (const s of splits) {
      const ip = parseIpDecimal(s.stat?.inningsPitched);
      if (ip === null || ip < 1.0) continue; // skip short relief outings

      const er = Number(s.stat?.earnedRuns ?? 0);
      const gameEra = ip > 0 ? (er * 9) / ip : 0;

      starts.push({
        date: s.date ?? "",
        opponent: s.team?.name ?? s.opponent?.name ?? "Unknown",
        inningsPitched: ip,
        earnedRuns: er,
        strikeouts: Number(s.stat?.strikeOuts ?? 0),
        walks: Number(s.stat?.baseOnBalls ?? 0),
        hits: Number(s.stat?.hits ?? 0),
        gameEra: parseFloat(gameEra.toFixed(2)),
      });
    }

    return starts.slice(-lastN);
  } catch {
    return [];
  }
}

// ─── Pure scorer ──────────────────────────────────────────────────────────────

/**
 * Score a starting pitcher from pre-fetched data.
 *
 * This is a pure function — no network calls. Takes what was fetched
 * and returns a StarterPreviewScore with full explanation.
 *
 * Score centered at 50 (league-average pitcher), clamped [10, 90].
 *
 * Component breakdown (all contributions toward the final score):
 *   1. skillScore      — season ERA + WHIP + K-BB% composite (±20 pts max)
 *   2. recentFormScore — last 3 starts ERA + IP average (±15 pts max)
 *   3. durabilityScore — avg IP per start vs. league avg (−5 to +10 pts)
 *   4. matchupScore    — handedness vs. lineup (placeholder, always 0 for now)
 */
export function scoreStarter(
  pitcher: PreviewPitcher,
  teamId: number,
  seasonStats: StarterSeasonStats | null,
  recentStarts: StarterGameLog[],
): StarterPreviewScore {
  const W = STARTER_WEIGHTS;
  const LA = LEAGUE_AVG;

  const explanationParts: string[] = [];
  let totalScore = 50; // centered at league average

  // ── Skill component ──────────────────────────────────────────────────────
  //
  // ERA: primary quality signal. Each run below league avg = +eraPointsPerRun.
  // WHIP: secondary quality signal.
  // K-BB%: skill proxy (process > outcome; survives luck noise better than ERA alone).
  //
  // PROXY NOTE: xFIP and FIP not available from free API. ERA is an outcome stat
  // (influenced by BABIP luck and defense) — we partially mitigate this by
  // combining with WHIP and K-BB% which are more process-oriented.

  let skillScore = 0;
  let hasSkillData = false;

  if (seasonStats?.era !== null && seasonStats?.era !== undefined) {
    const eraContrib = clamp(
      (LA.starterEra - seasonStats.era) * W.eraPointsPerRun,
      W.eraMin,
      W.eraMax,
    );
    skillScore += eraContrib;
    hasSkillData = true;
    explanationParts.push(
      `ERA ${seasonStats.era.toFixed(2)} (${eraContrib >= 0 ? "+" : ""}${eraContrib.toFixed(1)} pts)`
    );
  }

  if (seasonStats?.whip !== null && seasonStats?.whip !== undefined) {
    const whipContrib = clamp(
      (LA.starterWhip - seasonStats.whip) * W.whipPointsPerUnit,
      W.whipMin,
      W.whipMax,
    );
    skillScore += whipContrib;
    hasSkillData = true;
    explanationParts.push(
      `WHIP ${seasonStats.whip.toFixed(2)} (${whipContrib >= 0 ? "+" : ""}${whipContrib.toFixed(1)} pts)`
    );
  }

  if (seasonStats?.kMinusBbPct !== null && seasonStats?.kMinusBbPct !== undefined) {
    const kbbContrib = clamp(
      (seasonStats.kMinusBbPct - LA.kbbPct) * W.kbbPointsPerUnit,
      W.kbbMin,
      W.kbbMax,
    );
    skillScore += kbbContrib;
    hasSkillData = true;
    const kbbPct = (seasonStats.kMinusBbPct * 100).toFixed(1);
    explanationParts.push(
      `K-BB% ${kbbPct}% (${kbbContrib >= 0 ? "+" : ""}${kbbContrib.toFixed(1)} pts)`
    );
  }

  skillScore = clamp(skillScore, W.skillMin, W.skillMax);
  totalScore += skillScore;

  // ── Recent form component ────────────────────────────────────────────────
  //
  // Weighted toward most recent starts — a pitcher who was dominant last week
  // gets more credit than last month's results already captured in season ERA.
  //
  // PROXY NOTE: We derive "recent ERA" from the last 3 game logs. This is
  // direct data (not derived), but is a small sample and should be treated
  // as recency signal only, not ground truth.

  let recentFormScore = 0;
  let last3Summary: string | undefined;

  if (recentStarts.length >= 1) {
    const totalER = recentStarts.reduce((sum, s) => sum + s.earnedRuns, 0);
    const totalIP = recentStarts.reduce((sum, s) => sum + s.inningsPitched, 0);
    const recentEra = totalIP > 0 ? (totalER * 9) / totalIP : LA.starterEra;
    const avgIP = totalIP / recentStarts.length;

    recentFormScore = clamp(
      (LA.starterEra - recentEra) * W.recentFormPointsPerRun,
      W.recentFormMin,
      W.recentFormMax,
    );

    // Durability bonus stacked on top of recent ERA
    if (avgIP >= W.ipBonusHighThresh) recentFormScore += W.ipBonusHigh;
    else if (avgIP >= W.ipBonusLowThresh) recentFormScore += W.ipBonusLow;

    recentFormScore = clamp(recentFormScore, W.recentFormMin, W.recentFormMax);
    totalScore += recentFormScore;

    last3Summary = recentStarts
      .map((s) => `${s.earnedRuns} ER/${s.inningsPitched.toFixed(1)} IP`)
      .join(", ");

    const recentEraFmt = recentEra.toFixed(2);
    explanationParts.push(
      `L${recentStarts.length} ERA ${recentEraFmt} (${recentFormScore >= 0 ? "+" : ""}${recentFormScore.toFixed(1)} pts)`
    );
  }

  // ── Durability component ─────────────────────────────────────────────────
  //
  // A pitcher who averages 6+ innings per start protects the bullpen and is
  // more valuable than stats alone suggest. Conversely, a 4.5 IP/start average
  // forces the pen into action early — negative signal for the team preview.

  let durabilityScore = 0;

  const avgIP = seasonStats?.avgInningsPerStart;
  if (avgIP !== null && avgIP !== undefined) {
    durabilityScore = clamp(
      (avgIP - LA.ipPerStart) * W.durabilityPointsPerIP,
      W.durabilityMin,
      W.durabilityMax,
    );
    totalScore += durabilityScore;

    if (Math.abs(durabilityScore) >= 1) {
      const avgIpFmt = avgIP.toFixed(1);
      explanationParts.push(
        `${avgIpFmt} IP/start avg (${durabilityScore >= 0 ? "+" : ""}${durabilityScore.toFixed(1)} pts)`
      );
    }
  }

  // ── Matchup component ────────────────────────────────────────────────────
  //
  // PLACEHOLDER: Handedness context vs. opposing lineup would require
  // batting split data (L/R vs. starter handedness) which is not available
  // from the free MLB Stats API without multiple additional calls.
  //
  // When wired: lookup how the opposing offense performs vs. LHP/RHP,
  // compute a matchup advantage/disadvantage of ±5 pts max.
  //
  // For now: always contributes 0 pts (neutral assumption).
  totalScore += W.matchupScore; // Always 0 until wired

  // ── Final score and confidence ───────────────────────────────────────────
  const starterScore = clamp(Math.round(totalScore), 10, 90);

  let confidence: "high" | "medium" | "low";
  const gs = seasonStats?.gamesStarted ?? 0;

  if (!hasSkillData) {
    confidence = "low"; // No season stats at all — TBD, call-up, or early season
  } else if (recentStarts.length >= 3 && gs >= 3) {
    confidence = "high"; // Full season + recent form data
  } else {
    confidence = "medium"; // Season stats available but limited recent data
  }

  // Build explanation string
  let explanation: string;
  if (confidence === "low") {
    explanation = `No season stats available for ${pitcher.fullName} — confidence is low. Score uses neutral baseline.`;
  } else {
    const trend =
      starterScore >= 60 ? "above-average edge" :
      starterScore >= 50 ? "slight above-average edge" :
      starterScore >= 40 ? "slight below-average disadvantage" :
      "below-average disadvantage";

    explanation = `${pitcher.fullName} projects a ${trend} (score ${starterScore}). ${explanationParts.join("; ")}.`;
  }

  // keyStats — only include fields that are non-null
  const keyStats: StarterPreviewScore["keyStats"] = {};
  if (seasonStats?.era !== null && seasonStats?.era !== undefined) keyStats.era = seasonStats.era;
  if (seasonStats?.kMinusBbPct !== null && seasonStats?.kMinusBbPct !== undefined) {
    keyStats.kMinusBbPct = parseFloat((seasonStats.kMinusBbPct).toFixed(3));
  }
  if (seasonStats?.avgInningsPerStart !== null && seasonStats?.avgInningsPerStart !== undefined) {
    keyStats.avgInningsPerStart = parseFloat(seasonStats.avgInningsPerStart.toFixed(1));
  }
  if (last3Summary) keyStats.last3StartsSummary = last3Summary;
  // fip and xfip intentionally not set — they are unavailable from the free API

  return {
    pitcherId: pitcher.id > 0 ? pitcher.id : undefined,
    pitcherName: pitcher.fullName,
    teamId,
    starterScore,
    confidence,
    keyStats,
    explanation,
  };
}

// ─── Async entry point ────────────────────────────────────────────────────────

/**
 * Fetch stats and score a single starter.
 * Returns null when the pitcher is TBD (id === 0 or fullName === "TBD").
 * Never throws — wraps errors in a low-confidence fallback score.
 */
export async function fetchAndScoreStarter(
  pitcher: PreviewPitcher | null,
  teamId: number,
): Promise<StarterPreviewScore | null> {
  if (!pitcher || pitcher.id === 0 || pitcher.fullName === "TBD") return null;

  const season = new Date().getFullYear();

  // Fire both fetches in parallel
  const [seasonStats, recentStarts] = await Promise.all([
    fetchStarterSeasonStats(pitcher.id, season),
    fetchStarterRecentStarts(pitcher.id, season),
  ]);

  return scoreStarter(pitcher, teamId, seasonStats, recentStarts);
}

// ─── Advantage computation ────────────────────────────────────────────────────

/**
 * Compare two scored starters and determine which team has the pitching edge.
 *
 * Edge label thresholds (configurable in weights.ts STARTER_WEIGHTS):
 *   "Clear Edge"  — score gap >= clearEdgeGap (10 pts)
 *   "Slight Edge" — score gap >= slightEdgeGap (5 pts)
 *   "Even"        — gap < slightEdgeGap
 *   "Unknown"     — both scores <= unknownMaxScore (insufficient data)
 */
export function computeStarterAdvantage(
  homeStarter: StarterPreviewScore | null,
  awayStarter: StarterPreviewScore | null,
  homeTeamId: number,
  awayTeamId: number,
): StarterAdvantage {
  const W = STARTER_WEIGHTS;

  // Both TBD → Unknown
  if (!homeStarter && !awayStarter) {
    return {
      homeStarter: null,
      awayStarter: null,
      edgeMagnitude: 0,
      edgeLabel: "Unknown",
      explanation: "Neither team has announced a starting pitcher.",
    };
  }

  // One TBD → the other has an unknown edge
  if (!homeStarter || !awayStarter) {
    const known = homeStarter ?? awayStarter!;
    const knownSide = homeStarter ? "home" : "away";
    return {
      homeStarter,
      awayStarter,
      edgeMagnitude: 0,
      edgeLabel: "Unknown",
      explanation: `Only the ${knownSide} starter (${known.pitcherName}) has been announced — cannot compare.`,
    };
  }

  const gap = homeStarter.starterScore - awayStarter.starterScore;
  const absGap = Math.abs(gap);
  const edgeTeamId = gap > 0 ? homeTeamId : awayTeamId;

  // If both are low-confidence, we can't trust the gap
  const bothLowConfidence =
    homeStarter.confidence === "low" && awayStarter.confidence === "low";

  if (
    bothLowConfidence ||
    (homeStarter.starterScore <= W.unknownMaxScore && awayStarter.starterScore <= W.unknownMaxScore)
  ) {
    return {
      homeStarter,
      awayStarter,
      edgeMagnitude: absGap,
      edgeLabel: "Unknown",
      explanation: "Insufficient pitcher data to determine a meaningful starting pitching edge.",
    };
  }

  let edgeLabel: StarterAdvantage["edgeLabel"];
  let explanation: string;

  if (absGap >= W.clearEdgeGap) {
    edgeLabel = "Clear Edge";
    const edgePitcher = gap > 0 ? homeStarter : awayStarter;
    const disadvantagedPitcher = gap > 0 ? awayStarter : homeStarter;
    explanation = `${edgePitcher.pitcherName} holds a clear starting pitching edge (gap: ${absGap.toFixed(0)} pts) over ${disadvantagedPitcher.pitcherName}.`;
  } else if (absGap >= W.slightEdgeGap) {
    edgeLabel = "Slight Edge";
    const edgePitcher = gap > 0 ? homeStarter : awayStarter;
    explanation = `${edgePitcher.pitcherName} holds a slight starting pitching edge (gap: ${absGap.toFixed(0)} pts).`;
  } else {
    edgeLabel = "Even";
    explanation = `${homeStarter.pitcherName} vs ${awayStarter.pitcherName} — starting pitching is essentially even (gap: ${absGap.toFixed(0)} pts).`;
  }

  return {
    homeStarter,
    awayStarter,
    edgeTeamId,
    edgeMagnitude: absGap,
    edgeLabel,
    explanation,
  };
}
