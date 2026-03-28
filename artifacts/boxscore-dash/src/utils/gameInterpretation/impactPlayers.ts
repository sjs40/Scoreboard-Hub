/**
 * impactPlayers.ts — Part 1: Impact Players
 *
 * Scores all hitters and pitchers in a game, selects top performers and
 * notable tough nights. Labels are only applied when the score clearly
 * clears a quality threshold — no weak labels.
 *
 * Data source: boxscore (BattingStats, PitchingStats per player)
 */

import type { GameBoxscore, BoxscorePlayer } from "@/types";
import type {
  ImpactPlayer,
  ImpactPlayersResult,
  HitterLabel,
  PitcherLabel,
} from "./types";

// ─── Scoring weights ──────────────────────────────────────────────────────────

const HW = {
  hits:         1,
  doubles:      1,
  triples:      2,
  homeRuns:     4,
  rbi:          1.5,
  runs:         1,
  walks:        0.5,
  stolenBases:  1,
  strikeouts:  -0.5,
  leftOnBase:  -0.25,
} as const;

const PW = {
  inningsPitched:  2,
  strikeouts:      0.75,
  holds:           1,
  saves:           2,
  win:             1,
  earnedRuns:     -2,
  hitsAllowed:    -0.5,
  walksAllowed:   -0.5,
  homeRunsAllowed: -1.5,
} as const;

// ─── Label thresholds ─────────────────────────────────────────────────────────
// Raised "Quietly Strong" from 4.5 → 5.0 to reduce noise.
// "Rough Night" requires minimum 3 AB so pinch-hitters don't flood it.

function hitterLabel(score: number, ab: number): HitterLabel | null {
  if (score >= 8) return "Big Night";
  if (score >= 6) return "Impact Bat";
  if (score >= 5) return "Quietly Strong";
  if (score <= -1.5 && ab >= 3) return "Rough Night";  // meaningful sample
  return null;
}

function pitcherLabel(score: number): PitcherLabel | null {
  if (score >= 10) return "Dominant Start";
  if (score >= 5)  return "Shutdown Relief";
  if (score <= -3) return "Got Hit Hard";   // raised from -2 → -3 to reduce noise
  return null;
}

// ─── Score computation ────────────────────────────────────────────────────────

function scoreHitter(p: BoxscorePlayer): number {
  const b = p.batting;
  if (!b) return 0;
  return (
    b.h     * HW.hits +
    b.doubles * HW.doubles +
    b.triples * HW.triples +
    b.hr    * HW.homeRuns +
    b.rbi   * HW.rbi +
    b.runs  * HW.runs +
    b.bb    * HW.walks +
    b.stolenBases * HW.stolenBases +
    b.k     * HW.strikeouts +
    b.lob   * HW.leftOnBase
  );
}

function scorePitcher(p: BoxscorePlayer): number {
  const pt = p.pitching;
  if (!pt) return 0;
  return (
    pt.ipDecimal * PW.inningsPitched +
    pt.k  * PW.strikeouts +
    pt.holds * PW.holds +
    pt.saves * PW.saves +
    pt.wins  * PW.win +
    pt.er    * PW.earnedRuns +
    pt.h     * PW.hitsAllowed +
    pt.bb    * PW.walksAllowed +
    pt.hr    * PW.homeRunsAllowed
  );
}

// ─── Stat line formatters ─────────────────────────────────────────────────────

function hitterStatLine(p: BoxscorePlayer): string {
  const b = p.batting;
  if (!b) return "";
  const parts: string[] = [`${b.h}-for-${b.ab}`];
  if (b.hr > 0) parts.push(`${b.hr} HR`);
  if (b.doubles > 0) parts.push(`${b.doubles} 2B`);
  if (b.triples > 0) parts.push(`${b.triples} 3B`);
  if (b.rbi > 0) parts.push(`${b.rbi} RBI`);
  if (b.runs > 0) parts.push(`${b.runs} R`);
  if (b.bb > 0) parts.push(`${b.bb} BB`);
  if (b.stolenBases > 0) parts.push(`${b.stolenBases} SB`);
  return parts.join(", ");
}

function pitcherStatLine(p: BoxscorePlayer): string {
  const pt = p.pitching;
  if (!pt) return "";
  const parts: string[] = [`${pt.ip} IP`, `${pt.er} ER`, `${pt.k} K`];
  if (pt.bb > 0) parts.push(`${pt.bb} BB`);
  if (pt.h > 0) parts.push(`${pt.h} H`);
  if (pt.wins > 0) parts.push("W");
  if (pt.saves > 0) parts.push("SV");
  if (pt.holds > 0) parts.push("HLD");
  return parts.join(", ");
}

