/**
 * OutcomeReviewSection — Module 4: Outcome Review
 *
 * Shown on final-game detail pages alongside the existing interpretation stack.
 * Focuses exclusively on loop closure: "was the thesis right and what changes tomorrow?"
 *
 * Does NOT duplicate GameInterpretation content (gameFeel, impactPlayers, etc.)
 */

import type { OutcomeReview } from "@/lib/decisionLoop";

// ─── Style maps ───────────────────────────────────────────────────────────────

const THESIS_RESULT_STYLE: Record<string, { border: string; bg: string; chip: string; label: string }> = {
  right:       {
    border: "border-green-500/30",
    bg:     "bg-green-500/5",
    chip:   "text-green-400 bg-green-500/10 border-green-500/25",
    label:  "Right",
  },
  partly_right:{
    border: "border-yellow-500/30",
    bg:     "bg-yellow-500/5",
    chip:   "text-yellow-400 bg-yellow-500/10 border-yellow-500/25",
    label:  "Partly Right",
  },
  wrong:       {
    border: "border-red-500/30",
    bg:     "bg-red-500/5",
    chip:   "text-red-400 bg-red-500/10 border-red-500/25",
    label:  "Wrong",
  },
};

const CARRYOVER_ICON: Record<string, string> = {
  bullpen_stress:   "🔥",
  closer_limited:   "⚠",
  starter_coverage: "✅",
  bullpen_fresh:    "💧",
  lineup_note:      "📋",
};

const BULLPEN_IMPACT_STYLE: Record<string, { color: string; bar: string }> = {
  low:     { color: "text-green-400",  bar: "bg-green-500/50"  },
  moderate:{ color: "text-yellow-400", bar: "bg-yellow-500/50" },
  high:    { color: "text-red-400",    bar: "bg-red-500/50"    },
};

// ─── 1. Thesis Result card ────────────────────────────────────────────────────

function ThesisResultCard({ review }: { review: OutcomeReview }) {
  const { thesisResult } = review;
  const s = THESIS_RESULT_STYLE[thesisResult.result] ?? THESIS_RESULT_STYLE.wrong;

  return (
    <div className={`rounded-2xl border overflow-hidden ${s.border} ${s.bg}`}>
      <div className="px-4 py-3 border-b border-gray-700/30 flex items-center gap-2.5">
        <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Thesis Result</span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${s.chip}`}>
          {s.label}
        </span>
      </div>
      <div className="px-4 py-3">
        <p className="text-[12px] text-gray-300 leading-relaxed">{thesisResult.explanation}</p>
        {thesisResult.brokenBy && thesisResult.brokenBy.length > 0 && (
          <div className="mt-2 space-y-0.5">
            {thesisResult.brokenBy.map((b, i) => (
              <p key={i} className="text-[10px] text-orange-400/70 leading-snug">⚠ {b}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── 2. What Changed ─────────────────────────────────────────────────────────

function WhatChangedCard({ review }: { review: OutcomeReview }) {
  const { bullets } = review.whatChanged;
  if (bullets.length === 0) return null;

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40">
        <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">What Changed</span>
      </div>
      <div className="px-4 py-3 space-y-2">
        {bullets.map((b, i) => (
          <div key={i} className="flex items-start gap-2">
            <span className="shrink-0 text-gray-600 text-xs mt-0.5">•</span>
            <p className="text-[12px] text-gray-400 leading-snug">{b}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── 3. Carryover Effects ─────────────────────────────────────────────────────

function CarryoverCard({ review }: { review: OutcomeReview }) {
  const { carryoverEffects } = review;
  if (carryoverEffects.length === 0) return null;

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40">
        <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Carryover Tomorrow</span>
      </div>
      <div className="px-4 py-2">
        {carryoverEffects.map((e, i) => {
          const icon = CARRYOVER_ICON[e.type] ?? "📌";
          return (
            <div
              key={i}
              className="flex items-start gap-2.5 py-2 border-b border-gray-800/50 last:border-0"
            >
              <span className="shrink-0 text-sm mt-0.5">{icon}</span>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] text-gray-300 leading-snug">{e.note}</p>
                <span className="text-[9px] text-gray-700 uppercase tracking-wide">{e.side}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── 4. Bullpen Tomorrow ─────────────────────────────────────────────────────

function BullpenTomorrowCard({
  review,
  homeAbbr,
  awayAbbr,
}: {
  review:   OutcomeReview;
  homeAbbr: string;
  awayAbbr: string;
}) {
  const { homeBullpenTomorrow, awayBullpenTomorrow } = review;

  // Only show if at least one side has moderate/high impact
  const bothLow = homeBullpenTomorrow.label === "low" && awayBullpenTomorrow.label === "low";
  if (bothLow) return null;

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40">
        <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Bullpen Tomorrow</span>
      </div>
      <div className="px-4 py-3 space-y-3">
        {(
          [
            { bp: awayBullpenTomorrow, abbr: awayAbbr },
            { bp: homeBullpenTomorrow, abbr: homeAbbr },
          ] as const
        ).map(({ bp, abbr }) => {
          if (bp.label === "low") return null;
          const s = BULLPEN_IMPACT_STYLE[bp.label] ?? BULLPEN_IMPACT_STYLE.moderate;
          return (
            <div key={abbr} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-white w-8">{abbr}</span>
                <span className={`text-[10px] font-bold uppercase tracking-wide ${s.color}`}>
                  {bp.label} impact
                </span>
                {/* Impact bar */}
                <div className="flex-1 h-1 rounded-full bg-gray-700/40 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${s.bar}`}
                    style={{ width: bp.label === "high" ? "85%" : "50%" }}
                  />
                </div>
              </div>
              <p className="text-[11px] text-gray-500 leading-snug pl-10">{bp.explanation}</p>
              {bp.affectedRelievers.length > 0 && (
                <p className="text-[10px] text-gray-600 pl-10 leading-snug">
                  Watch: {bp.affectedRelievers.join(", ")}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── 5. Model Lesson strip ────────────────────────────────────────────────────

function ModelLessonStrip({ review }: { review: OutcomeReview }) {
  return (
    <div className="px-4 py-3 rounded-xl border border-gray-700/30 bg-gray-900/60 flex items-start gap-2">
      <span className="text-[11px] shrink-0">🧠</span>
      <p className="text-[11px] text-gray-500 leading-snug italic">{review.modelLesson}</p>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function OutcomeReviewSection({
  review,
  homeAbbr,
  awayAbbr,
}: {
  review:   OutcomeReview;
  homeAbbr: string;
  awayAbbr: string;
}) {
  return (
    <div className="space-y-3">
      {/* Section label */}
      <div className="flex items-center gap-2">
        <span className="text-[9px] font-bold text-gray-600 uppercase tracking-widest">Decision Loop Review</span>
        <div className="flex-1 h-px bg-gray-800/80" />
      </div>

      {/* 1. Thesis result */}
      <ThesisResultCard review={review} />

      {/* 2. What changed */}
      <WhatChangedCard review={review} />

      {/* 3. Carryover effects */}
      <CarryoverCard review={review} />

      {/* 4. Bullpen tomorrow (moderate/high only) */}
      <BullpenTomorrowCard review={review} homeAbbr={homeAbbr} awayAbbr={awayAbbr} />

      {/* 5. Model lesson */}
      <ModelLessonStrip review={review} />
    </div>
  );
}
