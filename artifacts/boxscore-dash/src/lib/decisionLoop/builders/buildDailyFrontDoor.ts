/**
 * buildDailyFrontDoor
 *
 * Scans the full day's PreviewGameContext slate and produces the DailyFrontDoor:
 *  - Board items: the most interesting games across each category
 *  - Favorite team briefs: focused summaries for favorited teams
 *  - Watchlist items: situational flags worth monitoring tonight
 *  - Model scorecard: stub until historical persistence is integrated
 *
 * All thresholds come from weights.ts.
 */

import type { PreviewGameContext } from "@/lib/preview/types";
import type {
  DailyFrontDoor,
  TonightsBoardItem,
  FavoriteTeamDailyBrief,
  WatchlistItem,
  ModelScorecard,
} from "../types/frontDoor";
import { buildPregameThesis } from "./buildPregameIntelligence";
import { EDGE, BOARD, BULLPEN }   from "../weights";

// ─── Public entry point ───────────────────────────────────────────────────

export function buildDailyFrontDoor(
  contexts:        PreviewGameContext[],
  favoriteTeamIds: number[],
  date?:           string
): DailyFrontDoor {
  const resolvedDate = date ?? new Date().toISOString().slice(0, 10);

  const boardItems = contexts.length >= BOARD.MIN_SLATE_SIZE
    ? buildBoardItems(contexts)
    : [];

  return {
    date:               resolvedDate,
    boardItems,
    favoriteTeamBriefs: buildFavoriteTeamBriefs(contexts, favoriteTeamIds),
    watchlistItems:     buildWatchlistItems(contexts),
    modelScorecard:     buildModelScorecard(),
  };
}

// ─── Board items ──────────────────────────────────────────────────────────

