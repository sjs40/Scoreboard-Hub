/**
 * outcomeReviewUtils.ts — isolated utility functions for the Outcome Review Engine.
 *
 * Each function handles exactly one review component and has no side effects.
 * Called by buildOutcomeReview.ts — avoid importing directly from UI code.
 *
 * DOES NOT DUPLICATE the existing interpretation layer:
 *   - gameFeel, impactPlayers, teamPressure, turningPoint are in GameInterpretation
 *   - keyStat, keyTakeaway are in GameSummaryStrip
 *
 * FOCUSES ON: thesis accountability, script divergence, tomorrow relevance.
 *
 * Data tiers (mirrors the Live State Engine pattern):
 *   Tier 1 (always):   homeScore, awayScore, date
 *   Tier 2 (rich):     homePitchers, awayPitchers, innings
 *   Tier 3 (optional): structured Play[] (rarely needed here — runs per inning suffice)
 */

import type { BoxscorePlayer, InningLine, GameBoxscore } from "@/types";
import type { PreviewGameContext }  from "@/lib/preview/types";
import type { PregameIntelligence } from "../types/pregame";
import type { ThesisResult }        from "../types/pregame";
import type { PressurePocket }       from "../types/lineup";
import type {
  WhatChanged,
  CarryoverEffect,
  BullpenTomorrowImpact,
  BullpenTomorrowImpactLabel,
  PressurePocketResult,
  KeyGameEvent,
} from "../types/outcomeReview";
import type { FinalGameRaw } from "./buildOutcomeReview";

// ─── Re-use liveStateUtils helpers (same extractor pattern) ──────────────

function extractStarter(pitchers: BoxscorePlayer[]): BoxscorePlayer | null {
  return pitchers.find(p => p.isStarter && p.pitching) ?? null;
}

function extractRelievers(pitchers: BoxscorePlayer[]): BoxscorePlayer[] {
  return pitchers.filter(
    p => !p.isStarter && p.pitching && (p.pitching.ipDecimal ?? 0) > 0
  );
}

function totalReliefIPFn(pitchers: BoxscorePlayer[]): number {
  return extractRelievers(pitchers).reduce(
    (s, p) => s + (p.pitching?.ipDecimal ?? 0),
    0
  );
}

// ─── Convenience factory ──────────────────────────────────────────────────

/**
 * Build a FinalGameRaw from a completed GameBoxscore.
 * Recommended when a boxscore fetch is available — unlocks the full engine.
 */
export function buildFinalGameRaw(
  boxscore: GameBoxscore,
  date:     string
): FinalGameRaw {
  const ls = boxscore.linescore;
  return {
    gamePk:        boxscore.gamePk,
    date,
    homeScore:     boxscore.home.runs,
    awayScore:     boxscore.away.runs,
    homePitchers:  boxscore.home.pitchers,
    awayPitchers:  boxscore.away.pitchers,
    innings:       ls?.innings,
    homeHits:      boxscore.home.hits,
    awayHits:      boxscore.away.hits,
    homeLOB:       boxscore.home.lob,
    awayLOB:       boxscore.away.lob,
    homeRISP:      { hits: boxscore.home.rispHits, ab: boxscore.home.rispAB },
    awayRISP:      { hits: boxscore.away.rispHits, ab: boxscore.away.rispAB },
  };
}

// ─── 1. Thesis Result ─────────────────────────────────────────────────────

/**
 * Compare the pregame thesis to the actual game result.
 *
 * Classification:
 *  right        — lean team won AND the game script aligned with the archetype
 *  partly_right — lean team won but script diverged, OR close loss (≤ 1 run)
 *  wrong        — lean team lost by ≥ 2 runs
 *
 * "What held" and "what failed" are written to ThesisResult.explanation and
 * ThesisResult.brokenBy respectively.  The explanation describes both sides
 * so the user can understand the nuance without reading the whole game back.
 */
