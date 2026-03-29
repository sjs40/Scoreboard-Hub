/**
 * WatchlistScreen — personalized monitoring board.
 *
 * Data comes entirely from buildDailyFrontDoor() + usePreviewContexts():
 *   A. Your Teams        — team picker + followed teams list
 *   B. Team Briefs       — daily brief per followed team that has a game today
 *   C. Pitcher Situations— tonight's relevant starter situations (from watchlistItems)
 *   D. Game Types        — situational game types to watch (from watchlistItems)
 *   E. Alerts            — high-signal bullpen / team alerts (from watchlistItems)
 *
 * Sections B–E are hidden when there is no preview data (pre-fetched contexts
 * not yet available). This keeps the screen from feeling dead on first load.
 */

import { useState, useMemo } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { TeamPicker } from "@/components/TeamPicker";
import { usePreviewContexts } from "@/hooks/usePreviewContexts";
import { buildDailyFrontDoor } from "@/lib/decisionLoop";
import type { WatchlistItem } from "@/lib/decisionLoop";
import type { PreviewGameContext } from "@/lib/preview";

// ─── Shared helpers ───────────────────────────────────────────────────────────

function SectionLabel({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-[13px] font-bold text-gray-400 uppercase tracking-widest">{title}</h2>
      {subtitle && <p className="text-[11px] text-gray-600 mt-0.5">{subtitle}</p>}
    </div>
  );
}

function Divider() {
  return <div className="h-px bg-gray-800/70 my-5" />;
}

// ─── A. Your Teams ────────────────────────────────────────────────────────────

