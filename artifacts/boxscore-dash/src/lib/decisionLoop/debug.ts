/**
 * Decision Loop — Debug / Validation Logger
 *
 * Call debugDecisionLoop(contexts) with today's PreviewGameContext array to
 * log the full decision loop output for the first N games in the browser
 * console using collapsible console.group() sections.
 *
 * This is intentionally NOT imported by production components — add it to a
 * development hook or call it directly in the browser console via:
 *
 *   import { debugDecisionLoop } from "@/lib/decisionLoop/debug";
 *
 * Usage:
 *   const results = debugDecisionLoop(contexts, 3);  // logs first 3 games
 */

import type { PreviewGameContext } from "@/lib/preview/types";
import type { PregameIntelligence } from "./types/pregame";
import type { LiveState }           from "./types/liveState";
import type { LiveGameRaw }         from "./types/liveState";
import type { OutcomeReview }       from "./types/outcomeReview";
import type { FinalGameRaw }        from "./builders/buildOutcomeReview";
import { buildPregameIntelligence } from "./builders/buildPregameIntelligence";
import { buildDailyFrontDoor }      from "./builders/buildDailyFrontDoor";
import { buildLiveState }           from "./builders/buildLiveState";
import { buildOutcomeReview }       from "./builders/buildOutcomeReview";

// ─── Main debug entry point ────────────────────────────────────────────────

/**
 * Builds and logs PregameIntelligence for up to `limit` games.
 * Also logs the DailyFrontDoor board for the full slate.
 *
 * @returns the array of PregameIntelligence objects built (useful for testing)
 */
export function debugDecisionLoop(
  contexts:        PreviewGameContext[],
  limit            = 3,
  favoriteTeamIds: number[] = []
): PregameIntelligence[] {
  const results: PregameIntelligence[] = [];

  console.group(
    `%c[BoxScore] Decision Loop Debug — ${contexts.length} game(s), logging first ${Math.min(limit, contexts.length)}`,
    "color: #60a5fa; font-weight: bold"
  );

  // ── Daily front door ─────────────────────────────────────────────────────
  const frontDoor = buildDailyFrontDoor(contexts, favoriteTeamIds);
  console.group("%c🏟  Tonight's Board", "color: #facc15; font-weight: bold");
  if (frontDoor.boardItems.length === 0) {
    console.log("(slate too small or no signals cleared threshold)");
  } else {
    frontDoor.boardItems.forEach(item => {
      console.log(`[${item.category}] ${item.title}`);
      console.log(`  ${item.explanation}`);
    });
  }
  console.groupEnd();

  if (favoriteTeamIds.length > 0) {
    console.group("%c⭐ Favorite Team Briefs", "color: #a78bfa; font-weight: bold");
    frontDoor.favoriteTeamBriefs.forEach(brief => {
      console.group(`${brief.opponent} — confidence: ${brief.confidence}`);
      console.log("Thesis:      ", brief.thesis);
      console.log("Biggest Risk:", brief.biggestRisk);
      console.log("Bullpen:     ", brief.bullpenStatus);
      console.log("Key Matchup: ", brief.keyMatchup || "(none)");
      console.groupEnd();
    });
    if (frontDoor.favoriteTeamBriefs.length === 0) {
      console.log("(no favorites playing today)");
    }
    console.groupEnd();
  }

  if (frontDoor.watchlistItems.length > 0) {
    console.group("%c👁  Watchlist", "color: #34d399; font-weight: bold");
    frontDoor.watchlistItems.forEach(w => {
      console.log(`[${w.type}] ${w.label} — ${w.reason}`);
    });
    console.groupEnd();
  }

  // ── Per-game pregame intelligence ────────────────────────────────────────
  for (const ctx of contexts.slice(0, limit)) {
    const intel = buildPregameIntelligence(ctx);
    results.push(intel);

    const gameLabel =
      `${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}  ${ctx.gameTime}`;

    console.group(`%c⚾ ${gameLabel}`, "color: #f9a8d4; font-weight: bold");

    // Thesis
    console.group("📋 Pregame Thesis");
    console.log("Core:       ", intel.thesis.coreThesis);
    console.log("Breaks if:  ", intel.thesis.whatBreaksIt);
    console.log("Watch early:", intel.thesis.whatToWatchEarly);
    console.log("Confidence: ", intel.thesis.confidence);
    console.log("Drivers:    ", intel.thesis.driverTags.join(" · ") || "(none)");
    console.groupEnd();

    // Swing points
    console.group("⚡ Swing Points");
    if (intel.swingPoints.length === 0) {
      console.log("(no swing points generated)");
    } else {
      intel.swingPoints.forEach((sp, i) => {
        console.log(
          `${i + 1}. [${sp.direction}] ${sp.condition} → ${sp.impact}`
        );
      });
    }
    console.groupEnd();

    // Bullpen boards
    logBullpenBoard(ctx.homeTeamAbbr, intel.homeBullpenBoard);
    logBullpenBoard(ctx.awayTeamAbbr, intel.awayBullpenBoard);

    // Lineup fragility
    logLineupFragility(ctx.homeTeamAbbr, intel.homeLineupFragility);
    logLineupFragility(ctx.awayTeamAbbr, intel.awayLineupFragility);

    // Pressure pockets
    console.group("⏰ Pressure Pockets");
    if (intel.pressurePockets.length === 0) {
      console.log("(no elevated pressure pockets detected)");
    } else {
      intel.pressurePockets.forEach(p =>
        console.log(`${p.inningWindow} [${p.confidence}]: ${p.explanation}`)
      );
    }
    console.groupEnd();

    // Pitcher archetypes and vulnerabilities
    logPitcherShape(ctx.homeTeamAbbr, intel.homePitcherShape);
    logPitcherShape(ctx.awayTeamAbbr, intel.awayPitcherShape);

    console.groupEnd(); // game
  }

  console.groupEnd(); // outer

  return results;
}

