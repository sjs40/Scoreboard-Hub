import type { Game } from "@/types";

/**
 * Returns true for a live game in the 6th inning or later where
 * the run differential is 1 or 2 — i.e. a close late game.
 */
export function isCloseLateGame(game: Game): boolean {
  if (game.status !== "live") return false;
  if (game.inningNum === undefined || game.inningNum < 6) return false;
  if (game.awayScore === undefined || game.homeScore === undefined) return false;
  return Math.abs(game.awayScore - game.homeScore) <= 2;
}

/**
 * Smart sort priority (ascending):
 * 1. Live games
 *    a. Close-late (6th+, ≤2 run diff) first
 *    b. Then favorites
 *    c. Then remaining live
 * 2. Scheduled games — favorites first
 * 3. Final games — favorites first
 */
export function smartSortGames(games: Game[], favorites: string[]): Game[] {
  const isFav = (g: Game) =>
    favorites.includes(g.awayTeam) || favorites.includes(g.homeTeam);

  const statusOrder: Record<Game["status"], number> = {
    live: 0,
    scheduled: 1,
    final: 2,
  };

  return [...games].sort((a, b) => {
    // Primary sort: status bucket
    const statusDiff = statusOrder[a.status] - statusOrder[b.status];
    if (statusDiff !== 0) return statusDiff;

    // Within live games: close-late first, then favorites
    if (a.status === "live") {
      const aClose = isCloseLateGame(a);
      const bClose = isCloseLateGame(b);
      if (aClose !== bClose) return aClose ? -1 : 1;
    }

    // Within any bucket: favorites float up
    const aFav = isFav(a);
    const bFav = isFav(b);
    if (aFav !== bFav) return aFav ? -1 : 1;

    return 0;
  });
}