// ─── Reason generators (concise, specific) ───────────────────────────────────

function hitterReason(p: BoxscorePlayer, label: HitterLabel): string {
  const b = p.batting;
  if (!b) return "";
  switch (label) {
    case "Big Night":
      if (b.hr >= 2) return `Went deep ${b.hr} times — ${b.rbi} RBI drove the offense`;
      if (b.rbi >= 4) return `Drove in ${b.rbi} and was the catalyst all night`;
      if (b.h >= 3)   return `${b.h}-for-${b.ab} with ${b.rbi} RBI — the best bat in the lineup`;
      return `${b.h}-for-${b.ab}, ${b.rbi} RBI — carried the offense`;
    case "Impact Bat":
      if (b.hr >= 1) return `${b.rbi}-RBI shot — supplied a key run`;
      if (b.rbi >= 2) return `${b.h} hits, ${b.rbi} RBI — came through when needed`;
      return `${b.h}-for-${b.ab} — a solid contribution in the middle of the lineup`;
    case "Quietly Strong":
      if (b.bb > 0 && b.runs > 0) return `Got on base and scored — did the little things right`;
      return `${b.h} hits, ${b.runs} run${b.runs !== 1 ? "s" : ""} — steady without flashy`;
    case "Rough Night":
      if (b.k >= 3) return `${b.k} strikeouts — struggled to make contact all night`;
      if (b.k > 0 && b.lob > 0) return `${b.k} strikeout${b.k !== 1 ? "s" : ""}, left ${b.lob} on base`;
      return `Went ${b.h}-for-${b.ab} — couldn't get anything going`;
  }
}

function pitcherReason(p: BoxscorePlayer, label: PitcherLabel): string {
  const pt = p.pitching;
  if (!pt) return "";
  switch (label) {
    case "Dominant Start":
      if (pt.k >= 8) return `${pt.ip} innings, ${pt.k} Ks — overpowering from the first pitch`;
      if (pt.er === 0) return `${pt.ip} innings of shutout ball with ${pt.k} punchouts`;
      return `${pt.ip} IP, ${pt.er} ER, ${pt.k} K — a strong workload that kept the offense in it`;
    case "Shutdown Relief":
      if (pt.saves > 0) return `Closed it out — ${pt.k} K, ${pt.er} ER in ${pt.ip} IP`;
      return `Came in and slammed the door — ${pt.k} K in ${pt.ip} scoreless innings`;
    case "Got Hit Hard":
      return `${pt.h} hits and ${pt.er} ER in ${pt.ip} innings — couldn't get through the lineup`;
  }
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function computeImpactPlayers(boxscore: GameBoxscore): ImpactPlayersResult {
  const allImpact: ImpactPlayer[] = [];

  for (const team of [boxscore.away, boxscore.home]) {
    // Hitters: require at least 1 AB
    for (const player of team.batters) {
      const b = player.batting;
      if (!b || b.ab < 1) continue;
      const score = scoreHitter(player);
      const label = hitterLabel(score, b.ab);
      if (!label) continue;
      allImpact.push({
        playerId: player.id,
        playerName: player.name,
        teamId: team.teamId,
        teamName: team.teamName,
        teamAbbr: team.abbr,
        role: "hitter",
        impactScore: Math.round(score * 10) / 10,
        label,
        compactStatLine: hitterStatLine(player),
        shortReason: hitterReason(player, label),
      });
    }

    // Pitchers: all with pitching stats
    for (const player of team.pitchers) {
      if (!player.pitching) continue;
      const score = scorePitcher(player);
      const label = pitcherLabel(score);
      if (!label) continue;
      allImpact.push({
        playerId: player.id,
        playerName: player.name,
        teamId: team.teamId,
        teamName: team.teamName,
        teamAbbr: team.abbr,
        role: "pitcher",
        impactScore: Math.round(score * 10) / 10,
        label,
        compactStatLine: pitcherStatLine(player),
        shortReason: pitcherReason(player, label),
      });
    }
  }

  // Top performers: highest positive scores (up to 3)
  const topPerformers = allImpact
    .filter((p) => p.impactScore > 0)
    .sort((a, b) => b.impactScore - a.impactScore)
    .slice(0, 3);

  // Tough nights: worst negative scores (up to 2)
  const toughNights = allImpact
    .filter((p) => p.impactScore < 0)
    .sort((a, b) => a.impactScore - b.impactScore)
    .slice(0, 2);

  console.debug(
    "[ImpactPlayers] top:",
    topPerformers.map((p) => `${p.playerName} (${p.impactScore})`).join(", ")
  );

  return { topPerformers, toughNights };
}