export function evaluateThesisResult(
  raw:     FinalGameRaw,
  ctx:     PreviewGameContext,
  pregame: PregameIntelligence
): ThesisResult {
  const leanIsHome   = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId;
  const leanScore    = leanIsHome ? raw.homeScore : raw.awayScore;
  const otherScore   = leanIsHome ? raw.awayScore : raw.homeScore;
  const leanAbbr     = leanIsHome ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;
  const otherAbbr    = leanIsHome ? ctx.awayTeamAbbr : ctx.homeTeamAbbr;
  const leanTeamWon  = leanScore > otherScore;
  const margin       = leanScore - otherScore; // positive = lean team won
  const absMargin    = Math.abs(margin);
  const totalRuns    = raw.homeScore + raw.awayScore;
  const archetype    = ctx.predictedGameScript?.archetype ?? null;

  // Was the game script aligned with the pregame archetype prediction?
  type ScriptEval = { aligned: boolean; note: string | null };

  function evalScript(): ScriptEval {
    if (!archetype) return { aligned: true, note: null };
    switch (archetype) {
      case "Pitching Duel":
        return totalRuns <= 5
          ? { aligned: true, note: null }
          : { aligned: false, note: `Pitching duel broke — ${totalRuns} total runs (expected ≤ 5)` };

      case "Volatile Scoring Spot":
        return totalRuns >= 7
          ? { aligned: true, note: null }
          : { aligned: false, note: `Low-scoring result (${totalRuns} runs) defied the volatile script` };

      case "Strong Favorite":
        return leanTeamWon && absMargin >= 3
          ? { aligned: true, note: null }
          : leanTeamWon
          ? { aligned: false, note: "Lean team won but by a tighter margin than expected" }
          : { aligned: false, note: `Strong favorite did not deliver — ${leanAbbr} lost` };

      case "Bullpen Decider": {
        const homeRelievers = extractRelievers(raw.homePitchers ?? []).length;
        const awayRelievers = extractRelievers(raw.awayPitchers ?? []).length;
        const bullpenActive = homeRelievers + awayRelievers >= 4 && absMargin <= 2;
        return bullpenActive
          ? { aligned: true, note: null }
          : { aligned: false, note: "Bullpen decider script did not fully materialize" };
      }

      case "Upset Watch":
        // Upset watch is about uncertainty — either result is somewhat "right"
        return !leanTeamWon
          ? { aligned: true, note: "Upset materialized — model correctly flagged the risk" }
          : { aligned: true, note: null };

      case "Balanced / Coin Flip":
      default:
        return { aligned: true, note: null };
    }
  }

  const { aligned: scriptAligned, note: scriptNote } = evalScript();

  // ── Thesis result classification ─────────────────────────────────────────
  let result: ThesisResult["result"];
  let explanation: string;
  let brokenBy: string[] | undefined;

  if (leanTeamWon && scriptAligned) {
    result = "right";
    const winDesc = archetype
      ? `${leanAbbr} won ${leanScore}–${otherScore}${archetype !== "Balanced / Coin Flip" ? ` — ${archetype} script held` : ""}.`
      : `${leanAbbr} won ${leanScore}–${otherScore} as projected.`;
    const driverTag = pregame.thesis.driverTags[0] ?? "edge indicator";
    explanation = `${winDesc} ${driverTag} held as the primary thesis driver.`;

  } else if (leanTeamWon && !scriptAligned) {
    result = "partly_right";
    explanation =
      `${leanAbbr} won ${leanScore}–${otherScore} — direction was right, but the script diverged. ` +
      (scriptNote ?? "Game unfolded differently than the pregame archetype predicted.");
    brokenBy = scriptNote ? [scriptNote] : undefined;

  } else if (!leanTeamWon && absMargin <= 1) {
    result = "partly_right";
    explanation =
      `${otherAbbr} won in a close game (${raw.awayScore}–${raw.homeScore}) — ` +
      `${leanAbbr} stayed competitive but couldn't convert the projected edge.`;
    brokenBy = [`${leanAbbr} lost by 1 in a close contest`];

  } else {
    result = "wrong";
    const thesisSummary = pregame.thesis.whatBreaksIt;
    explanation =
      `${otherAbbr} won ${raw.awayScore}–${raw.homeScore} — ${leanAbbr} lean did not hold. ` +
      (thesisSummary
        ? `Pregame break scenario: "${thesisSummary}"`
        : "The lean team's edge did not translate to the final result.");
    brokenBy = [
      `${leanAbbr} lost by ${absMargin} run${absMargin > 1 ? "s" : ""}`,
      ...(scriptNote ? [scriptNote] : []),
    ];
  }

  return { result, explanation, brokenBy };
}