// ─── Live State Debug ─────────────────────────────────────────────────────

/**
 * Debug a single live game snapshot against its pregame context.
 * Logs all 7 engine components in collapsible console groups.
 *
 * Usage (browser console):
 *   import { debugLiveState } from "@/lib/decisionLoop/debug";
 *   debugLiveState(raw, ctx, pregame);
 */
export function debugLiveState(
  raw:     LiveGameRaw,
  ctx:     PreviewGameContext,
  pregame: PregameIntelligence
): LiveState {
  const state = buildLiveState(raw, ctx, pregame);
  const label = `${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr} — inning ${raw.inning}`;

  console.group(
    `%c[BoxScore] Live State Debug — ${label}`,
    "color: #f87171; font-weight: bold"
  );

  // Scoring context
  console.group("%c📊 Scoring", "color: #60a5fa");
  console.log(`Score:  ${raw.awayScore}–${raw.homeScore}`);
  console.log(`Inning: ${raw.inning} (${raw.isTopInning ? "top" : "bot"})`);
  console.log(`Leader status: ${state.scoring.leaderStatus}`);
  console.log(`Run environment: ${state.scoring.runEnvironmentStatus}`);
  console.groupEnd();

  // 1. Script tracker
  console.group("%c📋 Script Tracker", "color: #a78bfa");
  console.log(`Status:      ${state.scriptTracker.status}`);
  console.log(`Explanation: ${state.scriptTracker.explanation}`);
  if (state.scriptTracker.reasons.length > 0) {
    console.log(`Reasons:     ${state.scriptTracker.reasons.join(" | ")}`);
  }
  console.groupEnd();

  // 2. Edge movement
  console.group("%c📈 Edge Movement", "color: #34d399");
  console.log(`Current lean:  ${state.edgeMovement.currentLeanAbbr}`);
  console.log(`Direction:     ${state.edgeMovement.direction}`);
  console.log(`Live prob:     ${state.edgeMovement.estimatedLiveProb}% (shift: ${state.edgeMovement.probShift > 0 ? "+" : ""}${state.edgeMovement.probShift}pts)`);
  console.log(`Explanation:   ${state.edgeMovement.explanation}`);
  console.groupEnd();

  // 3. Bullpen states
  logLiveBullpen(ctx.homeTeamAbbr, state.homeBullpenState);
  logLiveBullpen(ctx.awayTeamAbbr, state.awayBullpenState);

  // 4. Pressure pocket
  console.group("%c⏰ Pressure Pocket", "color: #fbbf24");
  if (state.activePressurePocket) {
    const p = state.activePressurePocket;
    console.log(`Timing:      ${p.timing} — ${p.inningRef}`);
    console.log(`Description: ${p.description}`);
    console.log(`Explanation: ${p.explanation}`);
    console.log(`Confidence:  ${p.confidence}`);
  } else {
    console.log("(no active/upcoming pressure pocket)");
  }
  console.groupEnd();

  // 5. Deterioration
  logLiveDeterioration(ctx.homeTeamAbbr, state.homeDeterioration);
  logLiveDeterioration(ctx.awayTeamAbbr, state.awayDeterioration);

  // 6. Leverage alert
  console.group("%c⚡ Leverage Alert", "color: #f97316");
  if (state.leverageAlert) {
    const la = state.leverageAlert;
    console.log(`Type:        ${la.type}`);
    console.log(`Headline:    ${la.headline}`);
    console.log(`Urgency:     ${la.urgency}`);
    console.log(`Explanation: ${la.explanation}`);
  } else {
    console.log("(no alert — threshold not reached)");
  }
  console.groupEnd();

  // 7. Next inning watchpoint
  console.group("%c👁  Next Inning Watchpoint", "color: #e879f9");
  if (state.nextInningWatchpoint) {
    console.log(`Trigger: ${state.nextInningWatchpoint.trigger}`);
    console.log(`Note:    ${state.nextInningWatchpoint.note}`);
  } else {
    console.log("(no watchpoint — nothing meaningful for next inning)");
  }
  console.groupEnd();

  // Thesis tracking
  console.group("%c📋 Thesis Tracking", "color: #f9a8d4");
  console.log(`Status:      ${state.thesisTracking.status}`);
  console.log(`Explanation: ${state.thesisTracking.explanation}`);
  console.groupEnd();

  // Key events
  if (state.keyEvents.length > 0) {
    console.group("%c🎬 Key Events", "color: #94a3b8");
    state.keyEvents.forEach(e => console.log(`  • ${e}`));
    console.groupEnd();
  }

  console.groupEnd(); // outer

  return state;
}

