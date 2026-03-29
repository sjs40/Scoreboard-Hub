/**
 * preview/previewContext.ts
 *
 * Assembles PreviewGameContext objects by combining data from:
 *   1. Scheduled games fetch (probable pitchers, teams, venue)
 *   2. Season records fetch (run differential, games played)
 *   3. Recent form fetch (L10 run diff, runs scored/allowed)
 *
 * This is the main entry point for the preview model.
 * It fires all three fetches in parallel, then computes TrueTeamStrength
 * for each team individually.
 */

import {
  fetchScheduledGamesRaw,
  fetchSeasonRecords,
  fetchRecentFormSafe,
  formatPreviewGameTime,
} from "./fetch";
import { buildTrueTeamStrength } from "./trueTeamStrength";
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
  // ── Fire all three data sources in parallel ──────────────────────────────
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

  // ── Assemble context for each game ───────────────────────────────────────
  return scheduledGames.map((game) => {
    const homeSeasonRecord = seasonRecords.get(game.homeTeamId) ?? null;
    const awaySeasonRecord = seasonRecords.get(game.awayTeamId) ?? null;
    const homeRecentForm   = recentFormMap.get(game.homeTeamId) ?? null;
    const awayRecentForm   = recentFormMap.get(game.awayTeamId) ?? null;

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
    } satisfies PreviewGameContext;
  });
}
