/**
 * useWatchlist
 *
 * localStorage-backed watchlist for teams, pitchers, and game types.
 * Generates WatchlistItem highlights for tonight's slate based on the
 * user's configuration.
 *
 * The watchlist is additive on top of the Favorites system (which tracks
 * starred teams for the Favorites tab).  The watchlist is intended for
 * more specific situational interest: "alert me when there's a pitching
 * duel" or "flag games with a bullpen mismatch."
 *
 * localStorage key: "boxscore_watchlist_v1"
 *
 * Usage:
 *   const { state, toggleTeam, toggleGameType, getHighlights } = useWatchlist();
 */

import { useState, useCallback } from "react";
import type { PreviewGameContext }  from "@/lib/preview/types";
import type { WatchlistItem }       from "@/lib/decisionLoop/types/frontDoor";

// ─── Watchlist state type ─────────────────────────────────────────────────

export type WatchlistGameType =
  | "pitching_duel"
  | "volatile"
  | "bullpen_mismatch"
  | "upset_watch"
  | "strong_lean";

export interface WatchlistState {
  /** MLB team IDs the user wants situational alerts for */
  teams: number[];
  /**
   * Pitcher names (lower-case) the user is tracking tonight.
   * Stored by name (not ID) since IDs are not always stable for new players.
   */
  pitchers: string[];
  /** Game situation types the user wants to see highlighted */
  gameTypes: WatchlistGameType[];
}

const WATCHLIST_KEY     = "boxscore_watchlist_v1";
const DEFAULT_WATCHLIST: WatchlistState = { teams: [], pitchers: [], gameTypes: [] };

// ─── Hook ─────────────────────────────────────────────────────────────────