// ─── 2. What Changed ─────────────────────────────────────────────────────

/**
 * Generate 1–3 concise bullets on what most diverged from the pregame view.
 * Suppresses bullets when the divergence is below the noise threshold.
 *
 * Sources compared:
 *  - Starter IP vs. expected durability (from StarterPreviewScore/pregame pitcher shape)
 *  - Run environment vs. archetype script
 *  - Lean team result vs. edge direction
 *  - Pressure pocket outcomes
 *  - RISP/LOB performance vs. team fragility profile
 */
export function buildWhatChanged(
  raw:                 FinalGameRaw,
  ctx:                 PreviewGameContext,
  pregame:             PregameIntelligence,
  pocketResults:       PressurePocketResult[]
): WhatChanged {
  const bullets: string[] = [];
  const archetype = ctx.predictedGameScript?.archetype ?? null;
  const totalRuns = raw.homeScore + raw.awayScore;

  const leanIsHome  = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId;
  const leanScore   = leanIsHome ? raw.homeScore : raw.awayScore;
  const otherScore  = leanIsHome ? raw.awayScore : raw.homeScore;
  const leanAbbr    = leanIsHome ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;
  const leanTeamWon = leanScore > otherScore;

  // ── Starter exit earlier than expected ────────────────────────────────
  const homeStarter    = extractStarter(raw.homePitchers ?? []);
  const awayStarter    = extractStarter(raw.awayPitchers ?? []);
  const homeStarterIP  = homeStarter?.pitching?.ipDecimal ?? null;
  const awayStarterIP  = awayStarter?.pitching?.ipDecimal ?? null;

  // Short start: < 4 IP is meaningfully shorter than expected (most starters project 5+ IP)
  if (homeStarterIP !== null && homeStarterIP < 4.0) {
    const name = homeStarter?.name ?? ctx.homeTeamAbbr + " starter";
    bullets.push(
      `${name} was pulled early (${homeStarterIP.toFixed(1)} IP) — ${ctx.homeTeamAbbr} bullpen had to cover more ground.`
    );
  }
  if (awayStarterIP !== null && awayStarterIP < 4.0 && bullets.length < 3) {
    const name = awayStarter?.name ?? ctx.awayTeamAbbr + " starter";
    bullets.push(
      `${name} was pulled early (${awayStarterIP.toFixed(1)} IP) — ${ctx.awayTeamAbbr} bullpen had to cover more ground.`
    );
  }

  // ── Run environment diverged from script ──────────────────────────────
  if (archetype === "Pitching Duel" && totalRuns >= 6 && bullets.length < 3) {
    bullets.push(
      `Expected pitching duel broke down — ${totalRuns} total runs, well above the low-scoring projection.`
    );
  }
  if (archetype === "Volatile Scoring Spot" && totalRuns <= 5 && bullets.length < 3) {
    bullets.push(
      `Volatile scoring script inverted — only ${totalRuns} runs scored, both starters were dominant.`
    );
  }

  // ── Lean team result vs. edge ─────────────────────────────────────────
  const edgeScore = ctx.edgeIndicator.edgeScore;
  if (!leanTeamWon && edgeScore >= 8 && bullets.length < 3) {
    bullets.push(
      `${leanAbbr} was projected as a clear favorite (edgeScore ${edgeScore}) but lost ${raw.awayScore}–${raw.homeScore} — execution risk materialized.`
    );
  }

  // ── Pressure pocket fired ─────────────────────────────────────────────
  const firedPocket = pocketResults.find(p => p.outcome === "fired");
  if (firedPocket && bullets.length < 3) {
    bullets.push(
      `Predicted pressure pocket (${firedPocket.inningWindow}) fired — significant scoring shift in that window.`
    );
  }

  // ── RISP failure for the lean team ────────────────────────────────────
  const leanRISP = leanIsHome ? raw.homeRISP : raw.awayRISP;
  if (
    leanRISP &&
    leanRISP.ab >= 5 &&
    leanRISP.hits / leanRISP.ab <= 0.20 &&
    !leanTeamWon &&
    bullets.length < 3
  ) {
    bullets.push(
      `${leanAbbr} went ${leanRISP.hits}-for-${leanRISP.ab} with RISP — stranded runners cost the predicted edge.`
    );
  }

  // ── High LOB for lean team ────────────────────────────────────────────
  const leanLOB = leanIsHome ? raw.homeLOB : raw.awayLOB;
  if (leanLOB !== undefined && leanLOB >= 10 && !leanTeamWon && bullets.length < 3) {
    bullets.push(
      `${leanAbbr} stranded ${leanLOB} runners — converted opportunities would have changed the result.`
    );
  }

  return { bullets };
}

