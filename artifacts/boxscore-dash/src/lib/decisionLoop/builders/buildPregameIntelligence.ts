/**
 * buildPregameIntelligence
 *
 * Takes an existing PreviewGameContext (already built by the preview model layer)
 * and derives the full PregameIntelligence bundle: thesis, pressure pockets,
 * pitcher shapes.  LineupFragility and BullpenBoard fields are null pending
 * their respective data integrations.
 *
 * All classification thresholds come from weights.ts — edit there, not here.
 */

import type { PreviewGameContext, StarterPreviewScore } from "@/lib/preview/types";
import type {
  PregameIntelligence,
  PregameThesis,
} from "../types/pregame";
import type { PressurePocket } from "../types/lineup";
import type {
  PitcherArchetype,
  ArsenalVulnerability,
  DeteriorationWatch,
  PitcherShape,
} from "../types/pitcher";
import { STARTER, BULLPEN, EDGE, PRESSURE_POCKET } from "../weights";
import { buildSwingPoints }              from "./buildSwingPoints";
import { buildBullpenBoardFromAggregate } from "./buildBullpenBoard";
import { buildLineupFragilityFromProfile } from "./buildLineupFragility";

// ─── Public entry point ───────────────────────────────────────────────────

export function buildPregameIntelligence(
  ctx: PreviewGameContext
): PregameIntelligence {
  const bp = ctx.bullpenDifferential;

  return {
    gamePk:          ctx.gamePk,
    thesis:          buildPregameThesis(ctx),
    swingPoints:     buildSwingPoints(ctx),
    pressurePockets: buildPressurePockets(ctx),

    homePitcherShape: ctx.starterAdvantage?.homeStarter
      ? buildPitcherShape(ctx.starterAdvantage.homeStarter, ctx.homeTeamId)
      : null,
    awayPitcherShape: ctx.starterAdvantage?.awayStarter
      ? buildPitcherShape(ctx.starterAdvantage.awayStarter, ctx.awayTeamId)
      : null,

    // Lineup fragility from team-profile fallback (full lineup data: future)
    homeLineupFragility: buildLineupFragilityFromProfile(ctx.homeStrength),
    awayLineupFragility: buildLineupFragilityFromProfile(ctx.awayStrength),

    // Bullpen boards from aggregate freshness/quality signals (per-reliever: future)
    homeBullpenBoard: bp
      ? buildBullpenBoardFromAggregate(bp.homeBullpen, ctx.homeTeamId, ctx.homeTeamName)
      : null,
    awayBullpenBoard: bp
      ? buildBullpenBoardFromAggregate(bp.awayBullpen, ctx.awayTeamId, ctx.awayTeamName)
      : null,
  };
}

// ─── Pregame thesis ───────────────────────────────────────────────────────

