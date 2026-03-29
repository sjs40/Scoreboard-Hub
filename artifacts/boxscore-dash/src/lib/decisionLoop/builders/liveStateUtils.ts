/**
 * liveStateUtils.ts — isolated utility functions for the Live State Engine.
 *
 * Each function handles exactly one engine component and has no side effects.
 * Called by buildLiveState.ts — avoid importing directly from UI code.
 *
 * Data availability tiers:
 *   Tier 1 (always): homeScore, awayScore, inning, isTopInning
 *   Tier 2 (rich):   homePitchers, awayPitchers, innings (from GameBoxscore)
 *   Tier 3 (best):   plays (from fetchPlayByPlay — separate API call)
 *
 * Every function degrades gracefully when higher-tier data is absent.
 */

import type { BoxscorePlayer, InningLine, Play, GameBoxscore } from "@/types";
import type { PreviewGameContext }    from "@/lib/preview/types";
import type { PressurePocket }        from "../types/lineup";
import type { LiveGameRaw }           from "../types/liveState";
import type {
  LiveScriptTracker,
  LiveEdgeMovement,
  LiveBullpenState,
  ActivePressurePocket,
  LiveDeteriorationState,
  LeverageAlert,
  NextInningWatchpoint,
  BullpenLiveStatus,
  ScriptStatus,
} from "../types/liveEngine";

// ─── Convenience factory ──────────────────────────────────────────────────

/**
 * Build a LiveGameRaw from a full GameBoxscore + optional plays.
 * Recommended when a boxscore fetch is available — unlocks the full engine.
 */
export function buildLiveGameRaw(
  boxscore: GameBoxscore,
  plays?: Play[]
): LiveGameRaw {
  const ls = boxscore.linescore;
  return {
    gamePk:      boxscore.gamePk,
    homeScore:   boxscore.home.runs,
    awayScore:   boxscore.away.runs,
    inning:      ls?.currentInning  ?? 0,
    isTopInning: ls?.isTopInning    ?? false,
    homePitchers:     boxscore.home.pitchers,
    awayPitchers:     boxscore.away.pitchers,
    innings:          ls?.innings,
    plays,
    recentPlays:      [],
  };
}

// ─── Pitcher extraction helpers ───────────────────────────────────────────

/** The starter is the first pitcher listed with isStarter = true. */
export function extractStarter(pitchers: BoxscorePlayer[]): BoxscorePlayer | null {
  return pitchers.find(p => p.isStarter && p.pitching) ?? null;
}

/** Relievers are all non-starters who have pitched (IP > 0). */
export function extractRelievers(pitchers: BoxscorePlayer[]): BoxscorePlayer[] {
  return pitchers.filter(
    p => !p.isStarter && p.pitching && (p.pitching.ipDecimal ?? 0) > 0
  );
}

// ─── Ordinal helper ───────────────────────────────────────────────────────

export function ordinalInning(n: number): string {
  const sfx: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
  const mod = n % 10;
  const s = n >= 11 && n <= 13 ? "th" : (sfx[mod] ?? "th");
  return `${n}${s}`;
}

// ─── 1. Live Script Tracker ───────────────────────────────────────────────

/**
 * Compare the pregame archetype to the current game state.
 * Returns status and 1–2 specific reasons driving it.
 *
 * Trigger logic per archetype:
 *  Pitching Duel:        broken if 7+ runs or starter ER ≥ 3; drifting if 4–6 runs
 *  Volatile Scoring:     broken if unexpectedly low pace; on_track if running hot
 *  Strong Favorite:      broken if lean team trails by 3+ in inning ≥ 4
 *  Bullpen Decider:      drifting if starter goes deep; broken if blowout
 *  Upset Watch:          broken if favorite blows it open; on_track if close
 *  Balanced / Coin Flip: always on_track (no directional prediction)
 */
