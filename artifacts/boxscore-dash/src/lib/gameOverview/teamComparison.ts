/**
 * gameOverview/teamComparison.ts
 * Builds a compact side-by-side comparison of both teams,
 * plus a one-line insight describing the most interesting contrast.
 */

import type { TeamBoxscore } from "@/types";
import type { GameOverviewInput, TeamComparison, TeamComparisonRow } from "./types";
import { sumBatting } from "./helpers";

// ─── Row builder ──────────────────────────────────────────────────────────────

function buildRow(team: TeamBoxscore): TeamComparisonRow {
  const agg = sumBatting(team.batters);

  const rispStr =
    team.rispAB > 0
      ? `${team.rispHits}-for-${team.rispAB}`
      : "—";

  return {
    teamId:      team.teamId,
    teamName:    team.teamName,
    abbr:        team.abbr,
    runs:        team.runs,
    hits:        team.hits,
    errors:      team.errors,
    lob:         team.lob,
    risp:        rispStr,
    homeRuns:    agg.hr,
    walks:       agg.bb,
    strikeOuts:  agg.k,
    totalBases:  agg.totalBases,
  };
}

// ─── Insight generator ────────────────────────────────────────────────────────

/**
 * Produces a short comparison insight string by looking for the sharpest contrast.
 * Priority order — first match wins.
 */
function generateInsight(
  away: TeamComparisonRow,
  home: TeamComparisonRow,
): string {
  const winner = away.runs > home.runs ? away : home.runs > away.runs ? home : null;
  const loser  = away.runs > home.runs ? home : home.runs > away.runs ? away : null;

  if (!winner || !loser) return "Both teams were equally matched";

  // 1. Won despite being out-hit
  if (winner.hits < loser.hits - 2) {
    return `${winner.abbr} won despite being outhit ${winner.hits}–${loser.hits}`;
  }

  // 2. Power gap was the decisive factor (winner had ≥2 more HRs)
  if (winner.homeRuns >= loser.homeRuns + 2) {
    return "Power gap decided it";
  }

  // 3. Winner's RISP rate was substantially better (≥20 pp advantage)
  const winnerRISP = winner.risp !== "—"
    ? parseInt(winner.risp) / parseInt(winner.risp.split("-for-")[1]) || 0
    : null;
  const loserRISP = loser.risp !== "—"
    ? parseInt(loser.risp) / parseInt(loser.risp.split("-for-")[1]) || 0
    : null;

  if (winnerRISP !== null && loserRISP !== null && winnerRISP - loserRISP >= 0.20) {
    return `${winner.abbr} were better in scoring spots`;
  }

  // 4. Winner had significantly fewer baserunners but scored more (efficiency story)
  const winnerRunners = winner.hits + winner.walks;
  const loserRunners  = loser.hits  + loser.walks;
  if (loserRunners > winnerRunners + 4) {
    return `${winner.abbr} were more efficient with fewer chances`;
  }

  // 5. Loser left too many on base
  if (loser.lob >= 10) {
    return `${loser.abbr} stranded too many runners`;
  }

  // 6. High-scoring game dominated by hits
  if (winner.hits > loser.hits + 3) {
    return `${winner.abbr} simply hit the ball better`;
  }

  // 7. Neither team ran away with it — close throughout
  if (Math.abs(away.runs - home.runs) <= 2) {
    return "Closely matched — margins were slim";
  }

  return `${winner.abbr} were the stronger team across the board`;
}

// ─── Public builder ───────────────────────────────────────────────────────────

export function buildTeamComparison(input: GameOverviewInput): TeamComparison {
  const awayRow = buildRow(input.away);
  const homeRow = buildRow(input.home);

  return {
    away:    awayRow,
    home:    homeRow,
    insight: generateInsight(awayRow, homeRow),
  };
}