// ─── Section helpers ───────────────────────────────────────────────────────

function logBullpenBoard(abbr: string, board: PregameIntelligence["homeBullpenBoard"]) {
  if (!board) {
    console.log(`🔥 ${abbr} Bullpen: (no data)`);
    return;
  }
  console.group(`🔥 ${abbr} Bullpen — ${board.overallStatus.toUpperCase()}`);
  console.log("Danger meter:", `${board.dangerMeter}/100`);
  console.log("Summary:     ", board.summary);
  if (board.leverageLadder.length > 0) {
    console.log("Leverage ladder:", board.leverageLadder.map(r => r.pitcherName).join(" → "));
  } else {
    console.log("Leverage ladder: (pending per-reliever data integration)");
  }
  console.groupEnd();
}

function logLineupFragility(abbr: string, fragility: PregameIntelligence["homeLineupFragility"]) {
  if (!fragility) {
    console.log(`📊 ${abbr} Lineup: (no data)`);
    return;
  }
  console.group(`📊 ${abbr} Lineup — ${fragility.label.replace(/_/g, " ")}`);
  console.log("Concentration score:", `${fragility.concentrationScore}/100`);
  console.log("Data source:        ", fragility.dataSource);
  console.log("Note:               ", fragility.explanation);
  console.groupEnd();
}

