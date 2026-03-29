/**
 * MoreScreen — secondary utilities, standings, scorecard, settings.
 *
 * Sections (accordion layout):
 *   1. Standings+    — full 6-division standings, inline expandable
 *   2. Model Scorecard — decision loop tracking
 *   3. Settings      — preferences & configuration (placeholder)
 *   4. Saved Preferences — followed teams + watchlist summary
 */

import { useState, useMemo } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useStandings } from "@/hooks/useStandings";
import { usePreviewContexts } from "@/hooks/usePreviewContexts";
import { getModelScorecard, buildDailyFrontDoor } from "@/lib/decisionLoop";
import type { StandingsEntry } from "@/types";

// ─── Shared accordion wrapper ─────────────────────────────────────────────────

function Accordion({
  title,
  subtitle,
  badge,
  open,
  onToggle,
  children,
}: {
  title:    string;
  subtitle: string;
  badge?:   React.ReactNode;
  open:     boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden mb-3">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-4 py-4 active:opacity-60"
      >
        <div className="flex-1 text-left min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-white">{title}</span>
            {badge}
          </div>
          <p className="text-[11px] text-gray-600 mt-0.5">{subtitle}</p>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-gray-600 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-600 shrink-0" />
        )}
      </button>
      {open && <div className="border-t border-gray-700/40">{children}</div>}
    </div>
  );
}

// ─── 1. Standings+ ────────────────────────────────────────────────────────────