export function assessScriptTracker(
  ctx: PreviewGameContext,
  raw: LiveGameRaw
): LiveScriptTracker {
  const archetype = ctx.predictedGameScript?.archetype ?? null;
  const totalRuns  = raw.homeScore + raw.awayScore;
  const inning     = raw.inning;

  // Lean team perspective
  const leanIsHome = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId;
  const leanScore  = leanIsHome ? raw.homeScore : raw.awayScore;
  const otherScore = leanIsHome ? raw.awayScore : raw.homeScore;
  const leanAbbr   = leanIsHome ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;
  const deficit    = otherScore - leanScore;

  // Starter ER from boxscore (Tier 2 — zero if not available)
  const homeStarter    = extractStarter(raw.homePitchers ?? []);
  const awayStarter    = extractStarter(raw.awayPitchers ?? []);
  const homeER         = homeStarter?.pitching?.er ?? 0;
  const awayER         = awayStarter?.pitching?.er ?? 0;
  const worstStarterER = Math.max(homeER, awayER);
  const homeIP         = homeStarter?.pitching?.ipDecimal ?? 0;
  const awayIP         = awayStarter?.pitching?.ipDecimal ?? 0;

  // Reliever count (proxy for starter having exited)
  const homeRelievers = extractRelievers(raw.homePitchers ?? []).length;
  const awayRelievers = extractRelievers(raw.awayPitchers ?? []).length;

  if (!archetype) {
    // No archetype — fall back to lean status
    if (deficit >= 3 && inning >= 5) {
      return {
        status:      "broken",
        explanation: `${leanAbbr} trails by ${deficit} — pregame edge is compromised.`,
        reasons:     [`${leanAbbr} down ${deficit} runs in the ${ordinalInning(inning)}`],
      };
    }
    return {
      status:      "on_track",
      explanation: "Game is evolving — no script archetype to track against.",
      reasons:     [],
    };
  }

  switch (archetype) {
    // ── Pitching Duel ──────────────────────────────────────────────────────
    case "Pitching Duel": {
      const runsBurst = worstStarterER >= 3 || totalRuns >= 7;
      if (runsBurst) {
        const reasons = [
          totalRuns >= 7 ? `${totalRuns} total runs scored` : "",
          worstStarterER >= 3 ? `Starter allowed ${worstStarterER} ER` : "",
        ].filter(Boolean);
        return {
          status:      "broken",
          explanation: `Pitching duel script broke — elevated scoring and/or starter damage.`,
          reasons,
        };
      }
      if (totalRuns >= 4 && inning >= 5) {
        return {
          status:      "drifting",
          explanation: "More scoring than a duel allows — script is under pressure.",
          reasons:     [`${totalRuns} total runs through the ${ordinalInning(inning)}`],
        };
      }
      return {
        status:      "on_track",
        explanation: `Low-scoring game through the ${ordinalInning(inning)} — pitching duel intact.`,
        reasons:     [`${totalRuns} total runs`],
      };
    }

    // ── Volatile Scoring Spot ──────────────────────────────────────────────
    case "Volatile Scoring Spot": {
      // Expected run pace: ~1.1 runs/inning for a high-total game
      const expectedPace = inning * 1.1;
      if (totalRuns < 2 && inning >= 5) {
        return {
          status:      "broken",
          explanation: "Unexpected pitching performance — volatile scoring script flipped.",
          reasons:     [`Only ${totalRuns} runs through the ${ordinalInning(inning)}`],
        };
      }
      if (totalRuns >= expectedPace) {
        return {
          status:      "on_track",
          explanation: `Scoring on pace for a high-run game through the ${ordinalInning(inning)}.`,
          reasons:     [`${totalRuns} total runs`],
        };
      }
      return {
        status:      "drifting",
        explanation: "Scoring below expected pace — volatile script is softening.",
        reasons:     [`${totalRuns} runs vs. ~${Math.round(expectedPace)} expected`],
      };
    }

    // ── Strong Favorite ────────────────────────────────────────────────────
    case "Strong Favorite": {
      if (deficit >= 3 && inning >= 4) {
        return {
          status:      "broken",
          explanation: `${leanAbbr} trails by ${deficit} — strong favorite script is broken.`,
          reasons:     [`${leanAbbr} down ${deficit} in the ${ordinalInning(inning)}`],
        };
      }
      if (deficit >= 1) {
        return {
          status:      "drifting",
          explanation: `${leanAbbr} is trailing — favorite script is under pressure.`,
          reasons:     [`${leanAbbr} currently behind by ${deficit}`],
        };
      }
      const lead = leanScore - otherScore;
      if (lead >= 3) {
        return {
          status:      "on_track",
          explanation: `${leanAbbr} leads by ${lead} — strong favorite script on track.`,
          reasons:     [`${leanAbbr} up ${lead}`],
        };
      }
      return {
        status:      "on_track",
        explanation: `Close game — ${leanAbbr} holding the pregame edge.`,
        reasons:     [],
      };
    }

    // ── Bullpen Decider ────────────────────────────────────────────────────
    case "Bullpen Decider": {
      const runGap    = Math.abs(leanScore - otherScore);
      const blowout   = runGap >= 4 && inning >= 6;
      const startDeep = homeIP >= 7.0 || awayIP >= 7.0;

      if (blowout) {
        return {
          status:      "broken",
          explanation: "Game is lopsided — bullpen decider script no longer applies.",
          reasons:     [`${runGap}-run lead removes late leverage`],
        };
      }
      if (startDeep) {
        return {
          status:      "drifting",
          explanation: "Starter going deep — bullpen engagement may be limited.",
          reasons:     [`Starter at ${Math.max(homeIP, awayIP).toFixed(1)} IP`],
        };
      }
      if (homeRelievers > 0 || awayRelievers > 0) {
        return {
          status:      "on_track",
          explanation: "Bullpen arms active in a close game — script is live.",
          reasons:     [`Game within ${runGap} runs`],
        };
      }
      return {
        status:      "on_track",
        explanation: "Close game is setting up the bullpen decision — script intact.",
        reasons:     [],
      };
    }

    // ── Upset Watch ────────────────────────────────────────────────────────
    case "Upset Watch": {
      const favBigLead  = leanScore - otherScore >= 4 && leanScore > otherScore;
      const underdogUp  = otherScore > leanScore && otherScore - leanScore >= 2;

      if (favBigLead) {
        return {
          status:      "broken",
          explanation: "Favorite took control — upset watch script is over.",
          reasons:     [`${leanAbbr} leads by ${leanScore - otherScore}`],
        };
      }
      if (underdogUp) {
        return {
          status:      "on_track",
          explanation: "Underdog is outperforming — upset watch is live.",
          reasons:     [`Underdog leads by ${otherScore - leanScore}`],
        };
      }
      return {
        status:      "on_track",
        explanation: "Game is close — upset remains possible.",
        reasons:     [`Score within ${Math.abs(leanScore - otherScore)} runs`],
      };
    }

    case "Balanced / Coin Flip":
    default:
      return {
        status:      "on_track",
        explanation: "Balanced game unfolding as projected.",
        reasons:     [],
      };
  }
}