/** Exported so buildDailyFrontDoor can reuse the same thesis logic. */
export function buildPregameThesis(ctx: PreviewGameContext): PregameThesis {
  const {
    edgeIndicator,
    projection,
    predictedGameScript,
    starterAdvantage,
    bullpenDifferential,
    keyMatchupSpotlight,
    homeTeamId,
    homeTeamAbbr,
    awayTeamAbbr,
  } = ctx;

  const archetype  = predictedGameScript?.archetype ?? null;
  const isHomeLean = edgeIndicator.leanTeamId === homeTeamId;
  const leanAbbr   = isHomeLean ? homeTeamAbbr : awayTeamAbbr;
  const undogAbbr  = isHomeLean ? awayTeamAbbr : homeTeamAbbr;

  const leanStarter  = isHomeLean ? starterAdvantage?.homeStarter  : starterAdvantage?.awayStarter;
  const leanStarterScore = leanStarter?.starterScore ?? 50;
  const leanLastName = leanStarter?.pitcherName.split(" ").pop() ?? null;

  // ── Core thesis ─────────────────────────────────────────────────────────
  let coreThesis: string;

  if (edgeIndicator.leanLabel === "Coin Flip") {
    coreThesis =
      `No meaningful edge — ${homeTeamAbbr} and ${awayTeamAbbr} project as evenly ` +
      `matched. The game is decided by late-inning execution.`;
  } else if (archetype === "Strong Favorite") {
    if (leanLastName && leanStarterScore >= STARTER.STRONG_SCORE) {
      coreThesis =
        `${leanAbbr} projects to control — ${leanLastName}'s starting advantage is ` +
        `real, and the team's overall quality edge should hold through seven innings.`;
    } else {
      coreThesis =
        `${leanAbbr} is the stronger side on balance — team quality advantage projects ` +
        `to hold even if the starting pitching is neutral.`;
    }
  } else if (archetype === "Pitching Duel") {
    const homeFresh = bullpenDifferential?.homeBullpen.freshnessScore ?? 50;
    const awayFresh = bullpenDifferential?.awayBullpen.freshnessScore ?? 50;
    const fresherAbbr = homeFresh >= awayFresh ? homeTeamAbbr : awayTeamAbbr;
    coreThesis =
      `Both starters project as capable arms — a low-scoring game is expected, ` +
      `with the ${fresherAbbr} bullpen holding a late edge if it stays close.`;
  } else if (archetype === "Volatile Scoring Spot") {
    coreThesis =
      `High run-potential setup — one or both starters project for early command ` +
      `issues, putting pressure on both bullpens from the start.`;
  } else if (archetype === "Bullpen Decider") {
    const bpEdgeAbbr =
      bullpenDifferential?.edgeTeamId === homeTeamId ? homeTeamAbbr : awayTeamAbbr;
    coreThesis =
      `Starters project as roughly even — the ${bpEdgeAbbr} bullpen advantage ` +
      `becomes the decisive edge once both starters exit.`;
  } else if (archetype === "Upset Watch") {
    coreThesis =
      `Model leans ${leanAbbr} on paper, but low data confidence means this game ` +
      `is genuinely open — real upset potential exists for ${undogAbbr}.`;
  } else {
    coreThesis =
      `Close matchup — model finds no decisive lean, with the game likely settled ` +
      `by late-inning execution and bullpen management.`;
  }

  // ── What breaks it ──────────────────────────────────────────────────────
  let whatBreaksIt: string;

  if (archetype === "Strong Favorite") {
    if (leanStarterScore >= STARTER.STRONG_SCORE && leanLastName) {
      whatBreaksIt =
        `${leanLastName} exits before the sixth: if the starter is inefficient ` +
        `early, the bullpen carries more load than the model assumed.`;
    } else {
      whatBreaksIt =
        `A quick start from ${undogAbbr} changes leverage — if they lead early, ` +
        `the favorite's team-quality edge becomes less predictive.`;
    }
  } else if (archetype === "Pitching Duel") {
    whatBreaksIt =
      `Either starter loses command in the early innings — one bad outing flips ` +
      `the scoring context and makes bullpen races unpredictable.`;
  } else if (archetype === "Volatile Scoring Spot") {
    whatBreaksIt =
      `One starter unexpectedly dominates for five-plus innings — that slows the ` +
      `run pace and shifts this toward a late-game edge matchup.`;
  } else if (archetype === "Bullpen Decider") {
    whatBreaksIt =
      `One starter goes unexpectedly deep (7+ innings) — that keeps their bullpen ` +
      `rested and neutralizes the freshness advantage.`;
  } else {
    whatBreaksIt =
      `A lopsided start from either team — an early multi-run lead pushes the ` +
      `game out of coin-flip territory and changes the leverage structure.`;
  }

  // ── What to watch early ─────────────────────────────────────────────────
  let whatToWatchEarly: string;

  const homeScore = starterAdvantage?.homeStarter?.starterScore ?? 50;
  const awayScore = starterAdvantage?.awayStarter?.starterScore ?? 50;
  const weakerAbbr = homeScore < awayScore ? homeTeamAbbr : awayTeamAbbr;

  if (archetype === "Strong Favorite" || archetype === "Pitching Duel") {
    if (leanLastName) {
      whatToWatchEarly =
        `Watch ${leanLastName}'s first 15 pitches — zone command and swing-and-miss ` +
        `rate in innings 1–2 sets the tone for the entire model thesis.`;
    } else {
      whatToWatchEarly =
        `First-inning pitch count for both starters — efficient early outs mean ` +
        `both bullpens stay rested and the late-inning narrative holds.`;
    }
  } else if (archetype === "Volatile Scoring Spot") {
    whatToWatchEarly =
      `${weakerAbbr}'s first-inning contact quality and walk rate — two or more ` +
      `walks in the first signals a high run-total game.`;
  } else if (archetype === "Bullpen Decider") {
    whatToWatchEarly =
      `Pitch count through three innings — if either starter hits 50+ through ` +
      `three, the bullpen arms enter earlier and tilt the freshness edge.`;
  } else {
    whatToWatchEarly =
      `First score of the game — whichever team scores first gains leverage in a ` +
      `close matchup and forces the other side's hand earlier than expected.`;
  }

  // ── Driver tags ─────────────────────────────────────────────────────────
  const driverTags: string[] = [];

  if (starterAdvantage?.edgeLabel && starterAdvantage.edgeLabel !== "Unknown") {
    driverTags.push(`SP: ${starterAdvantage.edgeLabel}`);
  }
  if (bullpenDifferential?.edgeLabel && bullpenDifferential.edgeLabel !== "Even") {
    driverTags.push(`BP: ${bullpenDifferential.edgeLabel}`);
  }
  if (archetype) {
    driverTags.push(archetype);
  }
  if (edgeIndicator.leanLabel !== "Coin Flip") {
    driverTags.push(`${edgeIndicator.leanLabel} → ${leanAbbr}`);
  }
  if (keyMatchupSpotlight?.title) {
    // Truncate to the first clause before " — " for brevity
    driverTags.push(keyMatchupSpotlight.title.split(" — ")[0].trim());
  }

  return {
    coreThesis,
    whatBreaksIt,
    whatToWatchEarly,
    confidence: projection.confidence,
    driverTags,
  };
}

