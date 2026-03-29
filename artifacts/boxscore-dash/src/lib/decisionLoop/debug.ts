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
import { buildPregameIntelligence }  from "./builders/buildPregameIntelligence";
import { buildDailyFrontDoor }       from "./builders/buildDailyFrontDoor";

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
