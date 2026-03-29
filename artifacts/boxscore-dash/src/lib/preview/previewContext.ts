/**
 * preview/previewContext.ts
 *
 * Assembles PreviewGameContext objects by combining data from:
 *   1. Scheduled games fetch (probable pitchers, teams, venue)
 *   2. Season records fetch (run differential, games played)
 *   3. Recent form fetch (L10 run diff, runs scored/allowed)
 *   4. Starter stats fetch + scoring (per probable pitcher)
 *   5. Bullpen stats + game results fetch + scoring (per team)
 *
 * This is the main entry point for the preview model.
 *
 * FETCH STRATEGY:
 *   - Layer 1 (shared data): schedule + standings + recent form — parallel, one call each
 *   - Layer 2 (per-game data): starters and bullpens are fetched in parallel
 *     per game after layer 1 resolves. Each game fires 4 concurrent fetches:
 *     home starter, away starter, home bullpen, away bullpen.
 *   - All failures handled gracefully via try/catch in the leaf fetchers.
 *     A total failure in any per-game fetch yields null for that component,
 *     never propagating an error to the whole slate.
 */

import {
  fetchScheduledGamesRaw,
  fetchSeasonRecords,
  fetchRecentFormSafe,
  formatPreviewGameTime,
} from "./fetch";
import { buildTrueTeamStrength } from "./trueTeamStrength";
import { fetchAndScoreStarter, computeStarterAdvantage } from "./starters";
import { fetchAndScoreBullpen, computeBullpenDifferential } from "./bullpen";
import { buildGameProjection, buildModelFairOdds, buildEdgeIndicator } from "./projection";
import { buildPredictedGameScript, buildKeyMatchupSpotlight } from "./gameScript";
import type { PreviewGameContext } from "./types";

/**
 * Fetch and assemble PreviewGameContext for all upcoming games today.
 *
 * All sub-fetches run in parallel. Any individual failure is handled
 * gracefully — the model falls back to available data with explicit notes.
 *
 * @param date Optional YYYY-MM-DD override (defaults to today ET).
 */
export async function fetchPreviewContexts(date?: string): Promise<PreviewGameContext[]> {
  // ── Layer 1: shared data — all three fetches in parallel ─────────────────
  const [scheduledGames, seasonRecords, recentFormMap] = await Promise.all([
    fetchScheduledGamesRaw(date),
    fetchSeasonRecords().catch((err) => {
      // FALLBACK: standings unavailable — season data will default to 0
      console.warn("[Preview] Season records fetch failed, rating will use recent-form only:", err);
      return new Map<number, import("./types").TeamSeasonRecord>();
    }),
    fetchRecentFormSafe(),
  ]);

  if (scheduledGames.length === 0) {
    // Normal when there are no scheduled games (off day, or all games already started)
    return [];
  }

  // ── Layer 2: per-game starter + bullpen data — all games in parallel ──────
  //
  // For each game: 4 concurrent fetches (home/away starter, home/away bullpen).
  // All results are nullable — a single fetch failure only affects that game's
  // corresponding component, never the whole slate.

  const gameContexts = await Promise.all(
    scheduledGames.map(async (game) => {
      const homeSeasonRecord = seasonRecords.get(game.homeTeamId) ?? null;
      const awaySeasonRecord = seasonRecords.get(game.awayTeamId) ?? null;
      const homeRecentForm   = recentFormMap.get(game.homeTeamId) ?? null;
      const awayRecentForm   = recentFormMap.get(game.awayTeamId) ?? null;

      // TrueTeamStrength is pure — computed synchronously from pre-fetched data
      const homeStrength = buildTrueTeamStrength(
        game.homeTeamId,
        game.homeTeamName,
        game.homeTeamAbbr,
        { seasonRecord: homeSeasonRecord, recentForm: homeRecentForm, isHome: true },
      );

      const awayStrength = buildTrueTeamStrength(
        game.awayTeamId,
        game.awayTeamName,
        game.awayTeamAbbr,
        { seasonRecord: awaySeasonRecord, recentForm: awayRecentForm, isHome: false },
      );

      // Fire starter + bullpen fetches for this game concurrently
      const [homeStarterScore, awayStarterScore, homeBullpenScore, awayBullpenScore] =
        await Promise.all([
          fetchAndScoreStarter(game.homeProbablePitcher, game.homeTeamId).catch(() => null),
          fetchAndScoreStarter(game.awayProbablePitcher, game.awayTeamId).catch(() => null),
          fetchAndScoreBullpen(game.homeTeamId, homeRecentForm).catch(() => null),
          fetchAndScoreBullpen(game.awayTeamId, awayRecentForm).catch(() => null),
        ]);

      // Compute advantages (pure, synchronous)
      const starterAdvantage =
        homeStarterScore !== null || awayStarterScore !== null
          ? computeStarterAdvantage(
              homeStarterScore,
              awayStarterScore,
              game.homeTeamId,
              game.awayTeamId,
            )
          : null;

      const bullpenDifferential =
        homeBullpenScore !== null && awayBullpenScore !== null
          ? computeBullpenDifferential(
              homeBullpenScore,
              awayBullpenScore,
              game.homeTeamId,
              game.awayTeamId,
            )
          : null;

      // Game projection (pure, synchronous — uses neutral scores when starter/bullpen null)
      const projection = buildGameProjection(
        homeStrength,
        awayStrength,
        starterAdvantage,
        bullpenDifferential,
      );
      const fairOdds     = buildModelFairOdds(projection);
      const edgeIndicator = buildEdgeIndicator(
        projection,
        game.homeTeamId,
        game.awayTeamId,
        game.homeTeamAbbr,
        game.awayTeamAbbr,
      );

      // Interpretation layer (pure, synchronous — suppresses to null when signal is weak)
      const predictedGameScript = buildPredictedGameScript(
        homeStrength,
        awayStrength,
        starterAdvantage,
        bullpenDifferential,
        projection,
        edgeIndicator,
        game.homeTeamId,
        game.awayTeamId,
      );

      const keyMatchupSpotlight = buildKeyMatchupSpotlight(
        homeStrength,
        awayStrength,
        starterAdvantage,
        bullpenDifferential,
        game.homeProbablePitcher,
        game.awayProbablePitcher,
        game.homeTeamId,
        game.awayTeamId,
      );

      return {
        gamePk: game.gamePk,
        gameTime: formatPreviewGameTime(game.gameDate),
        homeTeamId: game.homeTeamId,
        awayTeamId: game.awayTeamId,
        homeTeamName: game.homeTeamName,
        awayTeamName: game.awayTeamName,
        homeTeamAbbr: game.homeTeamAbbr,
        awayTeamAbbr: game.awayTeamAbbr,
        venueName: game.venueName,
        homeProbablePitcher: game.homeProbablePitcher,
        awayProbablePitcher: game.awayProbablePitcher,
        homeStrength,
        awayStrength,
        starterAdvantage,
        bullpenDifferential,
        projection,
        fairOdds,
        edgeIndicator,
        predictedGameScript,
        keyMatchupSpotlight,
      } satisfies PreviewGameContext;
    })
  );

  return gameContexts;
}