// ─── 2. Live Edge Movement ────────────────────────────────────────────────

/**
 * Track model edge movement from pregame baseline to current state.
 *
 * Live probability heuristic:
 *  - Each run of lead is worth 5–8 win-prob points (scales with inning)
 *  - Result is clamped to 5–95 to avoid impossible extremes
 *  - A 3+ run deficit in inning 5+ triggers a "flipped" direction signal
 */
export function assessEdgeMovement(
  ctx: PreviewGameContext,
  raw: LiveGameRaw
): LiveEdgeMovement {
  const hasLean    = ctx.edgeIndicator.leanTeamId !== undefined;
  const leanTeamId = ctx.edgeIndicator.leanTeamId ?? ctx.homeTeamId;
  const leanIsHome = leanTeamId === ctx.homeTeamId;
  const leanAbbr   = leanIsHome ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;

  // Pregame win probability for the lean team (0–100 scale)
  const pregameProb = leanIsHome
    ? ctx.projection.homeWinProb * 100
    : (1 - ctx.projection.homeWinProb) * 100;

  const leanScore  = leanIsHome ? raw.homeScore : raw.awayScore;
  const otherScore = leanIsHome ? raw.awayScore : raw.homeScore;
  const runDiff    = leanScore - otherScore;
  const inning     = raw.inning;

  // Per-run weight scales with leverage: worth more in late innings
  const inningFactor = Math.min(inning / 9, 1.0);
  const runWeight    = 5 + inningFactor * 3; // 5–8 pts per run depending on inning

  let probAdjust = runDiff * runWeight;
  if (!hasLean) probAdjust *= 0.8; // dampen for coin-flip games

  let estimatedLiveProb = Math.round(
    Math.max(5, Math.min(95, (hasLean ? pregameProb : 50) + probAdjust))
  );
  const probShift = Math.round(estimatedLiveProb - pregameProb);

  // Direction and current lean
  let direction: LiveEdgeMovement["direction"];
  let explanation: string;
  let currentLeanTeamId = leanTeamId;
  let currentLeanAbbr   = leanAbbr;

  const otherTeamId  = leanIsHome ? ctx.awayTeamId  : ctx.homeTeamId;
  const otherAbbr    = leanIsHome ? ctx.awayTeamAbbr : ctx.homeTeamAbbr;

  if (runDiff > 0) {
    direction   = probShift >= 8 ? "up" : "stable";
    explanation = probShift >= 8
      ? `${leanAbbr} is executing — edge growing with a ${runDiff}-run lead.`
      : `${leanAbbr} leads — edge tracking with the pregame projection.`;
  } else if (runDiff === 0) {
    direction   = "stable";
    explanation = "Game is tied — edge movement is minimal.";
  } else {
    // Lean team is behind
    if (Math.abs(runDiff) >= 3 && inning >= 5) {
      // Flip: the other team now holds a decisive advantage
      direction           = "flipped";
      currentLeanTeamId   = otherTeamId;
      currentLeanAbbr     = otherAbbr;
      estimatedLiveProb   = 100 - estimatedLiveProb;
      explanation = `${otherAbbr} has seized control — the pregame edge has flipped.`;
    } else {
      direction   = "down";
      explanation = `${leanAbbr} is trailing — edge has eroded from the pregame level.`;
    }
  }

  return {
    currentLeanAbbr,
    currentLeanTeamId,
    direction,
    estimatedLiveProb,
    probShift,
    explanation,
  };
}

