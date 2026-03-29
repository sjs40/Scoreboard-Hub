/**
 * DailyFrontDoorSection — Module 1: Daily Front Door
 *
 * Renders Tonight's Board, Favorite Team Brief, Watchlist, and Model Scorecard
 * above the game list in TodayScreen.  Hidden entirely when there are fewer
 * than 3 games (no signal) or all games are final/live.
 *
 * Data flow: usePreviewContexts() → buildDailyFrontDoor() → render
 */

import { useMemo } from "react";
import { buildDailyFrontDoor, getModelScorecard } from "@/lib/decisionLoop";
import type {
  TonightsBoardItem,
  FavoriteTeamDailyBrief,
  WatchlistItem,
} from "@/lib/decisionLoop";
import type { PreviewGameContext } from "@/lib/preview";

// ─── Style maps ───────────────────────────────────────────────────────────────

const BOARD_ITEM_STYLE: Record<string, { bg: string; text: string; border: string; label: string }> = {
  best_game:             { bg: "bg-blue-500/10",    text: "text-blue-400",   border: "border-blue-500/25",   label: "Best Game"        },
  best_pitching_duel:    { bg: "bg-purple-500/10",  text: "text-purple-400", border: "border-purple-500/25", label: "Pitching Duel"    },
  strongest_lean:        { bg: "bg-green-500/10",   text: "text-green-400",  border: "border-green-500/25",  label: "Strong Lean"      },
  most_fragile_favorite: { bg: "bg-orange-500/10",  text: "text-orange-400", border: "border-orange-500/25", label: "Upset Alert"      },
  biggest_bullpen_risk:  { bg: "bg-yellow-500/10",  text: "text-yellow-400", border: "border-yellow-500/25", label: "Bullpen Risk"     },
  most_volatile:         { bg: "bg-red-500/10",     text: "text-red-400",    border: "border-red-500/25",    label: "Volatile"         },
};

const CONF_COLOR: Record<string, string> = {
  high:   "text-green-400",
  medium: "text-gray-400",
  low:    "text-orange-400",
};

const WATCHLIST_ICON: Record<string, string> = {
  team:         "🔍",
  game_type:    "📊",
  pitcher:      "⚾",
  bullpen_spot: "🔥",
};

const SCORECARD_RESULT_COLOR: Record<string, string> = {
  nailed: "text-green-400 bg-green-500/10 border-green-500/20",
  mixed:  "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  missed: "text-red-400 bg-red-500/10 border-red-500/20",
};

// ─── Tonight's Board chip ─────────────────────────────────────────────────────

function BoardChip({ item, ctx }: { item: TonightsBoardItem; ctx: PreviewGameContext | undefined }) {
  const s = BOARD_ITEM_STYLE[item.category] ?? BOARD_ITEM_STYLE.best_game;
  const matchup = ctx ? `${ctx.awayTeamAbbr} @ ${ctx.homeTeamAbbr}` : "—";
  return (
    <div className={`shrink-0 rounded-xl border ${s.bg} ${s.border} px-3 py-2.5 min-w-[144px] max-w-[180px]`}>
      <div className={`text-[9px] font-bold uppercase tracking-widest mb-1 ${s.text}`}>{s.label}</div>
      <div className="text-[13px] font-bold text-white mb-0.5 leading-tight">{matchup}</div>
      <p className="text-[10px] text-gray-500 leading-snug line-clamp-2">{item.explanation}</p>
    </div>
  );
}

// ─── Favorite Team Brief card ─────────────────────────────────────────────────

function FavoriteBriefCard({ brief }: { brief: FavoriteTeamDailyBrief }) {
  return (
    <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 overflow-hidden">
      <div className="px-4 pt-3 pb-1 flex items-center justify-between border-b border-blue-500/10">
        <span className="text-[9px] font-bold text-blue-400 uppercase tracking-widest">Your Team Tonight</span>
        <span className={`text-[10px] font-semibold ${CONF_COLOR[brief.confidence]}`}>
          {brief.confidence} conf
        </span>
      </div>
      <div className="px-4 py-3 space-y-2">
        <div>
          <span className="text-[10px] font-bold text-gray-600 uppercase tracking-wide">
            {brief.opponent}
          </span>
        </div>
        <p className="text-[13px] text-white font-medium leading-snug">{brief.thesis}</p>
        {brief.biggestRisk && (
          <p className="text-[11px] text-orange-400/80 leading-snug">⚠ {brief.biggestRisk}</p>
        )}
        {brief.bullpenStatus && (
          <p className="text-[10px] text-gray-500 leading-snug">{brief.bullpenStatus}</p>
        )}
        {brief.keyMatchup && (
          <p className="text-[10px] text-blue-400/70 leading-snug">🔎 {brief.keyMatchup}</p>
        )}
      </div>
    </div>
  );
}

// ─── Watchlist row ────────────────────────────────────────────────────────────