// ─── 3. Pressure Pocket Evaluation ───────────────────────────────────────

/**
 * Compare each pregame pressure pocket against the actual inning-by-inning scoring.
 *
 * "fired" = a 2+ run swing occurred in any inning within the predicted window.
 *           This is the minimal threshold — it validates that the window was
 *           correctly identified as high-risk.
 *
 * Data required: raw.innings (InningLine[]) — degrades to "quiet" without it.
 */
export function evaluatePressurePockets(
  pockets: PressurePocket[],
  innings: InningLine[] | undefined
): PressurePocketResult[] {
  if (!innings || innings.length === 0) {
    return pockets.map(p => ({
      inningWindow: p.inningWindow,
      outcome:      "quiet" as const,
      description:  `Inning-level data unavailable — pocket could not be evaluated.`,
    }));
  }

  return pockets.map(p => {
    // Parse inning range from string e.g. "7th–9th" → [7, 9]
    const nums  = p.inningWindow.match(/\d+/g)?.map(Number) ?? [0, 0];
    const start = nums[0] ?? 0;
    const end   = nums[nums.length - 1] ?? 0;

    // Check innings in window for a 2+ run scoring burst
    const windowInnings = innings.filter(i => i.num >= start && i.num <= end);
    let biggestBurst = 0;
    let burstInning  = 0;

    for (const inn of windowInnings) {
      const homeRuns = inn.home.runs ?? 0;
      const awayRuns = inn.away.runs ?? 0;
      const burst    = Math.max(homeRuns, awayRuns);
      if (burst > biggestBurst) { biggestBurst = burst; burstInning = inn.num; }
    }

    if (biggestBurst >= 2) {
      return {
        inningWindow: p.inningWindow,
        outcome:      "fired" as const,
        description:  `${biggestBurst}-run scoring burst in the ${ordinalInning(burstInning)} — pocket materialized as predicted.`,
      };
    }

    return {
      inningWindow: p.inningWindow,
      outcome:      "quiet" as const,
      description:  `No significant scoring in the ${p.inningWindow} window — pocket did not fire.`,
    };
  });
}

// ─── 4. Key Game Events ───────────────────────────────────────────────────