// ─── 3. Live Bullpen State ────────────────────────────────────────────────

/**
 * Derive live bullpen state from the team's pitcher list.
 *
 * Status mapping:
 *  intact:    0 relievers used
 *  stretched: 1–2 relievers and ≤ 3 relief IP
 *  depleted:  3+ relievers or > 3 relief IP
 *
 * dangerArmsUsed: true when the later-listed relievers (closer/setup proxy)
 * have pitched, indicating high-leverage arms are consumed.
 */
export function assessBullpenState(
  pitchers:      BoxscorePlayer[],
  teamId:        number,
  teamAbbr:      string,
  pregameScore:  number | null
): LiveBullpenState {
  const relievers     = extractRelievers(pitchers);
  const relieversUsed = relievers.length;
  const reliefIP      = relievers.reduce((s, p) => s + (p.pitching?.ipDecimal ?? 0), 0);

  // Danger arms proxy: last 1–2 relievers listed tend to be the high-leverage arms
  // True when at least one of the final two listed relievers has ≥ 0.67 IP
  const dangerArmsUsed = relievers.some((p, idx) =>
    idx >= Math.max(0, relievers.length - 2) &&
    (p.pitching?.ipDecimal ?? 0) >= 0.67
  );

  let status: BullpenLiveStatus;
  if (relieversUsed === 0) {
    status = "intact";
  } else if (relieversUsed <= 2 && reliefIP <= 3.0) {
    status = "stretched";
  } else {
    status = "depleted";
  }

  const ipFmt             = reliefIP.toFixed(1);
  const changeFromPregame = relieversUsed === 0
    ? "No relievers used — pregame bullpen assessment still holds."
    : `${relieversUsed} reliever${relieversUsed > 1 ? "s" : ""} (${ipFmt} IP) used since pregame.`;

  const scoreNote = pregameScore !== null
    ? ` (pregame freshness: ${pregameScore}/100)`
    : "";

  const summary =
    status === "intact"    ? `${teamAbbr} bullpen is fresh — no arms used yet.${scoreNote}` :
    status === "stretched" ? `${teamAbbr} bullpen stretched — ${relieversUsed} arm${relieversUsed > 1 ? "s" : ""} used (${ipFmt} IP).${scoreNote}` :
                             `${teamAbbr} bullpen depleted — ${relieversUsed} arms burned (${ipFmt} IP).${scoreNote}`;

  return {
    teamId,
    teamAbbr,
    relieversUsed,
    totalReliefIP: parseFloat(reliefIP.toFixed(2)),
    status,
    dangerArmsUsed,
    changeFromPregame,
    summary,
  };
}