function WatchlistRow({ item }: { item: WatchlistItem }) {
  const icon = WATCHLIST_ICON[item.type] ?? "📌";
  return (
    <div className="flex items-start gap-2.5 py-2 border-b border-gray-800/60 last:border-0">
      <span className="shrink-0 text-sm mt-0.5">{icon}</span>
      <div className="flex-1 min-w-0">
        <span className="text-[12px] font-semibold text-white">{item.label}</span>
        <p className="text-[11px] text-gray-500 leading-snug mt-0.5">{item.reason}</p>
      </div>
    </div>
  );
}

// ─── Model Scorecard strip ────────────────────────────────────────────────────

function ModelScorecardStrip() {
  const scorecard = useMemo(() => getModelScorecard(), []);
  const { recentCalls, summary } = scorecard;

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40 flex items-center justify-between">
        <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Model Scorecard</span>
        {recentCalls.length > 0 && (
          <div className="flex gap-1">
            {recentCalls.slice(0, 7).map((c, i) => (
              <span
                key={i}
                className={`w-1.5 h-1.5 rounded-full ${
                  c.result === "nailed" ? "bg-green-400" :
                  c.result === "mixed"  ? "bg-yellow-400" :
                  "bg-red-400"
                }`}
              />
            ))}
          </div>
        )}
      </div>
      <div className="px-4 py-3">
        {recentCalls.length > 0 ? (
          <div className="space-y-1.5">
            <div className="flex gap-1.5 flex-wrap">
              {recentCalls.slice(0, 5).map((c, i) => (
                <span
                  key={i}
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${SCORECARD_RESULT_COLOR[c.result] ?? ""}`}
                >
                  {c.leanTeam} {c.result === "nailed" ? "✓" : c.result === "mixed" ? "~" : "✗"}
                </span>
              ))}
            </div>
            <p className="text-[10px] text-gray-600 leading-relaxed mt-1">{summary}</p>
          </div>
        ) : (
          <p className="text-[11px] text-gray-600 leading-relaxed">{summary}</p>
        )}
      </div>
    </div>
  );
}

// ─── Main section ─────────────────────────────────────────────────────────────

interface DailyFrontDoorSectionProps {
  contexts:  PreviewGameContext[];
  favorites: string[];          // team abbreviations from useFavorites()
}

export function DailyFrontDoorSection({ contexts, favorites }: DailyFrontDoorSectionProps) {
  // Map favorite abbreviations → team IDs using available contexts
  const favoriteTeamIds = useMemo(() => {
    const ids: number[] = [];
    for (const abbr of favorites) {
      for (const ctx of contexts) {
        if (ctx.homeTeamAbbr === abbr) { ids.push(ctx.homeTeamId); break; }
        if (ctx.awayTeamAbbr === abbr) { ids.push(ctx.awayTeamId); break; }
      }
    }
    return ids;
  }, [contexts, favorites]);

  const frontDoor = useMemo(
    () => buildDailyFrontDoor(contexts, favoriteTeamIds),
    [contexts, favoriteTeamIds]
  );

  // Build gamePk → context map for board chips
  const ctxByPk = useMemo(() => {
    const m = new Map<number, PreviewGameContext>();
    contexts.forEach((c) => m.set(c.gamePk, c));
    return m;
  }, [contexts]);

  const hasBoard    = frontDoor.boardItems.length > 0;
  const hasFavBrief = frontDoor.favoriteTeamBriefs.length > 0;
  const hasWatch    = frontDoor.watchlistItems.length > 0;

  // Nothing to show — hide entire section
  if (!hasBoard && !hasFavBrief && !hasWatch) return null;

  return (
    <div className="space-y-4">

      {/* ── Tonight's Board ── */}
      {hasBoard && (
        <div>
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-2.5 px-4">
            Tonight's Board
          </p>
          <div className="flex gap-2.5 overflow-x-auto px-4 pb-1 scrollbar-hide snap-x snap-mandatory">
            {frontDoor.boardItems.map((item) => (
              <div key={`${item.gamePk}-${item.category}`} className="snap-start">
                <BoardChip item={item} ctx={ctxByPk.get(item.gamePk)} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Favorite Team Daily Brief ── */}
      {hasFavBrief && (
        <div className="px-4">
          <FavoriteBriefCard brief={frontDoor.favoriteTeamBriefs[0]} />
        </div>
      )}

      {/* ── Watchlist Highlights (max 2) ── */}
      {hasWatch && (
        <div className="px-4">
          <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-700/40">
              <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Watch Tonight</span>
            </div>
            <div className="px-4 py-1">
              {frontDoor.watchlistItems.slice(0, 2).map((item, i) => (
                <WatchlistRow key={i} item={item} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Model Scorecard ── */}
      <div className="px-4">
        <ModelScorecardStrip />
      </div>

    </div>
  );
}
