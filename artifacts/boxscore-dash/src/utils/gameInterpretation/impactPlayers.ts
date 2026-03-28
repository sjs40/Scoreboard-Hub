/**
 * impactPlayers.ts — Part 1: Impact Players
 *
 * Scores all hitters and pitchers in a game using the spec formulas,
 * then selects top performers and toughest nights.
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

// ─── Scoring formulas ─────────────────────────────────────────────────────────
// Thresholds are easy to tune — all weights are named constants here.

const HITTER_WEIGHTS = {
  hits: 1,
  doubles: 1,
  triples: 2,
  homeRuns: 4,
  rbi: 1.5,
  runs: 1,
  walks: 0.5,
  stolenBases: 1,
  strikeouts: -0.5,
  leftOnBase: -0.25,
} as const;

const PITCHER_WEIGHTS = {
  inningsPitched: 2,
  strikeouts: 0.75,
  holds: 1,
  saves: 2,
  win: 1,
  earnedRuns: -2,
  hitsAllowed: -0.5,
  walksAllowed: -0.5,
  homeRunsAllowed: -1.5,
} as const;

// ─── Label thresholds ─────────────────────────────────────────────────────────

function hitterLabel(score: number): HitterLabel | null {
  if (score >= 8) return "Big Night";
  if (score >= 6) return "Impact Bat";
  if (score >= 4.5) return "Quietly Strong";
  if (score <= -1) return "Rough Night";
  return null; // not notable enough to surface
}

function pitcherLabel(score: number): PitcherLabel | null {
  if (score >= 10) return "Dominant Start";
  if (score >= 5) return "Shutdown Relief";
  if (score <= -2) return "Got Hit Hard";
  return null;
}

// ─── Score computation ────────────────────────────────────────────────────────

function scoreHitter(p: BoxscorePlayer): number {
  const b = p.batting;
  if (!b) return 0;
  return (
    b.h * HITTER_WEIGHTS.hits +
    b.doubles * HITTER_WEIGHTS.doubles +
    b.triples * HITTER_WEIGHTS.triples +
    b.hr * HITTER_WEIGHTS.homeRuns +
    b.rbi * HITTER_WEIGHTS.rbi +
    b.runs * HITTER_WEIGHTS.runs +
    b.bb * HITTER_WEIGHTS.walks +
    b.stolenBases * HITTER_WEIGHTS.stolenBases +
    b.k * HITTER_WEIGHTS.strikeouts +
    b.lob * HITTER_WEIGHTS.leftOnBase
  );
}

function scorePitcher(p: BoxscorePlayer): number {
  const pt = p.pitching;
  if (!pt) return 0;
  return (
    pt.ipDecimal * PITCHER_WEIGHTS.inningsPitched +
    pt.k * PITCHER_WEIGHTS.strikeouts +
    pt.holds * PITCHER_WEIGHTS.holds +
    pt.saves * PITCHER_WEIGHTS.saves +
    pt.wins * PITCHER_WEIGHTS.win +
    pt.er * PITCHER_WEIGHTS.earnedRuns +
    pt.h * PITCHER_WEIGHTS.hitsAllowed +
    pt.bb * PITCHER_WEIGHTS.walksAllowed +
    pt.hr * PITCHER_WEIGHTS.homeRunsAllowed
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

// ─── Reason generators ────────────────────────────────────────────────────────

function hitterReason(p: BoxscorePlayer, label: HitterLabel): string {
  const b = p.batting;
  if (!b) return "";
  if (label === "Big Night") {
    if (b.hr >= 2) return `Dominated with ${b.hr} home runs and ${b.rbi} RBI`;
    if (b.rbi >= 4) return `Drove in ${b.rbi} and powered the offense`;
    return `Went ${b.h}-for-${b.ab} with ${b.rbi} RBI to carry the lineup`;
  }
  if (label === "Impact Bat") {
    if (b.hr >= 1) return `Came up big with a home run and ${b.rbi} RBI`;
    return `Solid all-around game: ${b.h} hits, ${b.rbi} RBI`;
  }
  if (label === "Quietly Strong") {
    return `Consistent contributor — ${b.h} hits and ${b.runs} run${b.runs !== 1 ? "s" : ""}`;
  }
  if (label === "Rough Night") {
    return `Struggled at the plate with ${b.k} strikeout${b.k !== 1 ? "s" : ""} and left ${b.lob} on base`;
  }
  return "";
}

function pitcherReason(p: BoxscorePlayer, label: PitcherLabel): string {
  const pt = p.pitching;
  if (!pt) return "";
  if (label === "Dominant Start") {
    return `Threw ${pt.ip} innings, allowing just ${pt.er} ER with ${pt.k} strikeouts`;
  }
  if (label === "Shutdown Relief") {
    if (pt.saves > 0) return `Nailed the save with ${pt.k} punchouts in ${pt.ip} innings`;
    return `Came in and shut the door — ${pt.k} K, ${pt.er} ER in ${pt.ip} IP`;
  }
  if (label === "Got Hit Hard") {
    return `Struggled: allowed ${pt.h} hits and ${pt.er} ER in ${pt.ip} innings`;
  }
  return "";
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function computeImpactPlayers(boxscore: GameBoxscore): ImpactPlayersResult {
  const sides = [
    { team: boxscore.away, side: "away" as const },
    { team: boxscore.home, side: "home" as const },
  ];

  const allImpact: ImpactPlayer[] = [];

  for (const { team } of sides) {
    // Score all hitters with at least 1 PA
    for (const player of team.batters) {
      if (!player.batting || player.batting.ab === 0) continue;
      const score = scoreHitter(player);
      const label = hitterLabel(score);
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

    // Score all pitchers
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

  // Top performers: highest positive impact scores (up to 3)
  const topPerformers = allImpact
    .filter((p) => p.impactScore > 0)
    .sort((a, b) => b.impactScore - a.impactScore)
    .slice(0, 3);

  // Tough nights: most negative impact (up to 2)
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
