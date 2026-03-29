/**
 * PregameIntelSection — Module 2: Pregame Intelligence
 *
 * Shown on scheduled game detail pages.  Surfaces the full decision-loop
 * pregame view: thesis, swing points, pressure pockets, pitcher archetypes,
 * and bullpen availability.
 *
 * Uses progressive disclosure (collapsible sections) to keep the top area clean.
 */

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { PregameIntelligence } from "@/lib/decisionLoop";

// ─── Shared helpers ───────────────────────────────────────────────────────────

const CONF_COLOR: Record<string, string> = {
  high:   "text-green-400 bg-green-500/10 border-green-500/25",
  medium: "text-gray-400 bg-gray-700/30 border-gray-700/40",
  low:    "text-orange-400 bg-orange-500/10 border-orange-500/25",
};

const SCORE_COLOR = (s: number) =>
  s >= 65 ? "text-green-400" : s <= 40 ? "text-orange-400" : "text-gray-400";

const ARCHETYPE_STYLE: Record<string, string> = {
  ace:            "text-blue-400 bg-blue-500/10 border-blue-500/20",
  solid:          "text-green-400 bg-green-500/10 border-green-500/20",
  mid_range:      "text-gray-400 bg-gray-700/30 border-gray-700/40",
  back_of_rotation:"text-orange-400 bg-orange-500/10 border-orange-500/20",
  unknown:        "text-gray-600 bg-gray-800/50 border-gray-700/30",
};

const DET_STATUS_STYLE: Record<string, string> = {
  fine:      "text-green-400",
  tracking:  "text-gray-400",
  watch:     "text-yellow-400",
  pull_soon: "text-orange-400",
  danger:    "text-red-400",
};

const SWING_DIRECTION_COLOR: Record<string, string> = {
  positive: "text-green-400",
  negative: "text-red-400",
  neutral:  "text-gray-500",
};

// ─── Collapsible wrapper ──────────────────────────────────────────────────────

function CollapsibleSection({
  title,
  badge,
  defaultOpen = false,
  children,
}: {
  title:        string;
  badge?:       React.ReactNode;
  defaultOpen?: boolean;
  children:     React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 active:opacity-60"
      >
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{title}</span>
          {badge}
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-gray-600" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-600" />}
      </button>
      {open && <div className="border-t border-gray-700/40 px-4 py-3">{children}</div>}
    </div>
  );
}

// ─── 1. Pregame Thesis card ───────────────────────────────────────────────────

function PregameThesisCard({ intel }: { intel: PregameIntelligence }) {
  const { thesis } = intel;
  const confStyle = CONF_COLOR[thesis.confidence] ?? CONF_COLOR.medium;

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40 flex items-center justify-between">
        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Pregame Thesis</span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${confStyle}`}>
          {thesis.confidence} conf
        </span>
      </div>
      <div className="px-4 py-3 space-y-2.5">
        <p className="text-[13px] text-white font-medium leading-snug">{thesis.coreThesis}</p>

        {/* Driver tags */}
        {thesis.driverTags.length > 0 && (
          <div className="flex gap-1.5 flex-wrap">
            {thesis.driverTags.map((tag, i) => (
              <span
                key={i}
                className="text-[10px] text-blue-400 bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.5 rounded-full font-medium"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Break scenario and watch-early */}
        <div className="space-y-1 pt-1 border-t border-gray-700/30">
          <p className="text-[11px] text-orange-400/70 leading-snug">
            <span className="font-semibold">Breaks if:</span> {thesis.whatBreaksIt}
          </p>
          <p className="text-[11px] text-gray-500 leading-snug">
            <span className="font-semibold text-gray-600">Watch early:</span> {thesis.whatToWatchEarly}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── 2. Swing Points section ──────────────────────────────────────────────────

function SwingPointsSection({ intel }: { intel: PregameIntelligence }) {
  const { swingPoints } = intel;
  if (swingPoints.length === 0) return null;

  const badge = (
    <span className="text-[10px] text-gray-600 font-medium">{swingPoints.length}</span>
  );

  return (
    <CollapsibleSection title="Swing Points" badge={badge}>
      <div className="space-y-2.5">
        {swingPoints.map((sp, i) => (
          <div key={i} className="flex items-start gap-2.5">
            <span className={`shrink-0 text-[10px] font-bold uppercase tracking-wide mt-0.5 ${SWING_DIRECTION_COLOR[sp.direction] ?? "text-gray-500"}`}>
              {sp.direction === "positive" ? "▲" : sp.direction === "negative" ? "▼" : "◆"}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] text-white font-medium leading-snug">{sp.condition}</p>
              <p className="text-[11px] text-gray-500 leading-snug mt-0.5">{sp.impact}</p>
            </div>
          </div>
        ))}
      </div>
    </CollapsibleSection>
  );
}

// ─── 3. Pressure Pockets section ─────────────────────────────────────────────

function PressurePocketsSection({ intel }: { intel: PregameIntelligence }) {
  const { pressurePockets } = intel;
  if (pressurePockets.length === 0) return null;

  const badge = (
    <span className="text-[10px] text-yellow-500/70 font-medium">{pressurePockets.length} window{pressurePockets.length > 1 ? "s" : ""}</span>
  );

  return (
    <CollapsibleSection title="Pressure Pockets" badge={badge}>
      <div className="space-y-2.5">
        {pressurePockets.map((p, i) => {
          const confStyle = p.confidence === "high" ? "text-yellow-400 bg-yellow-500/10 border-yellow-500/20"
            : p.confidence === "medium" ? "text-gray-400 bg-gray-700/30 border-gray-700/40"
            : "text-gray-600 bg-gray-800/50 border-gray-700/30";
          return (
            <div key={i} className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <span className="text-[12px] font-bold text-white">{p.inningWindow}</span>
                <p className="text-[11px] text-gray-500 leading-snug mt-0.5">{p.explanation}</p>
              </div>
              <span className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded border ${confStyle}`}>
                {p.confidence}
              </span>
            </div>
          );
        })}
      </div>
    </CollapsibleSection>
  );
}

