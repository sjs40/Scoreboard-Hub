/**
 * MoreScreen — secondary utilities & settings.
 *
 * Sections:
 *   1. Standings+    — existing StandingsScreen content, inline expandable
 *   2. Model Scorecard — decision loop scorecard from localStorage
 *   3. Settings      — placeholder (future: notifications, theme, etc.)
 */

import { useState, useMemo } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useStandings } from "@/hooks/useStandings";
import { getModelScorecard } from "@/lib/decisionLoop";
import type { StandingsEntry } from "@/types";

// ─── Shared ───────────────────────────────────────────────────────────────────

function MoreSectionButton({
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
      {open && (
        <div className="border-t border-gray-700/40">{children}</div>
      )}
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
      <div className="px-4 py-2.5 flex items-center justify-between border-b border-gray-700/25">
        <span className="text-[9px] font-bold text-gray-600 uppercase tracking-widest">{division.name}</span>
        <div className="flex gap-4 pr-1">
          <span className="w-6 text-center text-[9px] font-bold text-gray-700 uppercase">W</span>
          <span className="w-6 text-center text-[9px] font-bold text-gray-700 uppercase">L</span>
          <span className="w-8 text-center text-[9px] font-bold text-gray-700 uppercase">GB</span>
        </div>
      </div>
      {division.teams.map((entry, idx) => (
        <div
          key={entry.abbr}
          className={`flex items-center px-4 py-2.5 ${
            idx < division.teams.length - 1 ? "border-b border-gray-800/60" : ""
          } ${idx === 0 ? "bg-gray-800/30" : ""}`}
        >
          <div className="flex-1 flex items-center gap-2.5 min-w-0">
            <span className={`text-[10px] w-4 text-right shrink-0 ${idx === 0 ? "text-gray-500" : "text-gray-700"}`}>
              {idx + 1}
            </span>
            <span className={`text-[14px] font-bold tracking-wide ${idx === 0 ? "text-white" : "text-gray-400"}`}>
              {entry.abbr}
            </span>
            <span className="text-[11px] text-gray-600 truncate">{entry.team}</span>
          </div>
          <div className="flex gap-4 pr-1 shrink-0">
            <span className={`w-6 text-center text-[13px] font-semibold tabular-nums ${idx === 0 ? "text-white" : "text-gray-400"}`}>
              {entry.wins}
            </span>
            <span className="w-6 text-center text-[13px] text-gray-600 tabular-nums">{entry.losses}</span>
            <span className="w-8 text-center text-[13px] text-gray-600 tabular-nums">
              {entry.gamesBack === "-" ? (
                <span className="font-bold text-blue-400/60">—</span>
              ) : (
                entry.gamesBack
              )}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function StandingsPlusContent() {
  const { data: divisions, isLoading, isError, refetch } = useStandings();
  const season = new Date().getFullYear();

  if (isLoading) {
    return (
      <div className="px-4 py-6 text-center">
        <div className="animate-pulse space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-8 bg-gray-700/40 rounded-xl" />
          ))}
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
      <div className="px-4 pt-2 pb-1">
        <p className="text-[9px] text-gray-700 uppercase tracking-widest font-bold">{season} MLB Season</p>
      </div>
      {divisions?.map((div) => (
        <DivisionTable key={div.name} division={div} />
      ))}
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

  // Compute breakdown from recentCalls
  const totalCalls = recentCalls.length;
  const nailed = recentCalls.filter((c) => c.result === "nailed").length;
  const mixed  = recentCalls.filter((c) => c.result === "mixed").length;
  const missed = recentCalls.filter((c) => c.result === "missed").length;

  return (
    <div className="px-4 py-4 space-y-4">
      {/* Summary stat row */}
      {totalCalls > 0 && (
        <div className="flex gap-4">
          {[
            { label: "Total",  value: totalCalls, color: "text-white"  },
            { label: "Nailed", value: nailed,     color: "text-green-400"  },
            { label: "Mixed",  value: mixed,      color: "text-yellow-400" },
            { label: "Missed", value: missed,     color: "text-red-400"    },
          ].map((s) => (
            <div key={s.label} className="flex-1 text-center">
              <div className={`text-[18px] font-black tabular-nums ${s.color}`}>{s.value}</div>
              <div className="text-[9px] text-gray-700 uppercase tracking-wide font-bold">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Recent calls */}
      {recentCalls.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[9px] font-bold text-gray-600 uppercase tracking-widest">Recent Calls</p>
          {recentCalls.slice(0, 8).map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${RESULT_CHIP[c.result] ?? ""}`}>
                {c.result === "nailed" ? "✓" : c.result === "mixed" ? "~" : "✗"}
              </span>
              <span className="text-[11px] text-gray-400 flex-1 truncate">{c.leanTeam}</span>
              <span className="text-[10px] text-gray-700 font-mono">{c.gamePk}</span>
            </div>
          ))}
        </div>
      )}

      <p className="text-[10px] text-gray-600 leading-relaxed italic">{summary}</p>
    </div>
  );
}

// ─── 3. Settings (placeholder) ────────────────────────────────────────────────

function SettingsContent() {
  return (
    <div className="px-4 py-4 space-y-3">
      <div className="rounded-xl border border-dashed border-gray-700/50 px-4 py-5 text-center">
        <p className="text-[13px] text-gray-600 mb-1">Settings coming soon</p>
        <p className="text-[11px] text-gray-700 leading-snug">
          Notifications, theme preferences, and data-source controls will live here.
        </p>
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function MoreScreen() {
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

      {/* Standings+ */}
      <MoreSectionButton
        title="Standings+"
        subtitle="Full 2025 MLB divisional standings"
        open={openSection === "standings"}
        onToggle={() => toggle("standings")}
        badge={
          <span className="text-[9px] font-bold text-blue-400/60 uppercase tracking-widest">2025</span>
        }
      >
        <StandingsPlusContent />
      </MoreSectionButton>

      {/* Model Scorecard */}
      <MoreSectionButton
        title="Model Scorecard"
        subtitle="Decision loop tracking — how the model is running"
        open={openSection === "scorecard"}
        onToggle={() => toggle("scorecard")}
      >
        <ModelScorecardContent />
      </MoreSectionButton>

      {/* Settings */}
      <MoreSectionButton
        title="Settings"
        subtitle="Preferences, notifications, theme"
        open={openSection === "settings"}
        onToggle={() => toggle("settings")}
      >
        <SettingsContent />
      </MoreSectionButton>

      {/* App version note */}
      <div className="mt-6 text-center">
        <p className="text-[10px] text-gray-800">BoxScore Dash · MLB Stats API</p>
      </div>
    </div>
  );
}
