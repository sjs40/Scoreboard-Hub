/**
 * buildLiveState — Full Live State Engine
 *
 * Takes a live game snapshot (LiveGameRaw) plus the pregame context and
 * intelligence, and returns a complete LiveState with all 7 engine components.
 *
 * Data tiers:
 *   Tier 1 (always):   homeScore, awayScore, inning — enables thesis + edge
 *   Tier 2 (rich):     homePitchers, awayPitchers, innings — full engine
 *   Tier 3 (optional): plays — runner/leverage context enrichment
 *
 * Degrades gracefully at each tier — never throws, always returns a valid LiveState.
 *
 * Callers should populate LiveGameRaw using buildLiveGameRaw(boxscore, plays?)
 * from liveStateUtils.ts when a GameBoxscore is available.
 */

import type { PreviewGameContext }  from "@/lib/preview/types";
import type { PregameIntelligence } from "../types/pregame";
import type { ThesisTrackingState } from "../types/pregame";
import type { BoxscorePlayer }      from "@/types";
import type {
  LiveState,
  LiveScoringContext,
  LivePitcherState,
  LiveGameRaw,
} from "../types/liveState";
import type {
  LiveScriptTracker,
  LiveDeteriorationState,
} from "../types/liveEngine";
import {
  assessScriptTracker,
  assessEdgeMovement,
  assessBullpenState,
  findActivePressurePocket,
  assessLiveDeterioration,
  assessLeverageAlert,
  buildNextInningWatchpoint,
  computeRunEnvironment,
  extractStarter,
  ordinalInning,
} from "./liveStateUtils";

// Re-export so callers only need one import
export type { LiveGameRaw };
export { buildLiveGameRaw } from "./liveStateUtils";

// ─── Public entry point ───────────────────────────────────────────────────

/**
 * Build a complete LiveState snapshot from a live game's data.
 *
 * @param raw     Live game data — see LiveGameRaw for tier documentation
 * @param ctx     PreviewGameContext built at game time (pregame context)
 * @param pregame PregameIntelligence built at game time
 * @returns       LiveState — all 7 engine components populated or null-suppressed
 */
export function buildLiveState(
  raw:     LiveGameRaw,
  ctx:     PreviewGameContext,
  pregame: PregameIntelligence
): LiveState {
  const inning    = raw.inning;
  const totalRuns = raw.homeScore + raw.awayScore;

  // ── Scoring context ────────────────────────────────────────────────────
  const leanIsHome = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId;
  const leanScore  = leanIsHome ? raw.homeScore : raw.awayScore;
  const otherScore = leanIsHome ? raw.awayScore : raw.homeScore;

  const leaderStatus: LiveScoringContext["leaderStatus"] =
    leanScore > otherScore ? "ahead"  :
    leanScore < otherScore ? "behind" : "tied";

  // Rough MLB average run environment for run-environment comparison
  const MLB_AVG_RUNS_PER_GAME = 9.2;

  const scoring: LiveScoringContext = {
    homeScore:            raw.homeScore,
    awayScore:            raw.awayScore,
    inning,
    isTopInning:          raw.isTopInning,
    leaderStatus,
    runEnvironmentStatus: computeRunEnvironment(totalRuns, inning, MLB_AVG_RUNS_PER_GAME),
    totalRunsScored:      totalRuns,
  };

  // ── Engine components (order matters — scriptTracker feeds leverageAlert) ──

  // 1. Script tracker
  const scriptTracker = assessScriptTracker(ctx, raw);

  // 2. Edge movement
  const edgeMovement = assessEdgeMovement(ctx, raw);

  // 3. Bullpen states (uses pregame danger meter as freshness context)
  const homeDanger = pregame.homeBullpenBoard?.dangerMeter ?? null;
  const awayDanger = pregame.awayBullpenBoard?.dangerMeter ?? null;

  // Convert danger meter → freshness proxy (100 - danger) for the note
  const homeFreshnessProxy = homeDanger !== null ? 100 - homeDanger : null;
  const awayFreshnessProxy = awayDanger !== null ? 100 - awayDanger : null;

  const homeBullpenState = assessBullpenState(
    raw.homePitchers ?? [],
    ctx.homeTeamId,
    ctx.homeTeamAbbr,
    homeFreshnessProxy
  );
  const awayBullpenState = assessBullpenState(
    raw.awayPitchers ?? [],
    ctx.awayTeamId,
    ctx.awayTeamAbbr,
    awayFreshnessProxy
  );

  // 4. Pressure pocket — which pregame pocket is live/upcoming
  const activePressurePocket = findActivePressurePocket(pregame.pressurePockets, inning);

  // 5. Live deterioration — per-starter in-game stats
  const homeStarterPlayer = extractStarter(raw.homePitchers ?? []);
  const awayStarterPlayer = extractStarter(raw.awayPitchers ?? []);

  const homeDeterioration = assessLiveDeterioration(homeStarterPlayer, raw.homePitcherName);
  const awayDeterioration = assessLiveDeterioration(awayStarterPlayer, raw.awayPitcherName);

  // 6. Pitcher state objects (pregame baseline + live upgrade)
  const homePitcher = buildLivePitcherState(
    homeStarterPlayer,
    raw.homePitcherName,
    raw.homePitchCount,
    homeDeterioration,
    pregame,
    "home"
  );
  const awayPitcher = buildLivePitcherState(
    awayStarterPlayer,
    raw.awayPitcherName,
    raw.awayPitchCount,
    awayDeterioration,
    pregame,
    "away"
  );

  // 7. Leverage alert (only when threshold is met)
  const leverageAlert = assessLeverageAlert(ctx, raw, scriptTracker);

  // 8. Next inning watchpoint
  const nextInningWatchpoint = buildNextInningWatchpoint(
    ctx,
    raw,
    raw.homePitchers ?? [],
    raw.awayPitchers ?? [],
    activePressurePocket
  );

  // 9. Thesis tracking (synthesized from scriptTracker + scoring context)
  const thesisTracking = buildThesisTracking(
    leaderStatus,
    scriptTracker,
    leanScore,
    otherScore,
    inning,
    leanIsHome ? ctx.homeTeamAbbr : ctx.awayTeamAbbr
  );

  // 10. Key events from plays or recentPlays
  const keyEvents = buildKeyEvents(raw, inning);

  return {
    gamePk:               raw.gamePk,
    snapshotAt:           new Date().toISOString(),
    scoring,
    homePitcher,
    awayPitcher,
    thesisTracking,
    keyEvents,
    scriptTracker,
    edgeMovement,
    homeBullpenState,
    awayBullpenState,
    activePressurePocket,
    homeDeterioration,
    awayDeterioration,
    leverageAlert,
    nextInningWatchpoint,
  };
}