export function useWatchlist() {
  const [state, setState] = useState<WatchlistState>(() => loadWatchlist());

  // ── Persistence helper ──────────────────────────────────────────────────
  const persist = useCallback((next: WatchlistState) => {
    setState(next);
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
    } catch { /* quota exceeded or private mode — silent fail */ }
  }, []);

  // ── Team controls ───────────────────────────────────────────────────────
  const toggleTeam = useCallback((teamId: number) => {
    persist({
      ...state,
      teams: state.teams.includes(teamId)
        ? state.teams.filter(id => id !== teamId)
        : [...state.teams, teamId],
    });
  }, [state, persist]);

  const isTeamWatched = useCallback(
    (teamId: number) => state.teams.includes(teamId),
    [state.teams]
  );

  // ── Game type controls ──────────────────────────────────────────────────
  const toggleGameType = useCallback((type: WatchlistGameType) => {
    persist({
      ...state,
      gameTypes: state.gameTypes.includes(type)
        ? state.gameTypes.filter(t => t !== type)
        : [...state.gameTypes, type],
    });
  }, [state, persist]);

  const isGameTypeWatched = useCallback(
    (type: WatchlistGameType) => state.gameTypes.includes(type),
    [state.gameTypes]
  );

  // ── Pitcher controls ────────────────────────────────────────────────────
  const togglePitcher = useCallback((name: string) => {
    const key = name.toLowerCase();
    persist({
      ...state,
      pitchers: state.pitchers.includes(key)
        ? state.pitchers.filter(p => p !== key)
        : [...state.pitchers, key],
    });
  }, [state, persist]);

  const isPitcherWatched = useCallback(
    (name: string) => state.pitchers.includes(name.toLowerCase()),
    [state.pitchers]
  );

  // ── Highlight generator ─────────────────────────────────────────────────
  /**
   * Returns WatchlistItem highlights for tonight's games that match
   * the current watchlist configuration.  Results are deduped and ordered
   * by specificity: team matches first, then pitchers, then game types.
   */
  const getHighlights = useCallback(
    (contexts: PreviewGameContext[]): WatchlistItem[] => {
      const items: WatchlistItem[] = [];
      const seen = new Set<string>();

      // ── Team matches ────────────────────────────────────────────────────
      for (const ctx of contexts) {
        const matchHome = state.teams.includes(ctx.homeTeamId);
        const matchAway = state.teams.includes(ctx.awayTeamId);
        if (!matchHome && !matchAway) continue;

        const teamAbbr  = matchHome ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;
        const dedupeKey = `team:${ctx.gamePk}:${teamAbbr}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        const script = ctx.predictedGameScript?.archetype ?? "game";
        items.push({
          type:   "team",
          label:  teamAbbr,
          reason: `Watchlisted team in tonight's ${script} — ${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}, ${ctx.gameTime}.`,
        });
      }

      // ── Pitcher matches ─────────────────────────────────────────────────
      for (const ctx of contexts) {
        const homeP = ctx.homeProbablePitcher;
        const awayP = ctx.awayProbablePitcher;

        for (const p of [homeP, awayP]) {
          if (!p || p.dataSource === "missing") continue;
          if (!isPitcherWatched(p.fullName)) continue;

          const dedupeKey = `pitcher:${ctx.gamePk}:${p.fullName}`;
          if (seen.has(dedupeKey)) continue;
          seen.add(dedupeKey);

          const eraStr = p.era != null ? ` (${p.era.toFixed(2)} ERA)` : "";
          items.push({
            type:   "pitcher",
            label:  p.fullName,
            reason: `Watchlisted pitcher starting tonight${eraStr} — ${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}, ${ctx.gameTime}.`,
          });
        }
      }

      // ── Game type matches ───────────────────────────────────────────────
      for (const ctx of contexts) {
        const archetype = ctx.predictedGameScript?.archetype;

        if (
          state.gameTypes.includes("pitching_duel")
          && archetype === "Pitching Duel"
        ) {
          const key = `gt:duel:${ctx.gamePk}`;
          if (!seen.has(key)) {
            seen.add(key);
            items.push({
              type:   "game_type",
              label:  `Pitching Duel: ${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}`,
              reason: `Both starters project as capable arms — low-scoring, high-strikeout game expected.`,
            });
          }
        }

        if (
          state.gameTypes.includes("volatile")
          && archetype === "Volatile Scoring Spot"
        ) {
          const key = `gt:vol:${ctx.gamePk}`;
          if (!seen.has(key)) {
            seen.add(key);
            items.push({
              type:   "game_type",
              label:  `High-Run Spot: ${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}`,
              reason: `One or both starters project for early command issues — elevated run environment expected.`,
            });
          }
        }

        if (
          state.gameTypes.includes("bullpen_mismatch")
          && ctx.bullpenDifferential
        ) {
          const { homeBullpen, awayBullpen } = ctx.bullpenDifferential;
          const gap = Math.abs(homeBullpen.freshnessScore - awayBullpen.freshnessScore);
          if (gap >= 20) {
            const key = `gt:bp:${ctx.gamePk}`;
            if (!seen.has(key)) {
              seen.add(key);
              const tiredAbbr =
                homeBullpen.freshnessScore < awayBullpen.freshnessScore
                  ? ctx.homeTeamAbbr
                  : ctx.awayTeamAbbr;
              items.push({
                type:   "bullpen_spot",
                label:  `BP Mismatch: ${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}`,
                reason: `${tiredAbbr}'s bullpen enters the game significantly less rested (${gap}-point freshness gap).`,
              });
            }
          }
        }

        if (
          state.gameTypes.includes("upset_watch")
          && archetype === "Upset Watch"
        ) {
          const key = `gt:upset:${ctx.gamePk}`;
          if (!seen.has(key)) {
            seen.add(key);
            const leanAbbr =
              ctx.edgeIndicator.leanTeamId === ctx.homeTeamId
                ? ctx.homeTeamAbbr
                : ctx.awayTeamAbbr;
            const undogAbbr = leanAbbr === ctx.homeTeamAbbr ? ctx.awayTeamAbbr : ctx.homeTeamAbbr;
            items.push({
              type:   "team",
              label:  `Upset Alert: ${undogAbbr}`,
              reason: `Low-confidence game — ${undogAbbr} has a genuine opening against paper-favorite ${leanAbbr}.`,
            });
          }
        }

        if (
          state.gameTypes.includes("strong_lean")
          && ctx.edgeIndicator.edgeScore >= 10
          && ctx.projection.confidence !== "low"
        ) {
          const key = `gt:lean:${ctx.gamePk}`;
          if (!seen.has(key)) {
            seen.add(key);
            const leanAbbr =
              ctx.edgeIndicator.leanTeamId === ctx.homeTeamId
                ? ctx.homeTeamAbbr
                : ctx.awayTeamAbbr;
            items.push({
              type:   "game_type",
              label:  `Strong Lean: ${leanAbbr} in ${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}`,
              reason: `${ctx.edgeIndicator.leanLabel} with ${ctx.projection.confidence} confidence — model's clearest directional signal tonight.`,
            });
          }
        }
      }

      return items;
    },
    [state, isPitcherWatched]
  );

  return {
    state,
    toggleTeam,
    isTeamWatched,
    toggleGameType,
    isGameTypeWatched,
    togglePitcher,
    isPitcherWatched,
    getHighlights,
  };
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function loadWatchlist(): WatchlistState {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    return raw ? (JSON.parse(raw) as WatchlistState) : DEFAULT_WATCHLIST;
  } catch {
    return DEFAULT_WATCHLIST;
  }
}