// ─── Pressure pockets ─────────────────────────────────────────────────────

function buildPressurePockets(ctx: PreviewGameContext): PressurePocket[] {
  const pockets: PressurePocket[] = [];

  // Starter durability → early bullpen pocket
  const homeSt = ctx.starterAdvantage?.homeStarter;
  const awaySt = ctx.starterAdvantage?.awayStarter;

  if (homeSt?.keyStats?.avgInningsPerStart != null
      && homeSt.keyStats.avgInningsPerStart <= STARTER.SHORT_DURABILITY) {
    pockets.push({
      inningWindow: "5th–6th",
      explanation:
        `${ctx.homeTeamAbbr} starter averages ` +
        `${homeSt.keyStats.avgInningsPerStart.toFixed(1)} IP/start — bullpen exposure ` +
        `arrives earlier than league average, compressing the middle innings.`,
      confidence: homeSt.confidence,
    });
  }

  if (awaySt?.keyStats?.avgInningsPerStart != null
      && awaySt.keyStats.avgInningsPerStart <= STARTER.SHORT_DURABILITY) {
    pockets.push({
      inningWindow: "5th–6th",
      explanation:
        `${ctx.awayTeamAbbr} starter averages ` +
        `${awaySt.keyStats.avgInningsPerStart.toFixed(1)} IP/start — middle-inning ` +
        `bullpen exposure arrives sooner than expected.`,
      confidence: awaySt.confidence,
    });
  }

  // Bullpen freshness → late-inning pocket
  const bp = ctx.bullpenDifferential;
  if (bp) {
    const homeFresh = bp.homeBullpen.freshnessScore;
    const awayFresh = bp.awayBullpen.freshnessScore;
    const minFresh  = Math.min(homeFresh, awayFresh);
    const tiredAbbr = homeFresh < awayFresh ? ctx.homeTeamAbbr : ctx.awayTeamAbbr;

    if (minFresh < BULLPEN.PRESSURE_POCKET_SCORE) {
      pockets.push({
        inningWindow: "7th–9th",
        explanation:
          `${tiredAbbr}'s bullpen enters the late innings underrested ` +
          `(freshnessScore ${minFresh}) — late-game leverage decisions carry ` +
          `elevated risk for that side.`,
        confidence: "medium",
      });
    }
  }

  // Close projected game → late-inning clutch pocket
  const maxWinProb = Math.max(
    ctx.projection.homeWinProb,
    ctx.projection.awayWinProb
  );
  if (
    maxWinProb <= PRESSURE_POCKET.CLOSE_GAME_WIN_PROB
    && ctx.projection.confidence !== "low"
  ) {
    pockets.push({
      inningWindow: "8th–9th",
      explanation:
        `Close matchup (model win prob ${(maxWinProb * 100).toFixed(0)}%) — ` +
        `late-inning leverage decisions by both managers will be decisive.`,
      confidence: ctx.projection.confidence,
    });
  }

  return pockets;
}

// ─── Pitcher shape ────────────────────────────────────────────────────────

