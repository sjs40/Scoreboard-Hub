/**
 * WatchlistScreen — repurposes the old Favorites tab.
 *
 * Structured around personalized monitoring with progressive disclosure:
 *   1. Your Teams   — favorite teams (migratable from old Favorites data)
 *   2. Team Brief   — daily brief for each followed team (from DailyFrontDoor)
 *   3. Followed Pitchers — shell (future: tracked SP/RP)
 *   4. Saved Angles — shell (future: custom angles saved from intel)
 */

import { useState } from "react";
import { useMemo } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { TeamPicker } from "@/components/TeamPicker";
import { usePreviewContexts } from "@/hooks/usePreviewContexts";
import { buildDailyFrontDoor } from "@/lib/decisionLoop";
import type { PreviewGameContext } from "@/lib/preview";

// ─── Shared helpers ───────────────────────────────────────────────────────────

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-3 mt-1">
      <h2 className="text-[13px] font-bold text-gray-400 uppercase tracking-widest">{title}</h2>
      {subtitle && <p className="text-[11px] text-gray-600 mt-0.5">{subtitle}</p>}
    </div>
  );
}

function Divider() {
  return <div className="h-px bg-gray-800/80 my-5" />;
}

// ─── Section 1: Your Teams ────────────────────────────────────────────────────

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
      <SectionHeader
        title="Your Teams"
        subtitle={favorites.length > 0 ? `${favorites.length} of 3 followed` : undefined}
      />

      {/* Active teams */}
      {favorites.length > 0 && (
        <div className="rounded-2xl border border-blue-500/25 bg-blue-500/5 overflow-hidden mb-3">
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

      {/* Toggle team picker */}
      <button
        onClick={() => setShowPicker((v) => !v)}
        className="flex items-center justify-between w-full px-4 py-3 rounded-2xl border border-gray-700/40 bg-gray-800/70 active:opacity-70"
      >
        <span className="text-[13px] font-medium text-gray-400">
          {favorites.length === 0 ? "Follow teams…" : "Edit teams"}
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

// ─── Section 2: Team Brief (from DailyFrontDoor) ─────────────────────────────

function TeamBriefSection({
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

  const CONF_COLOR: Record<string, string> = {
    high:   "text-green-400",
    medium: "text-gray-400",
    low:    "text-orange-400",
  };

  return (
    <div>
      <Divider />
      <SectionHeader title="Today's Briefs" subtitle="Your teams tonight" />
      <div className="space-y-3">
        {briefs.map((brief, i) => (
          <div
            key={i}
            className="rounded-2xl border border-blue-500/15 bg-blue-500/5 px-4 py-3 space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-blue-400/70 uppercase tracking-widest">
                {brief.opponent}
              </span>
              <span className={`text-[10px] font-semibold ${CONF_COLOR[brief.confidence]}`}>
                {brief.confidence} conf
              </span>
            </div>
            <p className="text-[13px] text-white font-medium leading-snug">{brief.thesis}</p>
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

// ─── Section 3: Followed Pitchers (shell) ─────────────────────────────────────

function FollowedPitchersSection() {
  return (
    <div>
      <Divider />
      <SectionHeader title="Followed Pitchers" />
      <div className="rounded-2xl border border-dashed border-gray-700/50 px-4 py-6 text-center">
        <p className="text-[13px] text-gray-600 mb-1">No pitchers followed yet</p>
        <p className="text-[11px] text-gray-700 leading-snug">
          Pitcher tracking is coming soon — you'll be able to follow starters and get
          durability alerts before they take the mound.
        </p>
      </div>
    </div>
  );
}

// ─── Section 4: Saved Angles (shell) ─────────────────────────────────────────

function SavedAnglesSection() {
  return (
    <div>
      <Divider />
      <SectionHeader title="Saved Angles" />
      <div className="rounded-2xl border border-dashed border-gray-700/50 px-4 py-6 text-center">
        <p className="text-[13px] text-gray-600 mb-1">No saved angles</p>
        <p className="text-[11px] text-gray-700 leading-snug">
          Saved angles let you bookmark specific pregame theses and track whether they
          played out. Coming in a future update.
        </p>
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

interface WatchlistScreenProps {
  favorites: string[];
  onToggle: (team: string) => void;
  canAddMore: boolean;
}

export function WatchlistScreen({ favorites, onToggle, canAddMore }: WatchlistScreenProps) {
  const { data: contexts = [] } = usePreviewContexts();

  return (
    <div className="px-4 pb-8">
      <div className="pt-6 pb-5">
        <h1 className="text-[28px] font-bold text-white tracking-tight">Watchlist</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your personal monitoring board</p>
      </div>

      {/* 1. Your Teams */}
      <YourTeamsSection
        favorites={favorites}
        onToggle={onToggle}
        canAddMore={canAddMore}
      />

      {/* 2. Today's Team Briefs (only when previews are loaded and favorites are set) */}
      {favorites.length > 0 && contexts.length > 0 && (
        <TeamBriefSection favorites={favorites} contexts={contexts} />
      )}

      {/* 3. Followed Pitchers (shell) */}
      <FollowedPitchersSection />

      {/* 4. Saved Angles (shell) */}
      <SavedAnglesSection />
    </div>
  );
}
