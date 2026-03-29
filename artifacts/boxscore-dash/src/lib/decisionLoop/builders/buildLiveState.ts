/**
 * buildLiveState  — STUB
 *
 * Signature and types are locked; implementation is deferred to the Live State
 * Engine prompt.  Import this function now to wire it into live game components
 * without needing to wait for the full implementation.
 *
 * Inputs needed (not yet sourced):
 *  - Live play-by-play feed from MLB Stats API /game/{gamePk}/playByPlay
 *  - Current pitch count per pitcher from /game/{gamePk}/linescore
 *  - ThesisTrackingState baseline from the pregame build
 *  - List of predicted PressurePockets to check against current inning
 *
 * The stub returns a placeholder LiveState so callers compile cleanly.
 */

import type { PreviewGameContext }    from "@/lib/preview/types";
import type { PregameIntelligence }   from "../types/pregame";
import type {
  LiveState,
  LiveScoringContext,
  LivePitcherState,
} from "../types/liveState";

// ─── Minimal live game data that callers will pass once sourced ───────────

export interface LiveGameRaw {
  gamePk:       number;
  homeScore:    number;
  awayScore:    number;
  inning:       number;
  isTopInning:  boolean;

  /** Current pitcher on the mound for each team */
  homePitcherName?:  string;
  awayPitcherName?:  string;
  homePitchCount?:   number;
  awayPitchCount?:   number;

  /** Most recent play descriptions from the play-by-play feed */
  recentPlays?:  string[];
}

// ─── Public stub entry point ──────────────────────────────────────────────

/**
 * @param raw        Live game data from the MLB Stats API (in-progress)
 * @param ctx        PreviewGameContext built at game time
 * @param pregame    PregameIntelligence built at game time
 * @returns          LiveState snapshot — stub implementation until Live State
 *                   Engine is integrated
 */
export function buildLiveState(
  raw:     LiveGameRaw,
  ctx:     PreviewGameContext,
  pregame: PregameIntelligence
): LiveState {
  // ── Scoring context ──────────────────────────────────────────────────
  const leanTeamIsHome = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId;
  const leanTeamScore  = leanTeamIsHome ? raw.homeScore : raw.awayScore;
  const otherScore     = leanTeamIsHome ? raw.awayScore : raw.homeScore;

  const leaderStatus: LiveScoringContext["leaderStatus"] =
    leanTeamScore > otherScore ? "ahead"  :
    leanTeamScore < otherScore ? "behind" : "tied";

  const scoring: LiveScoringContext = {
    homeScore:           raw.homeScore,
    awayScore:           raw.awayScore,
    inning:              raw.inning,
    isTopInning:         raw.isTopInning,
    leaderStatus,
    runEnvironmentStatus: "tracking", // TODO: compare pace to projected total
  };

  // ── Pitcher states (stub — pull risk logic TBD) ──────────────────────
  const homePitcher: LivePitcherState | null = raw.homePitcherName
    ? {
        pitcherName:    raw.homePitcherName,
        currentPitchCount: raw.homePitchCount ?? 0,
        deterioration:  pregame.homePitcherShape?.deterioration ?? {
          status: "stable", triggers: [], explanation: "No pregame data.",
        },
        pullRisk: "low", // TODO: elevate from pitch count + base traffic signals
      }
    : null;

  const awayPitcher: LivePitcherState | null = raw.awayPitcherName
    ? {
        pitcherName:    raw.awayPitcherName,
        currentPitchCount: raw.awayPitchCount ?? 0,
        deterioration:  pregame.awayPitcherShape?.deterioration ?? {
          status: "stable", triggers: [], explanation: "No pregame data.",
        },
        pullRisk: "low",
      }
    : null;

  // ── Thesis tracking (stub — detailed heuristics TBD) ─────────────────
  const thesisTracking = assessThesisTracking(leaderStatus, raw, ctx);

  return {
    gamePk:      raw.gamePk,
    snapshotAt:  new Date().toISOString(),
    scoring,
    homePitcher,
    awayPitcher,
    thesisTracking,
    keyEvents:   raw.recentPlays ?? [],
  };
}

// ─── Thesis tracking placeholder logic ───────────────────────────────────

function assessThesisTracking(
  leaderStatus: "ahead" | "behind" | "tied",
  raw:          LiveGameRaw,
  ctx:          PreviewGameContext
): LiveState["thesisTracking"] {
  const leanAbbr = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId
    ? ctx.homeTeamAbbr
    : ctx.awayTeamAbbr;

  if (leaderStatus === "ahead") {
    return {
      status:      "on_track",
      explanation: `${leanAbbr} is currently leading — model thesis is tracking.`,
      triggers:    [],
    };
  }

  if (leaderStatus === "behind") {
    const leanScore  = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId
      ? raw.homeScore : raw.awayScore;
    const otherScore = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId
      ? raw.awayScore : raw.homeScore;
    const deficit    = otherScore - leanScore;

    if (deficit >= 3) {
      return {
        status:      "broken",
        explanation: `${leanAbbr} trails by ${deficit} — pregame thesis is broken.`,
        triggers:    [`${leanAbbr} down ${deficit} runs`],
      };
    }

    return {
      status:      "under_pressure",
      explanation: `${leanAbbr} trails slightly — thesis is under pressure but recoverable.`,
      triggers:    [`${leanAbbr} trailing`],
    };
  }

  return {
    status:      "on_track",
    explanation: `Game is tied — thesis remains open.`,
    triggers:    [],
  };
}