function logLiveBullpen(abbr: string, bs: LiveState["homeBullpenState"]) {
  console.group(`🔥 ${abbr} Bullpen (live) — ${bs.status.toUpperCase()}`);
  console.log(`Relievers used:  ${bs.relieversUsed} (${bs.totalReliefIP.toFixed(1)} IP)`);
  console.log(`Danger arms:     ${bs.dangerArmsUsed ? "YES" : "no"}`);
  console.log(`Change since pregame: ${bs.changeFromPregame}`);
  console.log(`Summary: ${bs.summary}`);
  console.groupEnd();
}

function logLiveDeterioration(
  abbr: string,
  det: LiveState["homeDeterioration"]
) {
  if (!det) {
    console.log(`🌡  ${abbr} Deterioration: (no pitch data)`);
    return;
  }
  console.group(`🌡  ${abbr} Deterioration — ${det.status.toUpperCase()}`);
  console.log(`Pitcher:     ${det.pitcherName}`);
  console.log(`Pitches:     ${det.pitchCount}`);
  if (det.strikeRate !== null) console.log(`Strike%:     ${Math.round(det.strikeRate * 100)}%`);
  if (det.whipProxy  !== null) console.log(`WHIP proxy:  ${det.whipProxy.toFixed(2)}`);
  if (det.eraProxy   !== null) console.log(`ERA proxy:   ${det.eraProxy.toFixed(2)}`);
  if (det.triggers.length > 0) console.log(`Triggers:    ${det.triggers.join(" | ")}`);
  console.log(`Explanation: ${det.explanation}`);
  console.groupEnd();
}

function logPitcherShape(abbr: string, shape: PregameIntelligence["homePitcherShape"]) {
  if (!shape) {
    console.log(`🤌 ${abbr} Pitcher: TBD`);
    return;
  }
  console.group(`🤌 ${abbr}: ${shape.pitcherName}`);
  console.log(
    "Archetype:    ",
    shape.archetype.label.replace(/_/g, " "),
    "—",
    shape.archetype.explanation
  );
  if (shape.vulnerability) {
    console.log(
      "Vulnerability:",
      `[${shape.vulnerability.confidence}]`,
      shape.vulnerability.title,
      "—",
      shape.vulnerability.explanation
    );
  } else {
    console.log("Vulnerability: (none above threshold)");
  }
  console.log(
    "Deterioration:",
    shape.deterioration.status,
    "—",
    shape.deterioration.explanation
  );
  console.groupEnd();
}

// ─── Outcome Review Debug ─────────────────────────────────────────────────

/**
 * Build and log the full Outcome Review for a completed game.
 *
 * Usage (browser console):
 *   import { debugOutcomeReview } from "@/lib/decisionLoop/debug";
 *   debugOutcomeReview(raw, ctx, pregame);
 *
 * For at least 3 games, call in sequence with different scenarios:
 *   debugOutcomeReview(winRaw, winCtx, winPregame);   // lean team won, script held
 *   debugOutcomeReview(wrongRaw, wrongCtx, wrongPregame); // lean team lost
 *   debugOutcomeReview(partlyRaw, partlyCtx, partlyPregame); // direction right, script wrong
 */
