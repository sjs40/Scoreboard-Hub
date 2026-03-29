/**
 * preview/gameScript.ts
 *
 * Human-readable interpretation layer for upcoming games.
 * All outputs are derived strictly from existing preview model data —
 * no external calls, no guessing.
 *
 * Two exports:
 *   buildPredictedGameScript()  — 1-sentence game narrative + archetype
 *   buildKeyMatchupSpotlight()  — strongest single matchup angle (or null)
 *
 * QUALITY RULES enforced throughout:
 *   - Suppress (return null) when signal is weak rather than produce generic filler
 *   - Use team abbreviations in sentences — makes output specific, not vague
 *   - "Pitching Duel" only when BOTH starters score >= 65
 *   - "Strong Favorite" only when confidence is medium+ (not "low")
 *   - "Upset Watch" is the "paper lean + low confidence" safety valve
 *   - Spotlight only fires when the gap clears a minimum threshold
 */

import type {
  TrueTeamStrength,
  StarterAdvantage,
  StarterPreviewScore,
  BullpenDifferential,
  GameProjection,
  ModelEdgeIndicator,
  PreviewPitcher,
  PredictedGameScript,
  KeyMatchupSpotlight,
} from "./types";

// ─── Thresholds ───────────────────────────────────────────────────────────────

const SCRIPT = {
  strongFavoriteEdgeScore:    10,    // edgeScore >= 10 → consider "Strong Favorite"
  upsetWatchEdgeScore:        8,     // edgeScore >= 8 with low confidence → "Upset Watch"
  pitchingDuelMinScore:       65,    // both starters must score this or higher
  volatileStarterMaxScore:    40,    // either starter at or below this → volatile
  bullpenDeciderMinGap:       15,    // bullpenScore gap >= this → "Bullpen Decider"
  goodStarterIpThreshold:     5.5,   // avg IP/start at or above → "can go deep"
  deepStarterScore:           65,    // starter score for "sharp and deep" description
} as const;

const SPOTLIGHT = {
  aceMismatchMinGap:          15,    // edgeMagnitude >= this for ace spotlight
  aceMismatchMinScore:        65,    // ace's starterScore must also clear this
  aceDeepStarterIp:           5.5,   // avgIP >= this → "works deep" sub-pattern
  highKBBPct:                 0.18,  // kMinusBbPct >= this → "whiff upside" spotlight
  highK9:                     9.5,   // k9 >= this → also triggers whiff spotlight
  freshnessEdgeMinGap:        20,    // freshnessScore gap >= this → freshness spotlight
  freshnessEdgeAltGap:        15,    // gap >= this if edgeLabel === "Fresh Edge" (secondary)
  vulnerableStarterMaxScore:  40,    // starter score at or below → "opening for offense"
  vulnerableEraMin:           5.0,   // ERA >= this → also triggers vulnerable spotlight
  shortStarterIpMax:          5.0,   // avgIP <= this → depth concern
} as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Extract the last name from a full pitcher name. Returns the full name if parsing fails. */
function lastName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : fullName;
}

/**
 * Get the starter score for a given team from StarterAdvantage.
 * Returns 0 (not 50) when unavailable — callers must distinguish "absent data"
 * from "league-average performer". 0 means the starter data wasn't fetched or scored.
 */
function getStarterScore(adv: StarterAdvantage | null, teamId: number): number {
  if (!adv) return 0;
  if (adv.homeStarter?.teamId === teamId) return adv.homeStarter.starterScore;
  if (adv.awayStarter?.teamId === teamId) return adv.awayStarter.starterScore;
  return 0;
}

function getStarterFor(adv: StarterAdvantage | null, teamId: number) {
  if (!adv) return null;
  if (adv.homeStarter?.teamId === teamId) return adv.homeStarter;
  if (adv.awayStarter?.teamId === teamId) return adv.awayStarter;
  return null;
}

// ─── Predicted Game Script ────────────────────────────────────────────────────