// ─── 4. Active Pressure Pocket ────────────────────────────────────────────

/**
 * Find the most relevant pregame pressure pocket for the current inning.
 *
 * Priority: active > upcoming (within 2 innings) > recently passed (within 2)
 * Returns null when no pocket is near enough to be actionable.
 *
 * Inning range is parsed from the inningWindow string via regex (e.g. "7th–9th" → [7, 9]).
 */
export function findActivePressurePocket(
  pockets: PressurePocket[],
  inning:  number
): ActivePressurePocket | null {
  if (pockets.length === 0) return null;

  type Parsed = { pocket: PressurePocket; start: number; end: number };

  const parsed: Parsed[] = pockets.map(p => {
    const nums = p.inningWindow.match(/\d+/g)?.map(Number) ?? [0, 0];
    return { pocket: p, start: nums[0] ?? 0, end: nums[nums.length - 1] ?? 0 };
  });

  // Priority 1: active — current inning is inside the window
  const active = parsed.find(p => inning >= p.start && inning <= p.end);
  if (active) {
    return {
      timing:      "active",
      inningRef:   active.pocket.inningWindow,
      description: `Pressure pocket is live — ${active.pocket.inningWindow}.`,
      explanation: active.pocket.explanation,
      confidence:  active.pocket.confidence,
    };
  }

  // Priority 2: upcoming — arriving within 2 innings
  const upcoming = parsed.find(p => p.start > inning && p.start - inning <= 2);
  if (upcoming) {
    const inningsAway = upcoming.start - inning;
    return {
      timing:      "upcoming",
      inningRef:   upcoming.pocket.inningWindow,
      description: `Pressure pocket arriving in ${inningsAway} inning${inningsAway > 1 ? "s" : ""} (${upcoming.pocket.inningWindow}).`,
      explanation: upcoming.pocket.explanation,
      confidence:  upcoming.pocket.confidence,
    };
  }

  // Priority 3: recently passed — within the last 2 innings
  const passed = parsed.find(p => p.end < inning && inning - p.end <= 2);
  if (passed) {
    return {
      timing:      "passed",
      inningRef:   passed.pocket.inningWindow,
      description: `Pressure pocket (${passed.pocket.inningWindow}) has passed.`,
      explanation: passed.pocket.explanation,
      confidence:  passed.pocket.confidence,
    };
  }

  return null;
}

// ─── 5. Live Deterioration Watch ─────────────────────────────────────────

/**
 * Assess live deterioration for the current starter from in-game stats.
 *
 * Status classification (most severe wins):
 *  pull_soon: pitches ≥ 90, OR pitches ≥ 80 with WHIP > 1.8, OR 3+ ER in ≤ 4 IP
 *  danger:    pitches ≥ 65 with ERA-proxy > 6.5, OR WHIP > 1.7, OR 3+ BB and 2+ ER
 *  slipping:  pitches ≥ 55 with WHIP > 1.5, OR strike rate < 58%, OR 2+ BB + 4+ H in ≤ 4 IP
 *  stable:    everything else
 */