export function debugOutcomeReview(
  raw:     FinalGameRaw,
  ctx:     PreviewGameContext,
  pregame: PregameIntelligence
): OutcomeReview {
  const review = buildOutcomeReview(raw, ctx, pregame);
  const matchup = `${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}  (${raw.awayScore}–${raw.homeScore})`;

  const resultColor: Record<string, string> = {
    right:       "#4ade80",
    partly_right:"#facc15",
    wrong:       "#f87171",
  };
  const col = resultColor[review.thesisResult.result] ?? "#94a3b8";

  console.group(
    `%c[BoxScore] Outcome Review — ${matchup}`,
    "color: #f9a8d4; font-weight: bold"
  );

  // ── 1. Thesis result ───────────────────────────────────────────────────
  console.group(
    `%c📋 Thesis Result: ${review.thesisResult.result.toUpperCase().replace("_", " ")}`,
    `color: ${col}; font-weight: bold`
  );
  console.log("Explanation:", review.thesisResult.explanation);
  if (review.thesisResult.brokenBy && review.thesisResult.brokenBy.length > 0) {
    console.log("Broken by:  ", review.thesisResult.brokenBy.join(" | "));
  }
  console.groupEnd();

  // ── 2. What changed ────────────────────────────────────────────────────
  console.group("%c🔀 What Changed", "color: #fbbf24; font-weight: bold");
  if (review.whatChanged.bullets.length === 0) {
    console.log("(game played out largely as projected — no significant divergence)");
  } else {
    review.whatChanged.bullets.forEach((b, i) => console.log(`${i + 1}. ${b}`));
  }
  console.groupEnd();

  // ── 3. Pressure pockets ────────────────────────────────────────────────
  console.group("%c⏰ Pressure Pocket Evaluation", "color: #a78bfa; font-weight: bold");
  if (review.pressurePocketResults.length === 0) {
    console.log("(no pressure pockets were predicted pregame)");
  } else {
    review.pressurePocketResults.forEach(p => {
      const icon = p.outcome === "fired" ? "✅" : "⬜";
      console.log(`${icon} ${p.inningWindow}: ${p.description}`);
    });
  }
  console.groupEnd();

  // ── 4. Key events ──────────────────────────────────────────────────────
  console.group("%c🎬 Key Events", "color: #60a5fa; font-weight: bold");
  if (review.keyEvents.length === 0) {
    console.log("(no Tier-2 data — inning-level events unavailable)");
  } else {
    review.keyEvents.forEach(e => {
      console.log(
        `  [${e.category}] Inn ${e.inning} (${e.isTopInning ? "top" : "bot"}): ${e.description}`
      );
    });
  }
  console.groupEnd();

  // ── 5. Carryover effects ───────────────────────────────────────────────
  console.group("%c🔁 Carryover Effects for Tomorrow", "color: #34d399; font-weight: bold");
  if (review.carryoverEffects.length === 0) {
    console.log("(no significant carryover signals detected)");
  } else {
    review.carryoverEffects.forEach(e => {
      console.log(`[${e.type}] (${e.side.toUpperCase()}) ${e.note}`);
    });
  }
  console.groupEnd();

  // ── 6. Bullpen tomorrow impact ─────────────────────────────────────────
  const impactColor: Record<string, string> = {
    low:      "#4ade80",
    moderate: "#facc15",
    high:     "#f87171",
  };
  const logBullpenTomorrow = (label: string, bp: OutcomeReview["homeBullpenTomorrow"]) => {
    const c = impactColor[bp.label] ?? "#94a3b8";
    console.group(`%c🔥 ${label} Bullpen Tomorrow — ${bp.label.toUpperCase()}`, `color: ${c}`);
    console.log("Explanation:", bp.explanation);
    if (bp.affectedRelievers.length > 0) {
      console.log("Affected:   ", bp.affectedRelievers.join(", "));
    }
    console.groupEnd();
  };
  logBullpenTomorrow(ctx.homeTeamAbbr, review.homeBullpenTomorrow);
  logBullpenTomorrow(ctx.awayTeamAbbr, review.awayBullpenTomorrow);

  // ── 7. Model lesson ────────────────────────────────────────────────────
  console.group("%c🧠 Model Lesson", "color: #e879f9; font-weight: bold");
  console.log(review.modelLesson);
  console.groupEnd();

  console.groupEnd(); // outer

  return review;
}