// ─── 4. Pitcher Archetypes section ────────────────────────────────────────────

function PitcherArchetypeSection({
  intel,
  homeAbbr,
  awayAbbr,
}: {
  intel:    PregameIntelligence;
  homeAbbr: string;
  awayAbbr: string;
}) {
  const { homePitcherShape, awayPitcherShape } = intel;
  if (!homePitcherShape && !awayPitcherShape) return null;

  return (
    <CollapsibleSection title="Pitcher Archetypes">
      <div className="space-y-3">
        {(
          [
            { shape: awayPitcherShape, abbr: awayAbbr },
            { shape: homePitcherShape, abbr: homeAbbr },
          ] as const
        ).map(({ shape, abbr }) => {
          if (!shape) {
            return (
              <div key={abbr} className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-white w-8">{abbr}</span>
                <span className="text-[11px] text-gray-700">TBD / unscored</span>
              </div>
            );
          }

          const archetypeStyle = ARCHETYPE_STYLE[shape.archetype.label] ?? ARCHETYPE_STYLE.unknown;
          const detColor = DET_STATUS_STYLE[shape.deterioration.status] ?? "text-gray-500";

          return (
            <div key={abbr} className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[12px] font-bold text-white w-8">{abbr}</span>
                <span className="text-[12px] text-gray-300">{shape.pitcherName}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${archetypeStyle}`}>
                  {shape.archetype.label.replace(/_/g, " ")}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 leading-snug pl-10">
                {shape.archetype.explanation}
              </p>
              {shape.vulnerability && (
                <p className="text-[11px] text-orange-400/70 leading-snug pl-10">
                  ⚠ {shape.vulnerability.title}: {shape.vulnerability.explanation}
                </p>
              )}
              <p className={`text-[10px] pl-10 ${detColor}`}>
                Durability: {shape.deterioration.status.replace(/_/g, " ")} — {shape.deterioration.explanation}
              </p>
            </div>
          );
        })}
      </div>
    </CollapsibleSection>
  );
}

// ─── 5. Bullpen Availability Board ───────────────────────────────────────────

function BullpenBoardSection({
  intel,
  homeAbbr,
  awayAbbr,
}: {
  intel:    PregameIntelligence;
  homeAbbr: string;
  awayAbbr: string;
}) {
  const { homeBullpenBoard, awayBullpenBoard } = intel;
  if (!homeBullpenBoard && !awayBullpenBoard) return null;

  function StatusChip({ status }: { status: string }) {
    const s =
      status === "fresh"    ? "text-green-400 bg-green-500/10 border-green-500/20" :
      status === "moderate" ? "text-gray-400 bg-gray-700/30 border-gray-700/40" :
      status === "stretched"? "text-orange-400 bg-orange-500/10 border-orange-500/20" :
      status === "depleted" ? "text-red-400 bg-red-500/10 border-red-500/20" :
                              "text-gray-600 bg-gray-800/50 border-gray-700/30";
    return (
      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wide ${s}`}>
        {status}
      </span>
    );
  }

  return (
    <CollapsibleSection title="Bullpen Availability">
      <div className="space-y-3.5">
        {(
          [
            { board: awayBullpenBoard, abbr: awayAbbr },
            { board: homeBullpenBoard, abbr: homeAbbr },
          ] as const
        ).map(({ board, abbr }) => {
          if (!board) return null;
          return (
            <div key={abbr} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-white w-8">{abbr}</span>
                <StatusChip status={board.overallStatus} />
                {/* Danger meter bar */}
                <div className="flex-1 h-1 rounded-full bg-gray-700/40 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      board.dangerMeter >= 70 ? "bg-red-500/60" :
                      board.dangerMeter >= 45 ? "bg-orange-500/60" :
                      "bg-blue-500/40"
                    }`}
                    style={{ width: `${board.dangerMeter}%` }}
                  />
                </div>
                <span className="text-[10px] text-gray-700 font-mono w-6 text-right">
                  {board.dangerMeter}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 leading-snug pl-10">{board.summary}</p>
            </div>
          );
        })}
      </div>
    </CollapsibleSection>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function PregameIntelSection({
  intel,
  homeAbbr,
  awayAbbr,
}: {
  intel:    PregameIntelligence;
  homeAbbr: string;
  awayAbbr: string;
}) {
  return (
    <div className="space-y-3">
      {/* Always-open: thesis */}
      <PregameThesisCard intel={intel} />

      {/* Collapsible: swing points */}
      <SwingPointsSection intel={intel} />

      {/* Collapsible: pressure pockets */}
      <PressurePocketsSection intel={intel} />

      {/* Collapsible: pitcher archetypes */}
      <PitcherArchetypeSection intel={intel} homeAbbr={homeAbbr} awayAbbr={awayAbbr} />

      {/* Collapsible: bullpen board */}
      <BullpenBoardSection intel={intel} homeAbbr={homeAbbr} awayAbbr={awayAbbr} />
    </div>
  );
}
