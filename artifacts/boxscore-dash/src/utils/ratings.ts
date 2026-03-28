import type {
  TeamSignalData,
  HotSignal,
  ColdSignal,
  WatchlistAlert,
  WatchlistAlertType,
} from "@/types";

/**
 * Rating formula from spec:
 *   last10WinPct   = wins / 10
 *   runDiffPerGame = runDiffLast10 / 10
 *   rating         = 50 + (last10WinPct - 0.5) * 40 + runDiffPerGame * 8
 *   clamped 0–100
 */
export function computeRating(last10Wins: number, runDiffLast10: number): number {
  const last10WinPct = last10Wins / 10;
  const runDiffPerGame = runDiffLast10 / 10;
  const raw = 50 + (last10WinPct - 0.5) * 40 + runDiffPerGame * 8;
  return Math.min(100, Math.max(0, raw));
}

export function getRatingLabel(rating: number): string {
  if (rating >= 75) return "Strong";
  if (rating >= 60) return "Solid";
  if (rating >= 45) return "Neutral";
  if (rating >= 30) return "Weak";
  return "Cold";
}

/** Returns the hot signal label if the team qualifies, otherwise null */
export function classifyHotSignal(t: TeamSignalData): HotSignal | null {
  if (t.last10Wins >= 8 && t.runDiffLast10 >= 10) return "Very Hot";
  if (t.last10Wins >= 7 && t.runDiffLast10 > 0) return "Hot";
  return null;
}

/** Returns the cold signal label if the team qualifies, otherwise null */
export function classifyColdSignal(t: TeamSignalData): ColdSignal | null {
  if (t.last10Losses >= 8 && t.runDiffLast10 <= -10) return "Cold";
  if (t.last10Losses >= 7 && t.runDiffLast10 < 0) return "Sliding";
  return null;
}

/** Returns a watchlist alert for the team if one applies, otherwise null */
export function getWatchlistAlert(t: TeamSignalData): WatchlistAlert | null {
  const wins = t.last10Wins;
  const rd = t.runDiffLast10;

  // Buy Low: bad record but neutral/positive run diff — regression candidate
  if (wins <= 4 && rd >= 0) {
    return {
      team: t.team,
      abbr: t.abbr,
      alertType: "Buy Low Candidate" as WatchlistAlertType,
      explanation: `${wins}-${10 - wins} L10 but +${rd} run diff — may be due to bounce back`,
    };
  }

  // Overheated: strong record but run diff doesn't support it
  if (wins >= 7 && rd >= 1 && rd <= 5) {
    return {
      team: t.team,
      abbr: t.abbr,
      alertType: "Overheated" as WatchlistAlertType,
      explanation: `${wins}-${10 - wins} L10 but only +${rd} run diff — may cool off soon`,
    };
  }

  // Close Watch: near .500 with improving run diff or positive streak
  const streakWins = t.streakCode.startsWith("W");
  const streakNum = parseInt(t.streakCode.slice(1), 10);
  const isNearFifty = wins >= 4 && wins <= 6;
  const improvingStreak = streakWins && streakNum >= 2;
  const posRunDiff = rd > 0;

  if (isNearFifty && (improvingStreak || posRunDiff)) {
    return {
      team: t.team,
      abbr: t.abbr,
      alertType: "Close Watch" as WatchlistAlertType,
      explanation: `${wins}-${10 - wins} L10, ${t.streakCode} streak, ${rd >= 0 ? "+" : ""}${rd} run diff — trending`,
    };
  }

  return null;
}

/** Pick top N teams by a comparator, filtering out those that don't qualify */
export function topN<T>(
  items: T[],
  n: number,
  filter: (item: T) => boolean,
  score: (item: T) => number
): T[] {
  return items
    .filter(filter)
    .sort((a, b) => score(b) - score(a))
    .slice(0, n);
}