export function assessLiveDeterioration(
  pitcher:      BoxscorePlayer | null,
  fallbackName?: string
): LiveDeteriorationState | null {
  if (!pitcher || !pitcher.pitching) return null;

  const p    = pitcher.pitching;
  const name = pitcher.name ?? fallbackName ?? "Starter";

  const pitchCount = p.pitches    ?? 0;
  const ip         = p.ipDecimal  ?? 0;
  const hits       = p.h          ?? 0;
  const bb         = p.bb         ?? 0;
  const er         = p.er         ?? 0;
  const strikes    = p.strikes    ?? 0;
  const k          = p.k          ?? 0;

  // ── Derived signals ────────────────────────────────────────────────────
  const strikeRate = pitchCount > 0  ? strikes / pitchCount             : null;
  const whipProxy  = ip > 0          ? (hits + bb) / ip                 : null;
  const eraProxy   = ip > 0          ? (er / ip) * 9                    : null;

  const triggers: string[] = [];
  let status: LiveDeteriorationState["status"] = "stable";

  // ── Classification (most severe wins) ─────────────────────────────────

  if (
    pitchCount >= 90 ||
    (pitchCount >= 80 && whipProxy !== null && whipProxy > 1.8) ||
    (ip > 0 && ip <= 4.0 && er >= 3 && pitchCount >= 70)
  ) {
    status = "pull_soon";
    if (pitchCount >= 90)                            triggers.push(`${pitchCount} pitches thrown`);
    if (whipProxy !== null && whipProxy > 1.8)       triggers.push(`WHIP ${whipProxy.toFixed(2)} this start`);
    if (er >= 3 && ip <= 4.0)                        triggers.push(`${er} ER in ${ip.toFixed(1)} IP`);
  } else if (
    (pitchCount >= 65 && eraProxy !== null && eraProxy > 6.5) ||
    (pitchCount >= 70 && whipProxy !== null && whipProxy > 1.7) ||
    (bb >= 3 && er >= 2)
  ) {
    status = "danger";
    if (eraProxy !== null && eraProxy > 6.5)         triggers.push(`${eraProxy.toFixed(1)} ERA this start`);
    if (whipProxy !== null && whipProxy > 1.7)        triggers.push(`WHIP ${whipProxy.toFixed(2)}`);
    if (bb >= 3)                                      triggers.push(`${bb} walks issued`);
  } else if (
    (pitchCount >= 55 && whipProxy !== null && whipProxy > 1.5) ||
    (pitchCount >= 60 && strikeRate !== null && strikeRate < 0.58) ||
    (bb >= 2 && hits >= 4 && ip < 4.0)
  ) {
    status = "slipping";
    if (whipProxy !== null && whipProxy > 1.5)        triggers.push(`WHIP ${whipProxy.toFixed(2)} this start`);
    if (strikeRate !== null && strikeRate < 0.58)     triggers.push(`${Math.round(strikeRate * 100)}% strike rate`);
    if (bb >= 2 && hits >= 4)                         triggers.push(`${bb} BB + ${hits} H through ${ip.toFixed(1)} IP`);
  }

  // ── Explanations ────────────────────────────────────────────────────────
  const pitchNote = pitchCount > 0 ? ` (${pitchCount} pitches)` : "";
  const ipNote    = ip > 0         ? ` through ${ip.toFixed(1)} IP` : "";

  const explanations: Record<LiveDeteriorationState["status"], string> = {
    stable:    `${name} is working efficiently${ipNote}${pitchNote}.`,
    slipping:  `${name} showing early stress — command or traffic starting to build.`,
    danger:    `${name} in trouble — efficiency has collapsed and the pull decision is near.`,
    pull_soon: `${name} approaching or past the pull threshold — manager decision imminent.`,
  };

  return {
    pitcherName: name,
    pitchCount,
    strikeRate,
    whipProxy,
    eraProxy,
    status,
    triggers,
    explanation: explanations[status],
  };
}