function buildBoardItems(contexts: PreviewGameContext[]): TonightsBoardItem[] {
  const items: TonightsBoardItem[] = [];

  // ── Best game: highest edgeScore with medium+ confidence ─────────────
  const bestGame = [...contexts]
    .filter(c => c.projection.confidence !== "low")
    .sort((a, b) => b.edgeIndicator.edgeScore - a.edgeIndicator.edgeScore)[0];

  if (bestGame && bestGame.edgeIndicator.edgeScore >= EDGE.LEAN_THRESHOLD) {
    const leanAbbr = bestGame.edgeIndicator.leanTeamId === bestGame.homeTeamId
      ? bestGame.homeTeamAbbr
      : bestGame.awayTeamAbbr;
    items.push({
      gamePk:   bestGame.gamePk,
      category: "best_game",
      title:    `Best Game: ${bestGame.awayTeamAbbr} @ ${bestGame.homeTeamAbbr}`,
      explanation:
        `${leanAbbr} carries the strongest model lean tonight ` +
        `(edgeScore ${bestGame.edgeIndicator.edgeScore.toFixed(1)}, ` +
        `${bestGame.projection.confidence} confidence).`,
    });
  }

  // ── Best pitching duel: archetype = "Pitching Duel" ──────────────────
  const duels = contexts.filter(
    c => c.predictedGameScript?.archetype === "Pitching Duel"
  );
  if (duels.length > 0) {
    const bestDuel = duels.sort((a, b) => {
      const aScore = (a.starterAdvantage?.homeStarter?.starterScore ?? 0)
                   + (a.starterAdvantage?.awayStarter?.starterScore ?? 0);
      const bScore = (b.starterAdvantage?.homeStarter?.starterScore ?? 0)
                   + (b.starterAdvantage?.awayStarter?.starterScore ?? 0);
      return bScore - aScore;
    })[0];

    const hScore = bestDuel.starterAdvantage?.homeStarter?.starterScore;
    const aScore = bestDuel.starterAdvantage?.awayStarter?.starterScore;
    const scoreStr = hScore != null && aScore != null
      ? ` (starter scores ${hScore}/${aScore})`
      : "";

    items.push({
      gamePk:   bestDuel.gamePk,
      category: "best_pitching_duel",
      title:    `Best Duel: ${bestDuel.awayTeamAbbr} @ ${bestDuel.homeTeamAbbr}`,
      explanation:
        `Both starters project as capable arms tonight${scoreStr} — ` +
        `low-scoring game expected.`,
    });
  }

  // ── Strongest lean: edgeScore ≥ STRONG_LEAN with medium+ confidence ──
  const strongLean = [...contexts]
    .filter(c =>
      c.edgeIndicator.edgeScore >= EDGE.STRONG_LEAN
      && c.projection.confidence !== "low"
    )
    .sort((a, b) => b.edgeIndicator.edgeScore - a.edgeIndicator.edgeScore)[0];

  if (strongLean && strongLean !== bestGame) {
    const leanAbbr = strongLean.edgeIndicator.leanTeamId === strongLean.homeTeamId
      ? strongLean.homeTeamAbbr
      : strongLean.awayTeamAbbr;
    items.push({
      gamePk:   strongLean.gamePk,
      category: "strongest_lean",
      title:    `${strongLean.edgeIndicator.leanLabel}: ${leanAbbr}`,
      explanation:
        `Model's strongest directional lean of the day — ` +
        `${leanAbbr} with ${strongLean.projection.confidence} confidence ` +
        `(${(Math.max(strongLean.projection.homeWinProb, strongLean.projection.awayWinProb) * 100).toFixed(0)}% win prob).`,
    });
  }

  // ── Most fragile favorite: edgeScore ≥ UPSET_THRESHOLD + low confidence
  const fragileFav = [...contexts]
    .filter(c =>
      c.edgeIndicator.edgeScore >= EDGE.UPSET_THRESHOLD
      && c.projection.confidence === "low"
    )
    .sort((a, b) => b.edgeIndicator.edgeScore - a.edgeIndicator.edgeScore)[0];

  if (fragileFav) {
    const leanAbbr = fragileFav.edgeIndicator.leanTeamId === fragileFav.homeTeamId
      ? fragileFav.homeTeamAbbr
      : fragileFav.awayTeamAbbr;
    const undogAbbr = leanAbbr === fragileFav.homeTeamAbbr
      ? fragileFav.awayTeamAbbr
      : fragileFav.homeTeamAbbr;
    items.push({
      gamePk:   fragileFav.gamePk,
      category: "most_fragile_favorite",
      title:    `Upset Alert: ${undogAbbr} @ ${leanAbbr}`,
      explanation:
        `${leanAbbr} is the paper favorite but data confidence is low — ` +
        `${undogAbbr} has a real opening tonight.`,
    });
  }

  // ── Biggest bullpen risk: widest freshness gap ────────────────────────
  const bpGames = contexts.filter(c => c.bullpenDifferential != null);
  if (bpGames.length > 0) {
    const bpRisk = [...bpGames].sort((a, b) => {
      const gapA = Math.abs(
        (a.bullpenDifferential!.homeBullpen.freshnessScore)
        - (a.bullpenDifferential!.awayBullpen.freshnessScore)
      );
      const gapB = Math.abs(
        (b.bullpenDifferential!.homeBullpen.freshnessScore)
        - (b.bullpenDifferential!.awayBullpen.freshnessScore)
      );
      return gapB - gapA;
    })[0];

    const bpHome  = bpRisk.bullpenDifferential!.homeBullpen.freshnessScore;
    const bpAway  = bpRisk.bullpenDifferential!.awayBullpen.freshnessScore;
    const gap     = Math.abs(bpHome - bpAway);
    const tiredAbbr = bpHome < bpAway ? bpRisk.homeTeamAbbr : bpRisk.awayTeamAbbr;

    if (gap >= BULLPEN.WATCHLIST_GAP) {
      items.push({
        gamePk:   bpRisk.gamePk,
        category: "biggest_bullpen_risk",
        title:    `BP Risk: ${tiredAbbr} in ${bpRisk.awayTeamAbbr} @ ${bpRisk.homeTeamAbbr}`,
        explanation:
          `${tiredAbbr}'s bullpen enters tonight with the widest freshness gap on ` +
          `the slate (${gap.toFixed(0)}-point differential) — late-inning exposure is real.`,
      });
    }
  }

  // ── Most volatile: archetype = "Volatile Scoring Spot" ───────────────
  const volatile = contexts.find(
    c => c.predictedGameScript?.archetype === "Volatile Scoring Spot"
  );
  if (volatile) {
    items.push({
      gamePk:   volatile.gamePk,
      category: "most_volatile",
      title:    `High O/U Spot: ${volatile.awayTeamAbbr} @ ${volatile.homeTeamAbbr}`,
      explanation:
        volatile.predictedGameScript?.script ??
        "One or both starters project for early command issues — elevated run environment expected.",
    });
  }

  return items;
}

