import type {
  GameBoxscore,
  BoxscorePlayer,
  SpotlightPlayer,
  SpotlightBadge,
} from "@/types";
import { parseIP } from "@/api/gameDetail";

/** Score a hitter: HR heavily weighted, then RBI, then hits, then XBH */
export function scoreHitter(p: BoxscorePlayer): number {
  const b = p.batting;
  if (!b || b.ab === 0) return -1; // pinch runners / fielders with no AB
  return (
    b.hr * 20 +
    b.rbi * 5 +
    b.h * 3 +
    b.doubles * 2 +
    b.triples * 3 +
    b.runs * 1 +
    b.bb * 0.5
  );
}

/** Score a pitcher: IP × 4, K × 1.5, ER suppression, W/S bonus */
export function scorePitcher(p: BoxscorePlayer): number {
  const pt = p.pitching;
  if (!pt || pt.ipDecimal < 1) return -1; // less than 1 inning = not meaningful
  const erPenalty = pt.er * 3;
  const decisionBonus = pt.wins > 0 ? 8 : pt.saves > 0 ? 6 : 0;
  return pt.ipDecimal * 4 + pt.k * 1.5 - erPenalty + decisionBonus;
}

/** Choose the appropriate badge for a hitter */
function hitterBadge(p: BoxscorePlayer): SpotlightBadge {
  const b = p.batting!;
  if (b.hr >= 2) return "Power Night";
  return "Impact Bat";
}

/** Choose the appropriate badge for a pitcher */
function pitcherBadge(p: BoxscorePlayer): SpotlightBadge {
  const pt = p.pitching!;
  // Starter = first pitcher listed, or anyone who went 5+ innings
  if (p.isStarter || pt.ipDecimal >= 5) return "Dominant Start";
  return "Lockdown Relief";
}

/** Build a concise stat line for a hitter: "2-4, 2 HR, 5 RBI" */
function hitterStatLine(p: BoxscorePlayer): string {
  const b = p.batting!;
  const parts: string[] = [`${b.h}-${b.ab}`];
  if (b.hr > 0) parts.push(`${b.hr} HR`);
  if (b.rbi > 0) parts.push(`${b.rbi} RBI`);
  if (b.doubles > 0) parts.push(`${b.doubles} 2B`);
  if (b.triples > 0) parts.push(`${b.triples} 3B`);
  if (b.bb > 0) parts.push(`${b.bb} BB`);
  return parts.join(", ");
}

/** Build a concise stat line for a pitcher: "7 IP, 1 ER, 9 K" */
function pitcherStatLine(p: BoxscorePlayer): string {
  const pt = p.pitching!;
  const parts: string[] = [`${pt.ip} IP`];
  parts.push(`${pt.er} ER`);
  if (pt.k > 0) parts.push(`${pt.k} K`);
  if (pt.h > 0) parts.push(`${pt.h} H`);
  if (pt.note) parts.push(pt.note);
  return parts.join(", ");
}

/** Short one-line reason for the spotlight */
function reasonLine(p: BoxscorePlayer, type: "hitter" | "pitcher"): string {
  if (type === "hitter") {
    const b = p.batting!;
    const highlights: string[] = [];
    if (b.hr > 0) highlights.push(`${b.hr} HR`);
    if (b.rbi > 0) highlights.push(`${b.rbi} RBI`);
    if (b.h > 0 && highlights.length === 0) highlights.push(`${b.h}-for-${b.ab}`);
    return highlights.join(", ") || `${b.h}-for-${b.ab}`;
  } else {
    const pt = p.pitching!;
    const parts: string[] = [`${pt.ip} IP`];
    if (pt.er <= 1) parts.push(`${pt.er} ER`);
    if (pt.k >= 6) parts.push(`${pt.k} K`);
    return parts.join(", ");
  }
}

/**
 * Select the best spotlight players from a list of completed game boxscores.
 * Returns up to 2 players: one hitter and one pitcher (if both qualify).
 */
export function selectSpotlightPlayers(boxscores: GameBoxscore[]): SpotlightPlayer[] {
  const allHitters: Array<{ player: BoxscorePlayer; teamAbbr: string; score: number }> = [];
  const allPitchers: Array<{ player: BoxscorePlayer; teamAbbr: string; score: number }> = [];

  for (const game of boxscores) {
    for (const side of [game.away, game.home]) {
      for (const batter of side.batters) {
        const score = scoreHitter(batter);
        if (score > 0) allHitters.push({ player: batter, teamAbbr: side.abbr, score });
      }
      for (const pitcher of side.pitchers) {
        const score = scorePitcher(pitcher);
        if (score > 0) allPitchers.push({ player: pitcher, teamAbbr: side.abbr, score });
      }
    }
  }

  allHitters.sort((a, b) => b.score - a.score);
  allPitchers.sort((a, b) => b.score - a.score);

  const results: SpotlightPlayer[] = [];

  // Best hitter — minimum bar: at least 1 hit and 2 RBI or 1 HR
  const bestHitter = allHitters[0];
  if (bestHitter) {
    const b = bestHitter.player.batting!;
    const meetsBar = b.hr >= 1 || b.rbi >= 2 || b.h >= 3;
    if (meetsBar) {
      results.push({
        id: bestHitter.player.id,
        name: bestHitter.player.name,
        teamAbbr: bestHitter.teamAbbr,
        type: "hitter",
        badge: hitterBadge(bestHitter.player),
        statLine: hitterStatLine(bestHitter.player),
        reasonLine: reasonLine(bestHitter.player, "hitter"),
        score: bestHitter.score,
      });
    }
  }

  // Best pitcher — minimum bar: at least 4 innings or a save
  const bestPitcher = allPitchers[0];
  if (bestPitcher) {
    const pt = bestPitcher.player.pitching!;
    const meetsBar = pt.ipDecimal >= 4 || pt.saves > 0 || pt.k >= 6;
    if (meetsBar) {
      results.push({
        id: bestPitcher.player.id,
        name: bestPitcher.player.name,
        teamAbbr: bestPitcher.teamAbbr,
        type: "pitcher",
        badge: pitcherBadge(bestPitcher.player),
        statLine: pitcherStatLine(bestPitcher.player),
        reasonLine: reasonLine(bestPitcher.player, "pitcher"),
        score: bestPitcher.score,
      });
    }
  }

  return results;
}