/**
 * Extract the 3–5 most thesis-relevant events from the game.
 *
 * Sources:
 *  - Per-inning scoring (momentum shifts = 3+ runs in a single inning)
 *  - Reliever appearances (pitching changes inferred from pitcher list order)
 *  - Pressure pocket hits (if a pocket fired)
 *
 * Focused on thesis-impacting moments, not general highlights.
 * (Player-level highlights are already in impactPlayers — not duplicated here.)
 */
export function buildKeyEvents(
  raw:            FinalGameRaw,
  ctx:            PreviewGameContext,
  pocketResults:  PressurePocketResult[]
): KeyGameEvent[] {
  const events: KeyGameEvent[] = [];
  const innings = raw.innings ?? [];

  // ── Momentum shifts: 3+ runs in a single inning ───────────────────────
  for (const inn of innings) {
    const awayRuns = inn.away.runs ?? 0;
    const homeRuns = inn.home.runs ?? 0;

    if (awayRuns >= 3) {
      events.push({
        inning:      inn.num,
        isTopInning: true,
        category:    "momentum_shift",
        description: `${ctx.awayTeamAbbr} scored ${awayRuns} in the ${ordinalInning(inn.num)} — significant momentum shift.`,
      });
    }
    if (homeRuns >= 3) {
      events.push({
        inning:      inn.num,
        isTopInning: false,
        category:    "momentum_shift",
        description: `${ctx.homeTeamAbbr} scored ${homeRuns} in the ${ordinalInning(inn.num)} — significant momentum shift.`,
      });
    }
  }

  // ── Pitching change events (inferred from reliever appearances) ───────
  const homeRelievers = extractRelievers(raw.homePitchers ?? []);
  const awayRelievers = extractRelievers(raw.awayPitchers ?? []);
  const homeStarter   = extractStarter(raw.homePitchers ?? []);
  const awayStarter   = extractStarter(raw.awayPitchers ?? []);

  if (homeRelievers.length > 0 && homeStarter) {
    const ip      = homeStarter.pitching?.ipDecimal ?? 0;
    const exitInn = Math.floor(ip) + 1;
    events.push({
      inning:      exitInn,
      isTopInning: false,
      category:    "pitching_change",
      description: `${homeStarter.name ?? ctx.homeTeamAbbr + " starter"} exited after ${ip.toFixed(1)} IP — bullpen took over in the ${ordinalInning(exitInn)}.`,
    });
  }
  if (awayRelievers.length > 0 && awayStarter) {
    const ip      = awayStarter.pitching?.ipDecimal ?? 0;
    const exitInn = Math.floor(ip) + 1;
    events.push({
      inning:      exitInn,
      isTopInning: true,
      category:    "pitching_change",
      description: `${awayStarter.name ?? ctx.awayTeamAbbr + " starter"} exited after ${ip.toFixed(1)} IP — bullpen took over in the ${ordinalInning(exitInn)}.`,
    });
  }

  // ── Pressure pocket hits ──────────────────────────────────────────────
  for (const pocket of pocketResults) {
    if (pocket.outcome === "fired") {
      const nums   = pocket.inningWindow.match(/\d+/g)?.map(Number) ?? [0];
      const midInn = nums[0] ?? 0;
      events.push({
        inning:      midInn,
        isTopInning: false,
        category:    "pressure_pocket_hit",
        description: `Predicted pressure pocket (${pocket.inningWindow}) fired — ${pocket.description}`,
      });
    }
  }

  // Sort by inning, then deduplicate by description, cap at 5
  return events
    .sort((a, b) => a.inning - b.inning)
    .filter((e, idx, arr) => arr.findIndex(x => x.description === e.description) === idx)
    .slice(0, 5);
}

// ─── 5. Carryover Effects ─────────────────────────────────────────────────

/**
 * Generate carryover notes for tomorrow based on today's game.
 * Suppresses entries that don't clear a meaningful threshold.
 *
 * Notes:
 *  bullpen_stress:   3+ relievers used — impact on tomorrow is real
 *  closer_limited:   last reliever in list used 1+ IP (likely closer/setup)
 *  starter_coverage: starter went 7+ IP — bullpen is preserved
 *  bullpen_fresh:    0 or 1 reliever used — full availability carries over
 */