// ─── 6. Leverage Alert ────────────────────────────────────────────────────

/**
 * Generate a leverage alert only when the game situation justifies it.
 *
 * Suppression criteria:
 *  - Inning < 7 (too early — many leverage spots remain)
 *  - Score differential > 3 (not a leverage situation)
 *
 * Alert hierarchy (first matching wins):
 *  1. thesis_risk:      lean team losing by 2+ in the 8th+ with broken script
 *  2. tying_run_up:     lean team down 1 in the 8th+
 *  3. go_ahead_run_up:  tied game in the 8th+
 *  4. close_game_late:  within 2 runs entering the 7th
 */
export function assessLeverageAlert(
  ctx:           PreviewGameContext,
  raw:           LiveGameRaw,
  scriptTracker: LiveScriptTracker
): LeverageAlert | null {
  const inning    = raw.inning;
  const scoreDiff = Math.abs(raw.homeScore - raw.awayScore);

  // Suppress outside the leverage window
  if (inning < 7 || scoreDiff > 3) return null;

  const leanIsHome = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId;
  const leanScore  = leanIsHome ? raw.homeScore : raw.awayScore;
  const otherScore = leanIsHome ? raw.awayScore : raw.homeScore;
  const leanAbbr   = leanIsHome ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;

  // 1. Thesis at risk: lean team losing significantly in late innings with broken script
  if (leanScore < otherScore && inning >= 8 && scriptTracker.status === "broken") {
    const deficit = otherScore - leanScore;
    return {
      type:        "thesis_risk",
      headline:    `${leanAbbr} faces thesis-breaking deficit in the ${ordinalInning(inning)}`,
      explanation: `Model lean is trailing ${otherScore}–${leanScore} — thesis is now broken.`,
      urgency:     "critical",
    };
  }

  // 2. Tying run: lean team down by 1 in the 8th/9th
  if (inning >= 8 && otherScore - leanScore === 1) {
    return {
      type:        "tying_run_up",
      headline:    `${leanAbbr} needs one — tying run situation in the ${ordinalInning(inning)}`,
      explanation: `${leanAbbr} trails by one in the ${ordinalInning(inning)} — tying run is coming up.`,
      urgency:     "critical",
    };
  }

  // 3. Go-ahead run: tied game in the 8th/9th
  if (inning >= 8 && raw.homeScore === raw.awayScore) {
    return {
      type:        "go_ahead_run_up",
      headline:    `Tied ${raw.homeScore}–${raw.awayScore} entering the ${ordinalInning(inning)}`,
      explanation: `Game is tied in the ${ordinalInning(inning)} — the next run wins the leverage battle.`,
      urgency:     "critical",
    };
  }

  // 4. Close game entering the 7th — lower urgency
  if (inning === 7 && scoreDiff <= 2) {
    return {
      type:        "close_game_late",
      headline:    `${raw.awayScore}–${raw.homeScore} entering the 7th — setup inning ahead`,
      explanation: `Close game entering the ${ordinalInning(inning)} — high-leverage setup inning.`,
      urgency:     "watch",
    };
  }

  return null;
}

// ─── 7. Next Inning Watchpoint ────────────────────────────────────────────

/**
 * Generate one concise watch note for the upcoming inning.
 *
 * Priority (first matching wins):
 *  1. third_time_through   — starter at 5.0–6.9 IP (facing lineup for 3rd time)
 *  2. pressure_pocket_active — pregame pocket is live or arriving
 *  3. bullpen_takeover     — proxy for starter having been pulled
 *  4. close_game_top_order — within 2 runs in innings 6+
 *
 * Returns null when nothing meaningful applies (e.g. blowout or game over).
 */