// ─── Live pitcher state builder ───────────────────────────────────────────

function buildLivePitcherState(
  player:        BoxscorePlayer | null,
  fallbackName:  string | undefined,
  fallbackPitch: number | undefined,
  liveDet:       LiveDeteriorationState | null,
  pregame:       PregameIntelligence,
  side:          "home" | "away"
): LivePitcherState | null {
  const name = player?.name ?? fallbackName;
  if (!name) return null;

  const pitchCount = player?.pitching?.pitches ?? fallbackPitch ?? 0;
  const ip         = player?.pitching?.ipDecimal ?? 0;
  const er         = player?.pitching?.er        ?? 0;
  const bb         = player?.pitching?.bb        ?? 0;

  // Pull risk classification
  let pullRisk: LivePitcherState["pullRisk"] = "low";

  if (
    pitchCount >= 90 ||
    (ip > 0 && ip <= 4.0 && er >= 3) ||
    liveDet?.status === "pull_soon"
  ) {
    pullRisk = "pull_imminent";
  } else if (
    pitchCount >= 75 ||
    (bb >= 2 && er >= 2) ||
    liveDet?.status === "danger" ||
    liveDet?.status === "slipping"
  ) {
    pullRisk = "elevated";
  }

  // Pregame deterioration as fallback baseline
  const shape     = side === "home" ? pregame.homePitcherShape : pregame.awayPitcherShape;
  const pregameDet = shape?.deterioration ?? {
    status:      "stable" as const,
    triggers:    [],
    explanation: "No pregame data available.",
  };

  return {
    pitcherName:       name,
    currentPitchCount: pitchCount,
    deterioration:     pregameDet,
    liveDeterioration: liveDet,
    pullRisk,
  };
}

// ─── Thesis tracking builder ──────────────────────────────────────────────

function buildThesisTracking(
  leaderStatus:  "ahead" | "behind" | "tied",
  scriptTracker: LiveScriptTracker,
  leanScore:     number,
  otherScore:    number,
  inning:        number,
  leanAbbr:      string
): ThesisTrackingState {
  // If the script is already broken, thesis follows
  if (scriptTracker.status === "broken") {
    return {
      status:      "broken",
      explanation: scriptTracker.explanation,
      triggers:    scriptTracker.reasons,
    };
  }

  if (leaderStatus === "ahead") {
    const lead = leanScore - otherScore;
    return {
      status:      "on_track",
      explanation: `${leanAbbr} leads by ${lead} in the ${ordinalInning(inning)} — thesis is tracking.`,
      triggers:    [],
    };
  }

  if (leaderStatus === "behind") {
    const deficit = otherScore - leanScore;
    return {
      status:      "under_pressure",
      explanation: `${leanAbbr} trails by ${deficit} in the ${ordinalInning(inning)} — thesis under pressure.`,
      triggers:    [`${leanAbbr} down ${deficit}`],
    };
  }

  // Tied
  return {
    status:      "on_track",
    explanation: `Game is tied in the ${ordinalInning(inning)} — thesis remains open.`,
    triggers:    [],
  };
}

// ─── Key events builder ───────────────────────────────────────────────────

function buildKeyEvents(raw: LiveGameRaw, inning: number): string[] {
  const events: string[] = [];

  // From structured plays — only scoring plays in the last 3 innings
  if (raw.plays && raw.plays.length > 0) {
    const recent = raw.plays
      .filter(p => p.about.isScoringPlay && p.about.inning >= Math.max(1, inning - 2))
      .slice(-4);

    for (const play of recent) {
      const desc = play.result.description;
      if (desc && !events.includes(desc)) {
        events.push(desc.length > 80 ? desc.slice(0, 77) + "…" : desc);
      }
    }
  }

  // From recentPlays (simple description strings — fallback / supplement)
  if (raw.recentPlays && raw.recentPlays.length > 0) {
    for (const desc of raw.recentPlays.slice(-3)) {
      if (!events.includes(desc)) events.push(desc);
    }
  }

  return events.slice(-5);
}