export function buildCarryoverEffects(
  raw: FinalGameRaw,
  ctx: PreviewGameContext
): CarryoverEffect[] {
  const effects: CarryoverEffect[] = [];

  function addTeamEffects(
    pitchers: BoxscorePlayer[],
    side:     "home" | "away",
    abbr:     string
  ) {
    const starter   = extractStarter(pitchers);
    const relievers = extractRelievers(pitchers);
    const starterIP = starter?.pitching?.ipDecimal ?? 0;
    const starterName = starter?.name ?? `${abbr} starter`;
    const reliefIP  = totalReliefIPFn(pitchers);

    // Starter covered deep innings — bullpen preserved
    if (starterIP >= 7.0) {
      effects.push({
        type: "starter_coverage",
        side,
        note: `${starterName} covered ${starterIP.toFixed(1)} IP — ${abbr} bullpen is well-rested entering tomorrow.`,
      });
      return; // If starter went deep, bullpen is fine — no stress note needed
    }

    // Bullpen stress from heavy usage
    if (relievers.length >= 3) {
      effects.push({
        type: "bullpen_stress",
        side,
        note: `${abbr} used ${relievers.length} relievers (${reliefIP.toFixed(1)} IP) — bullpen capacity is reduced for tomorrow.`,
      });
    }

    // Closer/high-leverage arm likely limited: last reliever in list (proxy for closer)
    // and they pitched 1+ IP
    const lastReliever = relievers[relievers.length - 1];
    if (
      lastReliever &&
      (lastReliever.pitching?.ipDecimal ?? 0) >= 1.0 &&
      relievers.length >= 2  // only relevant if they actually needed depth
    ) {
      const name = lastReliever.name ?? `${abbr} closer`;
      effects.push({
        type: "closer_limited",
        side,
        note: `${name} likely limited tomorrow after ${lastReliever.pitching?.ip ?? "1.0"} IP tonight.`,
      });
    }

    // Fresh bullpen: 0 or 1 reliever, minimal IP
    if (relievers.length <= 1 && reliefIP < 1.5) {
      effects.push({
        type: "bullpen_fresh",
        side,
        note: `${abbr} bullpen barely used (${reliefIP.toFixed(1)} IP) — full availability carries into tomorrow.`,
      });
    }
  }

  addTeamEffects(raw.homePitchers ?? [], "home", ctx.homeTeamAbbr);
  addTeamEffects(raw.awayPitchers ?? [], "away", ctx.awayTeamAbbr);

  return effects;
}

// ─── 6. Bullpen Tomorrow Impact ───────────────────────────────────────────

/**
 * Summarize tomorrow-facing bullpen consequences per team.
 *
 * Impact classification:
 *  low:      0–1 relievers used or < 1.5 relief IP
 *  moderate: 2 relievers or 1.5–2.5 relief IP
 *  high:     3+ relievers or > 2.5 relief IP
 */