function YourTeamsSection({
  favorites,
  onToggle,
  canAddMore,
}: {
  favorites: string[];
  onToggle: (team: string) => void;
  canAddMore: boolean;
}) {
  const [showPicker, setShowPicker] = useState(favorites.length === 0);

  return (
    <div>
      <SectionLabel
        title="Your Teams"
        subtitle={favorites.length > 0 ? `${favorites.length} of 3 followed` : "Follow up to 3 teams"}
      />

      {favorites.length > 0 && (
        <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 overflow-hidden mb-3">
          {favorites.map((team, idx) => (
            <div
              key={team}
              className={`flex items-center justify-between px-4 py-3 ${
                idx < favorites.length - 1 ? "border-b border-blue-500/10" : ""
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400/60" />
                <span className="text-[14px] font-semibold text-blue-100">{team}</span>
              </div>
              <button
                onClick={() => onToggle(team)}
                className="text-[11px] text-gray-600 font-medium active:text-red-400 transition-colors px-1 py-1"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={() => setShowPicker((v) => !v)}
        className="flex items-center justify-between w-full px-4 py-3 rounded-2xl border border-gray-700/40 bg-gray-800/70 active:opacity-70"
      >
        <span className="text-[13px] font-medium text-gray-400">
          {favorites.length === 0 ? "Follow teams…" : showPicker ? "Done" : "Edit teams"}
        </span>
        {showPicker ? (
          <ChevronUp className="w-4 h-4 text-gray-600" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-600" />
        )}
      </button>

      {showPicker && (
        <div className="mt-3">
          <TeamPicker favorites={favorites} onToggle={onToggle} canAddMore={canAddMore} />
        </div>
      )}
    </div>
  );
}

// ─── B. Team Briefs ────────────────────────────────────────────────────────────

const CONF_COLOR: Record<string, string> = {
  high:   "text-green-400",
  medium: "text-gray-400",
  low:    "text-orange-400",
};

function TeamBriefsSection({
  favorites,
  contexts,
}: {
  favorites: string[];
  contexts: PreviewGameContext[];
}) {
  const favoriteTeamIds = useMemo(() => {
    const ids: number[] = [];
    for (const abbr of favorites) {
      for (const ctx of contexts) {
        if (ctx.homeTeamAbbr === abbr) { ids.push(ctx.homeTeamId); break; }
        if (ctx.awayTeamAbbr === abbr) { ids.push(ctx.awayTeamId); break; }
      }
    }
    return ids;
  }, [favorites, contexts]);

  const frontDoor = useMemo(
    () => buildDailyFrontDoor(contexts, favoriteTeamIds),
    [contexts, favoriteTeamIds]
  );

  const briefs = frontDoor.favoriteTeamBriefs;
  if (briefs.length === 0) return null;

  return (
    <div>
      <Divider />
      <SectionLabel title="Team Briefs" subtitle="Tonight's outlook for your teams" />
      <div className="space-y-3">
        {briefs.map((brief, i) => (
          <div
            key={i}
            className="rounded-2xl border border-blue-500/15 bg-blue-500/5 px-4 py-3 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-blue-400/60 uppercase tracking-widest">
                {brief.opponent}
              </span>
              <span className={`text-[10px] font-semibold ${CONF_COLOR[brief.confidence]}`}>
                {brief.confidence} conf
              </span>
            </div>
            <p className="text-[13px] text-white font-medium leading-snug">{brief.thesis}</p>
            {brief.bullpenStatus && (
              <p className="text-[10px] text-gray-500 leading-snug">{brief.bullpenStatus}</p>
            )}
            {brief.biggestRisk && (
              <p className="text-[11px] text-orange-400/70 leading-snug">⚠ {brief.biggestRisk}</p>
            )}
            {brief.keyMatchup && (
              <p className="text-[10px] text-blue-400/60 leading-snug">🔎 {brief.keyMatchup}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── C/D/E. Watchlist items grouped by type ───────────────────────────────────

const WATCHLIST_ICON: Record<string, string> = {
  team:         "🔍",
  game_type:    "📊",
  pitcher:      "⚾",
  bullpen_spot: "🔥",
};

function WatchlistItemRow({ item }: { item: WatchlistItem }) {
  const icon = WATCHLIST_ICON[item.type] ?? "📌";
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-gray-800/60 last:border-0">
      <span className="shrink-0 text-sm mt-0.5">{icon}</span>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-white leading-snug">{item.label}</p>
        <p className="text-[11px] text-gray-500 leading-snug mt-0.5">{item.reason}</p>
      </div>
    </div>
  );
}

function WatchlistItemGroup({
  title,
  subtitle,
  items,
  emptyLabel,
}: {
  title: string;
  subtitle?: string;
  items: WatchlistItem[];
  emptyLabel?: string;
}) {
  if (items.length === 0 && !emptyLabel) return null;

  return (
    <div>
      <Divider />
      <SectionLabel title={title} subtitle={subtitle} />
      {items.length > 0 ? (
        <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden px-4 py-1">
          {items.map((item, i) => (
            <WatchlistItemRow key={i} item={item} />
          ))}
        </div>
      ) : (
        emptyLabel && (
          <p className="text-[12px] text-gray-700 px-1">{emptyLabel}</p>
        )
      )}
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

interface WatchlistScreenProps {
  favorites: string[];
  onToggle:  (team: string) => void;
  canAddMore: boolean;
}

export function WatchlistScreen({ favorites, onToggle, canAddMore }: WatchlistScreenProps) {
  const { data: contexts = [] } = usePreviewContexts();

  // Build front door for all watchlist items
  const favoriteTeamIds = useMemo(() => {
    const ids: number[] = [];
    for (const abbr of favorites) {
      for (const ctx of contexts) {
        if (ctx.homeTeamAbbr === abbr) { ids.push(ctx.homeTeamId); break; }
        if (ctx.awayTeamAbbr === abbr) { ids.push(ctx.awayTeamId); break; }
      }
    }
    return ids;
  }, [favorites, contexts]);

  const frontDoor = useMemo(
    () => buildDailyFrontDoor(contexts, favoriteTeamIds),
    [contexts, favoriteTeamIds]
  );

  const watchItems = frontDoor.watchlistItems;
  const pitcherItems   = watchItems.filter((i) => i.type === "pitcher");
  const gameTypeItems  = watchItems.filter((i) => i.type === "game_type");
  const alertItems     = watchItems.filter((i) => i.type === "bullpen_spot" || i.type === "team");

  const hasContexts = contexts.length > 0;

  return (
    <div className="px-4 pb-8">
      <div className="pt-6 pb-5">
        <h1 className="text-[28px] font-bold text-white tracking-tight">Watchlist</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your personalized monitoring board</p>
      </div>

      {/* A. Your Teams */}
      <YourTeamsSection
        favorites={favorites}
        onToggle={onToggle}
        canAddMore={canAddMore}
      />

      {/* B. Team Briefs — only if favorites set and previews loaded */}
      {favorites.length > 0 && hasContexts && (
        <TeamBriefsSection favorites={favorites} contexts={contexts} />
      )}

      {/* C. Pitcher Situations Tonight */}
      {hasContexts && (
        <WatchlistItemGroup
          title="Pitcher Situations"
          subtitle="Tonight's notable starter angles"
          items={pitcherItems}
        />
      )}

      {/* D. Watched Game Types */}
      {hasContexts && (
        <WatchlistItemGroup
          title="Game Types Tonight"
          subtitle="Situational matchup classes worth tracking"
          items={gameTypeItems}
        />
      )}

      {/* E. Alerts */}
      {hasContexts && alertItems.length > 0 && (
        <WatchlistItemGroup
          title="Alerts"
          subtitle="High-signal situations from tonight's slate"
          items={alertItems}
        />
      )}

      {/* No data state */}
      {!hasContexts && favorites.length === 0 && (
        <>
          <Divider />
          <div className="rounded-2xl border border-dashed border-gray-700/50 px-4 py-8 text-center">
            <p className="text-[13px] text-gray-600 mb-1">Follow a team to get started</p>
            <p className="text-[11px] text-gray-700 leading-snug">
              Your personalized team briefs, pitcher situations, and alerts will appear here once you follow a team.
            </p>
          </div>
        </>
      )}

      {!hasContexts && favorites.length > 0 && (
        <>
          <Divider />
          <div className="rounded-2xl border border-gray-700/40 bg-gray-800/40 px-4 py-5 text-center">
            <p className="text-[12px] text-gray-600">Loading tonight's intel for your teams…</p>
          </div>
        </>
      )}

      {/* Preferences note at bottom */}
      {hasContexts && (
        <>
          <Divider />
          <div className="rounded-2xl border border-gray-700/30 bg-gray-900/30 px-4 py-3">
            <p className="text-[10px] text-gray-600 uppercase tracking-widest font-bold mb-1">Preferences</p>
            <p className="text-[11px] text-gray-700 leading-relaxed">
              Followed teams and saved angles are managed here.
              Pitcher tracking and angle bookmarks are planned for a future update.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