function DivisionTable({
  division,
}: {
  division: { name: string; teams: StandingsEntry[] };
}) {
  return (
    <div className="border-b border-gray-700/30 last:border-0">
      {/* Division header */}
      <div className="px-4 py-2.5 flex items-center justify-between border-b border-gray-700/25 bg-gray-900/30">
        <span className="text-[9px] font-bold text-gray-600 uppercase tracking-widest">{division.name}</span>
        <div className="flex gap-3 pr-1">
          <span className="w-6 text-center text-[9px] font-bold text-gray-700 uppercase">W</span>
          <span className="w-6 text-center text-[9px] font-bold text-gray-700 uppercase">L</span>
          <span className="w-10 text-center text-[9px] font-bold text-gray-700 uppercase">GB</span>
          <span className="w-7 text-center text-[9px] font-bold text-gray-700 uppercase">Pct</span>
        </div>
      </div>

      {division.teams.map((entry, idx) => {
        const pct = entry.wins + entry.losses > 0
          ? (entry.wins / (entry.wins + entry.losses)).toFixed(3).replace(/^0/, "")
          : ".000";
        return (
          <div
            key={entry.abbr}
            className={`flex items-center px-4 py-2.5 ${
              idx < division.teams.length - 1 ? "border-b border-gray-800/60" : ""
            } ${idx === 0 ? "bg-gray-800/20" : ""}`}
          >
            <div className="flex-1 flex items-center gap-2.5 min-w-0">
              <span className={`text-[10px] w-4 text-right shrink-0 tabular-nums ${idx === 0 ? "text-gray-500" : "text-gray-700"}`}>
                {idx + 1}
              </span>
              <span className={`text-[14px] font-bold tracking-wide ${idx === 0 ? "text-white" : "text-gray-400"}`}>
                {entry.abbr}
              </span>
              <span className="text-[11px] text-gray-600 truncate">{entry.team}</span>
            </div>
            <div className="flex gap-3 pr-1 shrink-0">
              <span className={`w-6 text-center text-[13px] font-semibold tabular-nums ${idx === 0 ? "text-white" : "text-gray-400"}`}>
                {entry.wins}
              </span>
              <span className="w-6 text-center text-[13px] text-gray-600 tabular-nums">{entry.losses}</span>
              <span className="w-10 text-center text-[12px] text-gray-600 tabular-nums">
                {entry.gamesBack === "-" ? (
                  <span className="font-bold text-blue-400/50">—</span>
                ) : entry.gamesBack}
              </span>
              <span className="w-7 text-center text-[11px] text-gray-700 tabular-nums">{pct}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StandingsPlusContent() {
  const { data: divisions, isLoading, isError, refetch } = useStandings();
  const season = new Date().getFullYear();

  if (isLoading) {
    return (
      <div className="px-4 py-6">
        <div className="animate-pulse space-y-2">
          {[...Array(4)].map((_, i) => <div key={i} className="h-8 bg-gray-700/40 rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="px-4 py-6 text-center">
        <p className="text-gray-600 text-sm mb-3">Couldn't load standings</p>
        <button
          onClick={() => refetch()}
          className="px-4 py-2 rounded-xl bg-gray-900 border border-gray-700 text-xs text-gray-400 active:opacity-70"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="px-4 pt-2.5 pb-1 flex items-center justify-between">
        <p className="text-[9px] text-gray-700 uppercase tracking-widest font-bold">{season} MLB Season</p>
        <p className="text-[9px] text-gray-800 uppercase tracking-widest">W · L · GB · Pct</p>
      </div>
      {divisions?.map((div) => <DivisionTable key={div.name} division={div} />)}
    </div>
  );
}

// ─── 2. Model Scorecard ───────────────────────────────────────────────────────

const RESULT_CHIP: Record<string, string> = {
  nailed: "text-green-400 bg-green-500/10 border-green-500/20",
  mixed:  "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  missed: "text-red-400 bg-red-500/10 border-red-500/20",
};

function ModelScorecardContent() {
  const scorecard = useMemo(() => getModelScorecard(), []);
  const { recentCalls, summary } = scorecard;

  const totalCalls = recentCalls.length;
  const nailed = recentCalls.filter((c) => c.result === "nailed").length;
  const mixed  = recentCalls.filter((c) => c.result === "mixed").length;
  const missed = recentCalls.filter((c) => c.result === "missed").length;

  return (
    <div className="px-4 py-4 space-y-4">
      {totalCalls > 0 && (
        <div className="flex gap-3">
          {[
            { label: "Total",  value: totalCalls, color: "text-white"       },
            { label: "Nailed", value: nailed,     color: "text-green-400"   },
            { label: "Mixed",  value: mixed,      color: "text-yellow-400"  },
            { label: "Missed", value: missed,     color: "text-red-400"     },
          ].map((s) => (
            <div key={s.label} className="flex-1 text-center bg-gray-900/50 rounded-xl py-2">
              <div className={`text-[20px] font-black tabular-nums ${s.color}`}>{s.value}</div>
              <div className="text-[9px] text-gray-700 uppercase tracking-wide font-bold mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {recentCalls.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest">Recent Calls</p>
          {recentCalls.slice(0, 8).map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${RESULT_CHIP[c.result] ?? ""}`}>
                {c.result === "nailed" ? "✓" : c.result === "mixed" ? "~" : "✗"}
              </span>
              <span className="text-[11px] text-gray-400 flex-1 truncate">{c.leanTeam}</span>
            </div>
          ))}
        </div>
      )}

      <p className="text-[10px] text-gray-600 leading-relaxed italic">{summary}</p>
    </div>
  );
}

// ─── 3. Settings ──────────────────────────────────────────────────────────────

function SettingsContent() {
  return (
    <div className="px-4 py-4 space-y-3">
      <div className="space-y-2">
        {[
          { label: "Theme",          value: "Dark (default)",        note: null          },
          { label: "Data Source",    value: "MLB Stats API (free)",   note: null          },
          { label: "Notifications",  value: "Coming soon",           note: "planned"     },
          { label: "Push Alerts",    value: "Coming soon",           note: "planned"     },
        ].map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between px-3 py-3 rounded-xl border border-gray-700/30 bg-gray-900/30"
          >
            <span className="text-[13px] text-gray-400">{row.label}</span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-gray-600">{row.value}</span>
              {row.note && (
                <span className="text-[9px] font-bold text-gray-700 uppercase tracking-wide bg-gray-800 px-1.5 py-0.5 rounded">
                  {row.note}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── 4. Saved Preferences ─────────────────────────────────────────────────────

function SavedPreferencesContent({ favorites }: { favorites: string[] }) {
  const { data: contexts = [] } = usePreviewContexts();

  const frontDoor = useMemo(() => {
    const ids: number[] = [];
    for (const abbr of favorites) {
      for (const ctx of contexts) {
        if (ctx.homeTeamAbbr === abbr) { ids.push(ctx.homeTeamId); break; }
        if (ctx.awayTeamAbbr === abbr) { ids.push(ctx.awayTeamId); break; }
      }
    }
    return buildDailyFrontDoor(contexts, ids);
  }, [favorites, contexts]);

  const watchItems = frontDoor.watchlistItems;

  return (
    <div className="px-4 py-4 space-y-4">
      {/* Followed teams */}
      <div>
        <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-2">
          Followed Teams ({favorites.length}/3)
        </p>
        {favorites.length > 0 ? (
          <div className="flex gap-2 flex-wrap">
            {favorites.map((abbr) => (
              <span
                key={abbr}
                className="px-3 py-1.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[12px] font-bold text-blue-300"
              >
                {abbr}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-gray-700">No teams followed — go to Watchlist to add some.</p>
        )}
      </div>

      {/* Active watchlist items summary */}
      {watchItems.length > 0 && (
        <div>
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest mb-2">
            Model's Watch List Tonight
          </p>
          <div className="space-y-1.5">
            {watchItems.slice(0, 4).map((item, i) => (
              <div key={i} className="flex items-start gap-2.5">
                <span className="text-[10px] mt-0.5">
                  {item.type === "pitcher" ? "⚾" : item.type === "bullpen_spot" ? "🔥" : item.type === "game_type" ? "📊" : "🔍"}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold text-white truncate">{item.label}</p>
                  <p className="text-[10px] text-gray-600 leading-snug">{item.reason}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Future features note */}
      <div className="rounded-xl border border-dashed border-gray-700/40 px-3 py-3">
        <p className="text-[10px] text-gray-700 leading-relaxed">
          Pitcher following, angle bookmarks, and alert rules are planned for a future update.
        </p>
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

interface MoreScreenProps {
  favorites?: string[];
}

export function MoreScreen({ favorites = [] }: MoreScreenProps) {
  const [openSection, setOpenSection] = useState<string | null>("standings");

  function toggle(section: string) {
    setOpenSection((s) => (s === section ? null : section));
  }

  return (
    <div className="px-4 pb-8">
      <div className="pt-6 pb-5">
        <h1 className="text-[28px] font-bold text-white tracking-tight">More</h1>
        <p className="text-sm text-gray-500 mt-0.5">Standings, scorecard & settings</p>
      </div>

      {/* 1. Standings+ */}
      <Accordion
        title="Standings+"
        subtitle="Full divisional standings with W–L–GB–Pct"
        badge={<span className="text-[9px] font-bold text-blue-400/50 uppercase tracking-widest">2025</span>}
        open={openSection === "standings"}
        onToggle={() => toggle("standings")}
      >
        <StandingsPlusContent />
      </Accordion>

      {/* 2. Model Scorecard */}
      <Accordion
        title="Model Scorecard"
        subtitle="Decision loop lean tracking — nailed / mixed / missed"
        open={openSection === "scorecard"}
        onToggle={() => toggle("scorecard")}
      >
        <ModelScorecardContent />
      </Accordion>

      {/* 3. Settings */}
      <Accordion
        title="Settings"
        subtitle="Theme, data source, notifications"
        open={openSection === "settings"}
        onToggle={() => toggle("settings")}
      >
        <SettingsContent />
      </Accordion>

      {/* 4. Saved Preferences */}
      <Accordion
        title="Saved Preferences"
        subtitle="Your followed teams and watchlist summary"
        open={openSection === "prefs"}
        onToggle={() => toggle("prefs")}
      >
        <SavedPreferencesContent favorites={favorites} />
      </Accordion>

      <div className="mt-6 text-center">
        <p className="text-[10px] text-gray-800">BoxScore Dash · MLB Stats API · No auth required</p>
      </div>
    </div>
  );
}