// ─── Favorite team briefs ─────────────────────────────────────────────────

function buildFavoriteTeamBriefs(
  contexts:        PreviewGameContext[],
  favoriteTeamIds: number[]
): FavoriteTeamDailyBrief[] {
  return favoriteTeamIds.flatMap(teamId => {
    const ctx = contexts.find(
      c => c.homeTeamId === teamId || c.awayTeamId === teamId
    );
    if (!ctx) return [];

    const isHome    = ctx.homeTeamId === teamId;
    const opponent  = isHome
      ? `vs ${ctx.awayTeamAbbr}`
      : `@ ${ctx.homeTeamAbbr}`;

    const thesis    = buildPregameThesis(ctx);

    const bpFresh   = isHome
      ? ctx.bullpenDifferential?.homeBullpen.freshnessScore
      : ctx.bullpenDifferential?.awayBullpen.freshnessScore;
    const bullpenStatus = bpFresh != null
      ? `BP freshnessScore ${bpFresh} — ${bpFresh >= 60 ? "top arms rested" : bpFresh >= 45 ? "moderate workload" : "overworked — late-inning risk"}.`
      : "Bullpen data unavailable.";

    return [{
      teamId,
      opponent,
      thesis:       thesis.coreThesis,
      biggestRisk:  thesis.whatBreaksIt,
      bullpenStatus,
      keyMatchup:   ctx.keyMatchupSpotlight?.title ?? "",
      confidence:   ctx.projection.confidence,
    }];
  });
}

// ─── Watchlist items ──────────────────────────────────────────────────────

function buildWatchlistItems(contexts: PreviewGameContext[]): WatchlistItem[] {
  const items: WatchlistItem[] = [];

  for (const ctx of contexts) {
    if (items.length >= BOARD.MAX_WATCHLIST_ITEMS) break;

    // Upset watch → team watchlist
    if (ctx.predictedGameScript?.archetype === "Upset Watch") {
      const leanAbbr = ctx.edgeIndicator.leanTeamId === ctx.homeTeamId
        ? ctx.homeTeamAbbr
        : ctx.awayTeamAbbr;
      const undogAbbr = leanAbbr === ctx.homeTeamAbbr
        ? ctx.awayTeamAbbr
        : ctx.homeTeamAbbr;
      items.push({
        type:   "team",
        label:  undogAbbr,
        reason: `Low-confidence upset candidate in ${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr} — genuine opening exists.`,
      });
      continue;
    }

    // Weak starter → pitcher watchlist
    const weakHome = ctx.starterAdvantage?.homeStarter?.starterScore ?? 100;
    const weakAway = ctx.starterAdvantage?.awayStarter?.starterScore ?? 100;
    const weakStarter =
      weakHome < 40 ? ctx.starterAdvantage?.homeStarter :
      weakAway < 40 ? ctx.starterAdvantage?.awayStarter : null;
    if (weakStarter) {
      items.push({
        type:   "pitcher",
        label:  weakStarter.pitcherName,
        reason: `StarterScore ${weakStarter.starterScore}/100 — expect early bullpen exposure and potential run-scoring opportunities.`,
      });
      continue;
    }

    // Overworked bullpen → bullpen_spot watchlist
    const bp = ctx.bullpenDifferential;
    if (bp) {
      const minFresh  = Math.min(
        bp.homeBullpen.freshnessScore,
        bp.awayBullpen.freshnessScore
      );
      const tiredAbbr = bp.homeBullpen.freshnessScore < bp.awayBullpen.freshnessScore
        ? ctx.homeTeamAbbr
        : ctx.awayTeamAbbr;
      if (minFresh < BULLPEN.OVERWORKED_SCORE) {
        items.push({
          type:   "bullpen_spot",
          label:  `${tiredAbbr} bullpen`,
          reason: `FreshnessScore ${minFresh} — overworked arms likely to face high-leverage situations tonight.`,
        });
      }
    }
  }

  return items;
}

// ─── Model scorecard (stub) ───────────────────────────────────────────────

function buildModelScorecard(): ModelScorecard {
  // Requires a historical result persistence layer — will be populated in a
  // future prompt when the Outcome Review Engine writes back to storage.
  return {
    recentCalls: [],
    summary:
      "Model scorecard requires historical game results — will populate once " +
      "the outcome review layer is connected.",
  };
}