/**
 * Generate a 1-sentence predicted game script with archetype classification.
 *
 * Returns null (suppressed) when:
 *   - All component confidence is "low" AND archetype would be "Balanced / Coin Flip"
 *   - No starter or bullpen data is available to say anything specific
 *
 * Script style guide:
 *   - Baseball-specific verbs: "miss bats", "work deep", "set pace", "hold late"
 *   - Team abbreviations make it specific (not "the favorite" — use "NYY")
 *   - One sentence, present tense, no filler phrases
 */
export function buildPredictedGameScript(
  homeStrength: TrueTeamStrength,
  awayStrength: TrueTeamStrength,
  starterAdv: StarterAdvantage | null,
  bullpenDiff: BullpenDifferential | null,
  projection: GameProjection,
  edgeIndicator: ModelEdgeIndicator,
  homeTeamId: number,
  awayTeamId: number,
): PredictedGameScript | null {
  const conf = projection.confidence;
  const homeAbbr = homeStrength.abbr;
  const awayAbbr = awayStrength.abbr;
  const isHomeFavorite = (edgeIndicator.leanTeamId ?? homeTeamId) === homeTeamId;
  const favAbbr   = isHomeFavorite ? homeAbbr : awayAbbr;
  const undogAbbr = isHomeFavorite ? awayAbbr : homeAbbr;

  const homeStarterScore = getStarterScore(starterAdv, homeTeamId);
  const awayStarterScore = getStarterScore(starterAdv, awayTeamId);

  // Freshness signals
  const homeFreshness = bullpenDiff?.homeBullpen.freshnessScore ?? 50;
  const awayFreshness = bullpenDiff?.awayBullpen.freshnessScore ?? 50;
  const freshnessGap  = homeFreshness - awayFreshness;
  const fresherAbbr   = freshnessGap >= 0 ? homeAbbr : awayAbbr;

  // ── 1. Upset Watch ──────────────────────────────────────────────────────────
  //    Paper lean exists but confidence is too low to trust it.
  //    More honest than pretending the model has conviction.
  if (edgeIndicator.edgeScore >= SCRIPT.upsetWatchEdgeScore && conf === "low") {
    return {
      archetype: "Upset Watch",
      script: `Paper lean toward ${favAbbr}, but limited data makes this genuinely hard to project — real upset potential here.`,
      confidence: "low",
    };
  }

  // ── 2. Strong Favorite ──────────────────────────────────────────────────────
  if (edgeIndicator.edgeScore >= SCRIPT.strongFavoriteEdgeScore && conf !== "low") {
    const favStarterScore   = isHomeFavorite ? homeStarterScore : awayStarterScore;
    const favStarter        = getStarterFor(starterAdv, isHomeFavorite ? homeTeamId : awayTeamId);
    const favAvgIp          = favStarter?.keyStats?.avgInningsPerStart ?? null;
    const favBullpenScore   = isHomeFavorite
      ? (bullpenDiff?.homeBullpen.bullpenScore ?? 50)
      : (bullpenDiff?.awayBullpen.bullpenScore ?? 50);

    if (favStarterScore >= SCRIPT.deepStarterScore && favAvgIp != null && favAvgIp >= SCRIPT.goodStarterIpThreshold) {
      return {
        archetype: "Strong Favorite",
        script: `${favAbbr} projects to control — starter is capable of working deep, and the team quality edge holds into the late innings.`,
        confidence: conf,
      };
    }
    if (favStarterScore >= 55) {
      return {
        archetype: "Strong Favorite",
        script: `${favAbbr} projects as the stronger side — look for them to push pace early and hold a lead into the seventh.`,
        confidence: conf,
      };
    }
    // Team quality carries without a starter edge
    if (favBullpenScore >= 55) {
      return {
        archetype: "Strong Favorite",
        script: `${favAbbr} has the team quality and bullpen edge — ${undogAbbr} needs a quick start to stay competitive past the fifth.`,
        confidence: conf,
      };
    }
    return {
      archetype: "Strong Favorite",
      script: `${favAbbr} holds a meaningful overall edge — expect them to set the pace even if the starter goes only five.`,
      confidence: conf,
    };
  }

  // ── 3. Pitching Duel ────────────────────────────────────────────────────────
  //    Both starters must score >= 65 — this archetype is only earned, never assumed.
  const bothStartersStrong =
    homeStarterScore >= SCRIPT.pitchingDuelMinScore &&
    awayStarterScore >= SCRIPT.pitchingDuelMinScore;

  if (bothStartersStrong) {
    if (Math.abs(freshnessGap) >= 20 && bullpenDiff) {
      return {
        archetype: "Pitching Duel",
        script: `Low-scoring early — both starters are sharp, with ${fresherAbbr}'s rested bullpen holding the late-innings edge.`,
        confidence: conf,
      };
    }
    if (bullpenDiff?.edgeMagnitude && bullpenDiff.edgeMagnitude >= SCRIPT.bullpenDeciderMinGap) {
      const bullpenFavAbbr = (bullpenDiff.edgeTeamId === homeTeamId) ? homeAbbr : awayAbbr;
      return {
        archetype: "Pitching Duel",
        script: `Low-scoring early — both starters capable of working deep, with ${bullpenFavAbbr}'s bullpen holding a meaningful late edge.`,
        confidence: conf,
      };
    }
    return {
      archetype: "Pitching Duel",
      script: `Low-scoring early — both starters project as capable arms, expect a close game deep into regulation with bullpen management key.`,
      confidence: conf,
    };
  }

  // ── 4. Volatile Scoring Spot ─────────────────────────────────────────────────
  //    Either starter is weak enough that run-scoring is the story.
  //    Only fires when we actually have a starter score — not just missing data.
  const homeStarterWeak = homeStarterScore > 0 && homeStarterScore <= SCRIPT.volatileStarterMaxScore;
  const awayStarterWeak = awayStarterScore > 0 && awayStarterScore <= SCRIPT.volatileStarterMaxScore;

  if (homeStarterWeak && awayStarterWeak) {
    return {
      archetype: "Volatile Scoring Spot",
      script: `Both starters project for command issues — high-run-potential game if neither finds the zone early.`,
      confidence: conf,
    };
  }
  if (homeStarterWeak) {
    return {
      archetype: "Volatile Scoring Spot",
      script: `Volatile scoring setup — ${awayAbbr} has an early opening if ${homeAbbr}'s starter doesn't miss bats from the first pitch.`,
      confidence: conf,
    };
  }
  if (awayStarterWeak) {
    return {
      archetype: "Volatile Scoring Spot",
      script: `Volatile scoring setup — ${homeAbbr} offense has an early opening if ${awayAbbr}'s starter doesn't find the zone.`,
      confidence: conf,
    };
  }

  // ── 5. Bullpen Decider ───────────────────────────────────────────────────────
  //    Meaningful bullpen gap with starters roughly even.
  if (bullpenDiff && bullpenDiff.edgeMagnitude >= SCRIPT.bullpenDeciderMinGap) {
    const bullpenFavAbbr = (bullpenDiff.edgeTeamId === homeTeamId) ? homeAbbr : awayAbbr;
    if (bullpenDiff.edgeLabel === "Fresh Edge") {
      return {
        archetype: "Bullpen Decider",
        script: `Looks close through six — ${bullpenFavAbbr}'s fresher bullpen becomes the key edge once the starters exit.`,
        confidence: conf,
      };
    }
    return {
      archetype: "Bullpen Decider",
      script: `Likely close through six, with ${bullpenFavAbbr}'s bullpen advantage projecting to hold the late-inning edge.`,
      confidence: conf,
    };
  }

  // ── 6. Balanced / Coin Flip ─────────────────────────────────────────────────
  //    Suppress entirely when all inputs are low-confidence — nothing specific to say.
  if (conf === "low") return null;

  // With at least some data, a balanced script is meaningful
  if (Math.abs(freshnessGap) >= 15 && bullpenDiff) {
    return {
      archetype: "Balanced / Coin Flip",
      script: `Tight matchup — looks close through six, with ${fresherAbbr}'s fresher bullpen a potential late edge in a one-run game.`,
      confidence: conf,
    };
  }

  return {
    archetype: "Balanced / Coin Flip",
    script: `Tight matchup — model finds no clean lean; expect late-game pressure and bullpen decisions to be the story.`,
    confidence: conf,
  };
}