export function buildNextInningWatchpoint(
  ctx:             PreviewGameContext,
  raw:             LiveGameRaw,
  homePitchers:    BoxscorePlayer[],
  awayPitchers:    BoxscorePlayer[],
  activePocket:    ActivePressurePocket | null
): NextInningWatchpoint | null {
  const inning     = raw.inning;
  const nextInning = inning + 1;

  // No watchpoint needed after the game is essentially over
  if (nextInning > 9 || Math.abs(raw.homeScore - raw.awayScore) >= 5) return null;

  // Determine which team is pitching next inning
  const nextPitchingTeamPitchers = raw.isTopInning ? homePitchers : awayPitchers;
  const nextPitchingTeamAbbr     = raw.isTopInning ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;
  const currentStarter           = extractStarter(nextPitchingTeamPitchers);

  // ── 1. Starter third-time-through proxy (5.0–6.9 IP) ──────────────────
  // At 5 IP a starter has typically seen the lineup twice; at 6 IP, twice-plus.
  // The third time through starts around at-bat 19 of the lineup (roughly IP 5+).
  if (currentStarter?.pitching?.ipDecimal !== undefined) {
    const ip   = currentStarter.pitching.ipDecimal;
    const name = currentStarter.name ?? nextPitchingTeamAbbr + " starter";
    if (ip >= 5.0 && ip < 7.0) {
      return {
        note:    `${name} approaching the third-time-through wall — watch for fatigue or a manager move.`,
        trigger: "third_time_through",
      };
    }
  }

  // ── 2. Active or upcoming pressure pocket ─────────────────────────────
  if (
    activePocket &&
    (activePocket.timing === "active" || activePocket.timing === "upcoming")
  ) {
    const first = activePocket.explanation.split("—")[0].trim();
    return {
      note:    `Pressure pocket is ${activePocket.timing} — ${first}.`,
      trigger: "pressure_pocket_active",
    };
  }

  // ── 3. Bullpen takeover proxy ─────────────────────────────────────────
  // Trigger when the starter has exited (relievers are present) and the team
  // is sending a new arm into a meaningful game situation.
  const homeRelievers = extractRelievers(homePitchers).length;
  const awayRelievers = extractRelievers(awayPitchers).length;
  const homeStarterIP = extractStarter(homePitchers)?.pitching?.ipDecimal ?? 0;
  const awayStarterIP = extractStarter(awayPitchers)?.pitching?.ipDecimal ?? 0;

  const homeStarterLikelyOut = homeRelievers >= 1 && homeStarterIP < inning * 0.5;
  const awayStarterLikelyOut = awayRelievers >= 1 && awayStarterIP < inning * 0.5;

  if (homeStarterLikelyOut || awayStarterLikelyOut) {
    const side = homeStarterLikelyOut ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;
    return {
      note:    `${side} heading to the bullpen — fresh arm vs. top of the order in the ${ordinalInning(nextInning)}.`,
      trigger: "bullpen_takeover",
    };
  }

  // ── 4. Close game entering late innings ───────────────────────────────
  const scoreDiff = Math.abs(raw.homeScore - raw.awayScore);
  if (scoreDiff <= 2 && inning >= 6) {
    return {
      note:    `Close ${raw.awayScore}–${raw.homeScore} game — runs in the ${ordinalInning(nextInning)} could decide the outcome.`,
      trigger: "close_game_top_order",
    };
  }

  return null;
}

// ─── Run environment helper ───────────────────────────────────────────────

/**
 * Compare current run pace to the pregame projected total.
 * Returns "tracking" in the early innings (< 3) before meaningful data.
 *
 * Thresholds:
 *  running_hot:  current pace > 30% above expected
 *  running_cold: current pace > 30% below expected
 */
export function computeRunEnvironment(
  totalRuns:      number,
  inning:         number,
  projectedTotal: number
): "tracking" | "running_hot" | "running_cold" {
  if (inning < 3) return "tracking";
  const pace = (totalRuns / inning) * 9;
  if (pace > projectedTotal * 1.3) return "running_hot";
  if (pace < projectedTotal * 0.7) return "running_cold";
  return "tracking";
}