function buildPitcherShape(
  starter: StarterPreviewScore,
  teamId:  number
): PitcherShape {
  return {
    teamId,
    pitcherName:  starter.pitcherName,
    archetype:    classifyArchetype(starter),
    vulnerability: detectVulnerability(starter),
    deterioration: assessDeterioration(starter),
  };
}

function classifyArchetype(starter: StarterPreviewScore): PitcherArchetype {
  const kBB    = starter.keyStats?.kMinusBbPct;
  const avgIp  = starter.keyStats?.avgInningsPerStart;
  const era    = starter.keyStats?.era;
  const score  = starter.starterScore;

  if (kBB != null && kBB >= STARTER.HIGH_KBB_PCT) {
    return {
      label: "bat_misser",
      explanation:
        `High K-BB% (${(kBB * 100).toFixed(0)}%) — generates swings-and-misses ` +
        `above league average. Effective when ahead in counts.`,
    };
  }

  if (avgIp != null && avgIp >= STARTER.DURABLE_IP && score >= 55) {
    return {
      label: "ground_ball_stabilizer",
      explanation:
        `Durable (${avgIp.toFixed(1)} IP/gs) with solid efficiency — projects to ` +
        `work deep into games and limit damage through contact management.`,
    };
  }

  if (era != null && era >= STARTER.HIGH_ERA) {
    return {
      label: "fly_ball_risk",
      explanation:
        `ERA above average (${era.toFixed(2)}) suggests vulnerability to extra-base ` +
        `contact — home runs can snowball innings quickly.`,
    };
  }

  if (kBB != null && kBB < STARTER.LOW_KBB_PCT) {
    return {
      label: "command_technician",
      explanation:
        `Below-average strikeout-to-walk separation — relies on location and ` +
        `sequencing rather than pure swing-and-miss ability.`,
    };
  }

  return {
    label: "weak_contact",
    explanation:
      `Contact-suppression profile — does not dominate via strikeouts but limits ` +
      `hard contact through pitch efficiency and sequencing.`,
  };
}

function detectVulnerability(
  starter: StarterPreviewScore
): ArsenalVulnerability | null {
  const score = starter.starterScore;
  const era   = starter.keyStats?.era;
  const avgIp = starter.keyStats?.avgInningsPerStart;

  if (score <= STARTER.WEAK_SCORE) {
    return {
      title: "Significant starting risk",
      explanation:
        `Low StarterScore (${score}/100) — this pitcher is at or below replacement ` +
        `level in current form. Opposing offenses have a real opening tonight.`,
      confidence: starter.confidence,
    };
  }

  if (era != null && era >= STARTER.VULN_ERA) {
    return {
      title: "High ERA exposure",
      explanation:
        `${era.toFixed(2)} ERA points to consistent run-scoring episodes. Power ` +
        `lineups should target this starter aggressively in favorable counts.`,
      confidence: starter.confidence,
    };
  }

  if (avgIp != null && avgIp <= STARTER.SHORT_DURABILITY) {
    return {
      title: "Early exit risk",
      explanation:
        `Averaging only ${avgIp.toFixed(1)} innings per start — this pitcher ` +
        `frequently hands off to the bullpen before the sixth inning.`,
      confidence: starter.confidence,
    };
  }

  return null;
}

function assessDeterioration(starter: StarterPreviewScore): DeteriorationWatch {
  const score = starter.starterScore;
  const era   = starter.keyStats?.era;
  const avgIp = starter.keyStats?.avgInningsPerStart;

  if (score <= STARTER.DANGER_SCORE) {
    return {
      status: "danger",
      triggers: [
        `StarterScore ${score}/100`,
        ...(era    != null ? [`${era.toFixed(2)} ERA`]               : []),
        ...(avgIp  != null ? [`avg ${avgIp.toFixed(1)} IP/gs`]       : []),
      ],
      explanation:
        `Pitcher is significantly underperforming — pull decision may arrive ` +
        `before the fifth inning if first-inning command is shaky.`,
    };
  }

  if (score < STARTER.SLIPPING_MAX) {
    return {
      status: "slipping",
      triggers:
        starter.confidence === "low"
          ? ["limited data"]
          : [`StarterScore ${score}/100 (below league average)`],
      explanation:
        `Starter is below league-average projection — watch for early pitch-count ` +
        `elevation as the primary pull trigger tonight.`,
    };
  }

  return {
    status: "stable",
    triggers: [],
    explanation:
      `Starter is projected as capable — no deterioration flags at this time.`,
  };
}