// ─── Key Matchup Spotlight ────────────────────────────────────────────────────

/**
 * Find the single strongest matchup angle for this game.
 *
 * Returns null (suppressed) when no pattern clears its minimum threshold.
 * This is intentional — weak spotlights are worse than no spotlight.
 *
 * Priority order:
 *   1. Ace mismatch (large starter gap + the leading starter is strong)
 *   2. Whiff upside (high K-BB% or K/9 for a starter)
 *   3. Freshness edge (bullpen freshnessScore gap meaningful)
 *   4. Vulnerable starter (score ≤ 40 or ERA ≥ 5.00)
 *   5. Short-starter depth concern (avgIP ≤ 5.0 → reliever dependency)
 */
export function buildKeyMatchupSpotlight(
  homeStrength: TrueTeamStrength,
  awayStrength: TrueTeamStrength,
  starterAdv: StarterAdvantage | null,
  bullpenDiff: BullpenDifferential | null,
  homeProbablePitcher: PreviewPitcher | null,
  awayProbablePitcher: PreviewPitcher | null,
  homeTeamId: number,
  awayTeamId: number,
): KeyMatchupSpotlight | null {
  const homeAbbr = homeStrength.abbr;
  const awayAbbr = awayStrength.abbr;

  // ── 1. Ace Mismatch ──────────────────────────────────────────────────────────
  if (starterAdv && starterAdv.edgeMagnitude >= SPOTLIGHT.aceMismatchMinGap) {
    const isHomeEdge   = starterAdv.edgeTeamId === homeTeamId;
    const edgeStarter  = isHomeEdge ? starterAdv.homeStarter : starterAdv.awayStarter;
    const oppAbbr      = isHomeEdge ? awayAbbr : homeAbbr;
    const edgeTeamAbbr = isHomeEdge ? homeAbbr : awayAbbr;

    if (edgeStarter && edgeStarter.starterScore >= SPOTLIGHT.aceMismatchMinScore) {
      const name  = lastName(edgeStarter.pitcherName);
      const kBB   = edgeStarter.keyStats?.kMinusBbPct;
      const avgIp = edgeStarter.keyStats?.avgInningsPerStart;

      // Sub-pattern: ace with whiff upside
      if (kBB != null && kBB >= SPOTLIGHT.highKBBPct) {
        return {
          title: `${name} brings elite strikeout upside — ${oppAbbr}'s lineup faces a tough test`,
          explanation: `${edgeStarter.pitcherName} projects as the dominant arm with a strong K-BB% advantage (${(kBB * 100).toFixed(0)}%). The opposing lineup will need to do damage early before he settles in.`,
          confidence: edgeStarter.confidence,
        };
      }

      // Sub-pattern: ace who works deep
      if (avgIp != null && avgIp >= SPOTLIGHT.aceDeepStarterIp) {
        return {
          title: `${edgeTeamAbbr} starter advantage is real — ${name} projects to work deep`,
          explanation: `${edgeStarter.pitcherName} holds a meaningful edge over the opposing starter and has the durability to keep ${oppAbbr} in check deep into the game.`,
          confidence: edgeStarter.confidence,
        };
      }

      // Default ace mismatch
      return {
        title: `${edgeTeamAbbr} starter holds a clear edge — ${oppAbbr} needs early offense`,
        explanation: `${edgeStarter.pitcherName} scores significantly stronger than the opposing pitcher. If ${oppAbbr} can't do damage before the fifth inning, this game could slip away.`,
        confidence: edgeStarter.confidence,
      };
    }
  }

  // ── 2. Whiff Upside (K-BB% or K/9 without a full mismatch) ─────────────────
  const homeKBB  = starterAdv?.homeStarter?.keyStats?.kMinusBbPct ?? null;
  const awayKBB  = starterAdv?.awayStarter?.keyStats?.kMinusBbPct ?? null;
  const homeK9   = homeProbablePitcher?.k9 ?? null;
  const awayK9   = awayProbablePitcher?.k9 ?? null;

  // Find the one with highest whiff signal
  const candidates: Array<{
    name: string; teamAbbr: string; oppAbbr: string;
    kBB: number | null; k9: number | null;
    confidence: "high" | "medium" | "low";
  }> = [
    {
      name:       starterAdv?.homeStarter ? lastName(starterAdv.homeStarter.pitcherName) : (homeProbablePitcher?.fullName ? lastName(homeProbablePitcher.fullName) : ""),
      teamAbbr:   homeAbbr,
      oppAbbr:    awayAbbr,
      kBB:        homeKBB,
      k9:         homeK9,
      confidence: starterAdv?.homeStarter?.confidence ?? "low",
    },
    {
      name:       starterAdv?.awayStarter ? lastName(starterAdv.awayStarter.pitcherName) : (awayProbablePitcher?.fullName ? lastName(awayProbablePitcher.fullName) : ""),
      teamAbbr:   awayAbbr,
      oppAbbr:    homeAbbr,
      kBB:        awayKBB,
      k9:         awayK9,
      confidence: starterAdv?.awayStarter?.confidence ?? "low",
    },
  ];

  for (const c of candidates) {
    if (!c.name) continue;
    const hasKBB = c.kBB != null && c.kBB >= SPOTLIGHT.highKBBPct;
    const hasK9  = c.k9  != null && c.k9  >= SPOTLIGHT.highK9;
    if (hasKBB || hasK9) {
      const statNote = hasKBB
        ? `K-BB% of ${(c.kBB! * 100).toFixed(0)}%`
        : `K/9 of ${c.k9!.toFixed(1)}`;
      return {
        title: `${c.name} brings swing-and-miss upside — ${c.oppAbbr} lineup faces a strikeout test`,
        explanation: `${c.teamAbbr}'s starter has above-average strikeout potential (${statNote}). Lineups that chase or expand the zone early are vulnerable to a dominant start.`,
        confidence: c.confidence,
      };
    }
  }

  // ── 3. Freshness Edge ────────────────────────────────────────────────────────
  if (bullpenDiff) {
    const freshnessGap = Math.abs(
      bullpenDiff.homeBullpen.freshnessScore - bullpenDiff.awayBullpen.freshnessScore
    );
    const meetsThreshold =
      freshnessGap >= SPOTLIGHT.freshnessEdgeMinGap ||
      (bullpenDiff.edgeLabel === "Fresh Edge" && freshnessGap >= SPOTLIGHT.freshnessEdgeAltGap);

    if (meetsThreshold) {
      const fresherIsHome = bullpenDiff.homeBullpen.freshnessScore > bullpenDiff.awayBullpen.freshnessScore;
      const fresherAbbr   = fresherIsHome ? homeAbbr : awayAbbr;
      const tiredAbbr     = fresherIsHome ? awayAbbr : homeAbbr;
      const fresherBullpen = fresherIsHome ? bullpenDiff.homeBullpen : bullpenDiff.awayBullpen;
      const usageNote     = fresherBullpen.usageNotes?.[0];

      return {
        title: `${fresherAbbr}'s fresher bullpen holds the late-game edge`,
        explanation: `${fresherAbbr} relievers project as notably more rested than ${tiredAbbr}'s${usageNote ? ` — ${usageNote}` : ""}. In a close game, the fresher pen carries a meaningful advantage once starters exit.`,
        confidence: "medium",
      };
    }
  }

  // ── 4. Vulnerable Starter ────────────────────────────────────────────────────
  interface VulnerableStarterCandidate {
    starterScore: number;
    starter: StarterPreviewScore | null;
    pitcher: PreviewPitcher | null;
    vulnerableTeamAbbr: string;
    offenseTeamAbbr: string;
    conf: "high" | "medium" | "low";
  }
  const scoreCheckPairs: VulnerableStarterCandidate[] = [
    {
      starterScore:        getStarterScore(starterAdv, homeTeamId),
      starter:             starterAdv?.homeStarter ?? null,
      pitcher:             homeProbablePitcher,
      vulnerableTeamAbbr: homeAbbr,
      offenseTeamAbbr:    awayAbbr,
      conf:                starterAdv?.homeStarter?.confidence ?? "low",
    },
    {
      starterScore:        getStarterScore(starterAdv, awayTeamId),
      starter:             starterAdv?.awayStarter ?? null,
      pitcher:             awayProbablePitcher,
      vulnerableTeamAbbr: awayAbbr,
      offenseTeamAbbr:    homeAbbr,
      conf:                starterAdv?.awayStarter?.confidence ?? "low",
    },
  ];

  for (const p of scoreCheckPairs) {
    const eraVulnerable = (p.starter?.keyStats?.era ?? p.pitcher?.era ?? null);
    const scoreVulnerable = p.starterScore > 0 && p.starterScore <= SPOTLIGHT.vulnerableStarterMaxScore;
    const eraIsVulnerable = eraVulnerable != null && eraVulnerable >= SPOTLIGHT.vulnerableEraMin;

    if (scoreVulnerable || eraIsVulnerable) {
      const eraNote = eraVulnerable != null ? ` (${eraVulnerable.toFixed(2)} ERA)` : "";
      const name = p.starter ? lastName(p.starter.pitcherName) : (p.pitcher ? lastName(p.pitcher.fullName) : null);
      const nameStr = name ? `${name}` : `${p.vulnerableTeamAbbr}'s starter`;

      return {
        title: `${p.offenseTeamAbbr} offense has an opening — ${nameStr} projects as exploitable`,
        explanation: `${nameStr}${eraNote} projects as the weaker starting option in this matchup. The opposing offense has a real shot at doing damage early before the bullpen takes over.`,
        confidence: p.conf === "low" ? "low" : "medium",
      };
    }
  }

  // ── 5. Short-Starter Depth Concern ───────────────────────────────────────────
  const depthPairs: Array<{
    avgIp: number | null;
    shortTeamAbbr: string;
    conf: "high" | "medium" | "low";
  }> = [
    {
      avgIp:         starterAdv?.homeStarter?.keyStats?.avgInningsPerStart ?? null,
      shortTeamAbbr: homeAbbr,
      conf:          starterAdv?.homeStarter?.confidence ?? "low",
    },
    {
      avgIp:         starterAdv?.awayStarter?.keyStats?.avgInningsPerStart ?? null,
      shortTeamAbbr: awayAbbr,
      conf:          starterAdv?.awayStarter?.confidence ?? "low",
    },
  ];

  for (const d of depthPairs) {
    if (d.avgIp != null && d.avgIp <= SPOTLIGHT.shortStarterIpMax) {
      return {
        title: `${d.shortTeamAbbr} starter likely goes short — bullpen enters early`,
        explanation: `${d.shortTeamAbbr}'s starter has averaged only ${d.avgIp.toFixed(1)} innings per start this season. Bullpen depth and freshness become critical earlier than usual in this matchup.`,
        confidence: d.conf === "high" ? "medium" : d.conf,
      };
    }
  }

  // ── Suppressed — no pattern cleared its threshold ────────────────────────────
  return null;
}