export function buildBullpenTomorrowImpact(
  pitchers: BoxscorePlayer[],
  abbr:     string
): BullpenTomorrowImpact {
  const relievers   = extractRelievers(pitchers);
  const reliefIP    = totalReliefIPFn(pitchers);
  const starter     = extractStarter(pitchers);
  const starterIP   = starter?.pitching?.ipDecimal ?? 0;

  // If the starter went very deep, tomorrow impact is automatically low
  if (starterIP >= 7.0) {
    return {
      label:             "low",
      explanation:       `${abbr} starter absorbed ${starterIP.toFixed(1)} IP — bullpen is fully rested for tomorrow.`,
      affectedRelievers: [],
    };
  }

  const relieverNames = relievers.map(r => r.name).filter(Boolean) as string[];

  let label: BullpenTomorrowImpactLabel;
  let explanation: string;

  if (relievers.length >= 3 || reliefIP > 2.5) {
    label = "high";
    explanation =
      `${abbr} bullpen had ${relievers.length} arms out for ${reliefIP.toFixed(1)} IP — ` +
      `notable capacity reduction entering tomorrow's game.`;
  } else if (relievers.length >= 2 || (reliefIP >= 1.5 && reliefIP <= 2.5)) {
    label = "moderate";
    explanation =
      `${abbr} used ${relievers.length} reliever${relievers.length > 1 ? "s" : ""} (${reliefIP.toFixed(1)} IP) — ` +
      `some arms may be on a pitch-count watch tomorrow.`;
  } else {
    label = "low";
    explanation =
      relievers.length === 0
        ? `${abbr} starter went the distance or pitched deep — bullpen is fully fresh.`
        : `Minimal bullpen usage (${reliefIP.toFixed(1)} IP) — no meaningful tomorrow impact.`;
  }

  // Only include affected relievers for moderate/high impact
  const affectedRelievers = label !== "low" ? relieverNames : [];

  return { label, explanation, affectedRelievers };
}

// ─── 7. Model Lesson ──────────────────────────────────────────────────────

/**
 * Generate one-sentence model self-evaluation.
 * References the specific thesis component that succeeded or failed.
 * Suppresses when there's nothing meaningful to say.
 */
export function buildModelLesson(
  thesisResult: ThesisResult,
  ctx:          PreviewGameContext,
  pregame:      PregameIntelligence
): string {
  const archetype   = ctx.predictedGameScript?.archetype ?? null;
  const edgeLabel   = ctx.edgeIndicator.leanLabel;
  const confidence  = ctx.edgeIndicator.confidence;
  const leanIsHome  = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId;
  const leanAbbr    = leanIsHome ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;

  switch (thesisResult.result) {
    case "right": {
      if (archetype === "Pitching Duel") {
        return `Pitching duel script validated — both starter archetypes correctly projected low-run environment.`;
      }
      if (edgeLabel === "Strong Lean" || edgeLabel === "Moderate Lean") {
        return `${edgeLabel} for ${leanAbbr} held — edge model correctly identified team quality gap.`;
      }
      return `Pregame thesis validated — lean direction and script aligned with the final result.`;
    }

    case "partly_right": {
      if (thesisResult.brokenBy && thesisResult.brokenBy.length > 0) {
        const breach = thesisResult.brokenBy[0];
        if (breach.includes("margin")) {
          return `${leanAbbr} won but closer than projected — model over-estimated the edge magnitude.`;
        }
        if (breach.includes("script") || breach.includes("duel") || breach.includes("volatile")) {
          return `Lean direction was right but the script diverged — archetype classification may need recalibration.`;
        }
        if (breach.includes("lost by 1")) {
          return `${leanAbbr} lost in a one-run game — execution risk was within the model's variance band.`;
        }
      }
      return `Partial thesis — lean direction had value but execution risk materialized in part.`;
    }

    case "wrong": {
      const starterNote = pregame.awayPitcherShape?.deterioration.status === "danger" ||
                          pregame.homePitcherShape?.deterioration.status === "danger";
      if (starterNote) {
        return `Lean was wrong — starter deterioration risk was flagged but still affected the projected outcome.`;
      }
      if (confidence === "low") {
        return `Low-confidence lean missed — result validates the model's uncertainty flag. Suppress or downweight low-confidence leans.`;
      }
      return `Lean was wrong — ${leanAbbr} edge did not translate. Review thesis inputs (${edgeLabel}) for recalibration.`;
    }
  }
}

// ─── Shared ordinal helper ────────────────────────────────────────────────

function ordinalInning(n: number): string {
  const sfx: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
  const mod = n % 10;
  const s   = n >= 11 && n <= 13 ? "th" : (sfx[mod] ?? "th");
  return `${n}${s}`;
}
