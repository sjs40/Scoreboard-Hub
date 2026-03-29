/**
 * LiveIntelSection — Module 3: Live State Engine
 *
 * Compact live dashboard for in-progress games.  Shown in the "Intel" tab.
 * Suppresses inactive cards — only renders when there is a meaningful signal.
 *
 * Order: Script Tracker → Edge Movement → Leverage Alert (active only)
 *        → Bullpen State → Pressure Pocket (active only)
 *        → Deterioration (threshold only) → Next Inning Watchpoint
 */

import type { LiveState } from "@/lib/decisionLoop";

// ─── Style maps ───────────────────────────────────────────────────────────────

const SCRIPT_STATUS_STYLE: Record<string, string> = {
  on_track: "text-green-400 bg-green-500/10 border-green-500/20",
  drifting: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  broken:   "text-red-400 bg-red-500/10 border-red-500/20",
  unknown:  "text-gray-500 bg-gray-700/30 border-gray-700/40",
};

const EDGE_DIR_STYLE: Record<string, { color: string; arrow: string }> = {
  holding:  { color: "text-green-400",  arrow: "→" },
  eroding:  { color: "text-yellow-400", arrow: "↘" },
  flipped:  { color: "text-red-400",    arrow: "↓" },
  gained:   { color: "text-blue-400",   arrow: "↑" },
  neutral:  { color: "text-gray-500",   arrow: "—" },
};

const BULLPEN_LIVE_STYLE: Record<string, string> = {
  fresh:    "text-green-400",
  moderate: "text-gray-400",
  stretched:"text-orange-400",
  depleted: "text-red-400",
};

const DET_STATUS_STYLE: Record<string, string> = {
  fine:      "text-green-400",
  tracking:  "text-gray-400",
  watch:     "text-yellow-400",
  pull_soon: "text-orange-400",
  danger:    "text-red-400",
};

const URGENCY_STYLE: Record<string, string> = {
  critical: "border-red-500/40 bg-red-500/10",
  watch:    "border-orange-500/30 bg-orange-500/8",
};

// ─── Small shared card ────────────────────────────────────────────────────────

function IntelCard({
  title,
  children,
  highlighted = false,
}: {
  title:        string;
  children:     React.ReactNode;
  highlighted?: boolean;
}) {
  return (
    <div className={`rounded-2xl border overflow-hidden ${highlighted ? "border-orange-500/30 bg-orange-500/5" : "border-gray-700/40 bg-gray-800/70"}`}>
      <div className="px-4 py-2.5 border-b border-gray-700/30">
        <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">{title}</span>
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  );
}

// ─── 1. Script Tracker ────────────────────────────────────────────────────────

function ScriptTrackerCard({ state }: { state: LiveState }) {
  const { scriptTracker } = state;
  const s = SCRIPT_STATUS_STYLE[scriptTracker.status] ?? SCRIPT_STATUS_STYLE.unknown;
  return (
    <IntelCard title="Script Tracker">
      <div className="flex items-center gap-2 mb-1.5">
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wide ${s}`}>
          {scriptTracker.status.replace(/_/g, " ")}
        </span>
      </div>
      <p className="text-[12px] text-gray-300 leading-snug">{scriptTracker.explanation}</p>
      {scriptTracker.reasons.length > 0 && (
        <p className="text-[10px] text-gray-600 mt-1 leading-snug">
          {scriptTracker.reasons.slice(0, 2).join(" · ")}
        </p>
      )}
    </IntelCard>
  );
}

// ─── 2. Edge Movement ────────────────────────────────────────────────────────

function EdgeMovementCard({ state }: { state: LiveState }) {
  const { edgeMovement } = state;
  const ds = EDGE_DIR_STYLE[edgeMovement.direction] ?? EDGE_DIR_STYLE.neutral;
  const shift = edgeMovement.probShift;
  const shiftStr = shift > 0 ? `+${shift}pts` : shift < 0 ? `${shift}pts` : "flat";

  return (
    <IntelCard title="Edge Movement">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <p className="text-[12px] text-gray-300 leading-snug">{edgeMovement.explanation}</p>
        </div>
        <div className="text-right shrink-0">
          <div className={`text-[16px] font-black ${ds.color}`}>{ds.arrow}</div>
          <div className="text-[10px] text-gray-600 font-mono">{edgeMovement.estimatedLiveProb}%</div>
          <div className={`text-[9px] font-bold ${ds.color}`}>{shiftStr}</div>
        </div>
      </div>
    </IntelCard>
  );
}

// ─── 3. Leverage Alert (active only) ─────────────────────────────────────────

function LeverageAlertCard({ state }: { state: LiveState }) {
  const { leverageAlert } = state;
  if (!leverageAlert) return null;

  const urgent = leverageAlert.urgency === "critical";
  const borderBg = urgent ? URGENCY_STYLE.critical : URGENCY_STYLE.watch;

  return (
    <div className={`rounded-2xl border overflow-hidden ${borderBg}`}>
      <div className={`px-4 py-2.5 border-b border-gray-700/30 flex items-center gap-2`}>
        <span className={`w-1.5 h-1.5 rounded-full ${urgent ? "bg-red-400 animate-pulse" : "bg-orange-400"}`} />
        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Leverage Alert</span>
        <span className={`ml-auto text-[9px] font-bold uppercase tracking-wide ${urgent ? "text-red-400" : "text-orange-400"}`}>
          {leverageAlert.urgency}
        </span>
      </div>
      <div className="px-4 py-3">
        <p className="text-[12px] text-white font-semibold leading-snug mb-1">{leverageAlert.headline}</p>
        <p className="text-[11px] text-gray-400 leading-snug">{leverageAlert.explanation}</p>
      </div>
    </div>
  );
}

// ─── 4. Bullpen State ─────────────────────────────────────────────────────────

function BullpenStateCard({
  state,
  homeAbbr,
  awayAbbr,
}: {
  state:    LiveState;
  homeAbbr: string;
  awayAbbr: string;
}) {
  const { homeBullpenState, awayBullpenState } = state;

  return (
    <IntelCard title="Bullpen Status">
      <div className="space-y-2.5">
        {(
          [
            { bp: awayBullpenState, abbr: awayAbbr },
            { bp: homeBullpenState, abbr: homeAbbr },
          ] as const
        ).map(({ bp, abbr }) => (
          <div key={abbr} className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-bold text-white w-8">{abbr}</span>
              <span className={`text-[10px] font-bold uppercase tracking-wide ${BULLPEN_LIVE_STYLE[bp.status] ?? "text-gray-500"}`}>
                {bp.status}
              </span>
              <span className="text-[10px] text-gray-600 ml-auto font-mono">
                {bp.relieversUsed}R · {bp.totalReliefIP.toFixed(1)}IP
              </span>
              {bp.dangerArmsUsed && (
                <span className="text-[9px] text-red-400 font-bold">HIGH LEVERAGE</span>
              )}
            </div>
            <p className="text-[10px] text-gray-600 pl-10 leading-snug">{bp.changeFromPregame}</p>
          </div>
        ))}
      </div>
    </IntelCard>
  );
}

// ─── 5. Pressure Pocket (active/upcoming only) ────────────────────────────────

function PressurePocketCard({ state }: { state: LiveState }) {
  const { activePressurePocket } = state;
  if (!activePressurePocket) return null;

  const isActive = activePressurePocket.timing === "active";
  const confColor = activePressurePocket.confidence === "high" ? "text-yellow-400" :
                    activePressurePocket.confidence === "medium" ? "text-gray-400" :
                    "text-gray-600";

  return (
    <IntelCard title={isActive ? "Pressure Pocket — Active" : "Pressure Pocket — Upcoming"} highlighted={isActive}>
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="flex items-baseline gap-2 mb-1">
            <span className="text-[13px] font-bold text-white">{activePressurePocket.inningRef}</span>
            <span className={`text-[9px] font-bold uppercase ${confColor}`}>
              {activePressurePocket.confidence} conf
            </span>
          </div>
          <p className="text-[11px] text-gray-400 leading-snug">{activePressurePocket.description}</p>
          <p className="text-[10px] text-gray-600 leading-snug mt-1">{activePressurePocket.explanation}</p>
        </div>
      </div>
    </IntelCard>
  );
}

// ─── 6. Deterioration (only when threshold is hit) ───────────────────────────

function DeteriorationCard({
  state,
  homeAbbr,
  awayAbbr,
}: {
  state:    LiveState;
  homeAbbr: string;
  awayAbbr: string;
}) {
  const { homeDeterioration, awayDeterioration } = state;

  // Only show when at least one pitcher is at watch/pull_soon/danger
  const THRESHOLD = new Set(["watch", "pull_soon", "danger"]);
  const showHome = homeDeterioration && THRESHOLD.has(homeDeterioration.status);
  const showAway = awayDeterioration && THRESHOLD.has(awayDeterioration.status);

  if (!showHome && !showAway) return null;

  return (
    <IntelCard title="Pitcher Watch">
      <div className="space-y-3">
        {(
          [
            { det: showAway ? awayDeterioration : null, abbr: awayAbbr },
            { det: showHome ? homeDeterioration : null, abbr: homeAbbr },
          ] as const
        ).map(({ det, abbr }) => {
          if (!det) return null;
          const c = DET_STATUS_STYLE[det.status] ?? "text-gray-500";
          return (
            <div key={abbr} className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-white w-8">{abbr}</span>
                <span className="text-[11px] text-gray-300">{det.pitcherName}</span>
                <span className={`ml-auto text-[10px] font-bold uppercase ${c}`}>
                  {det.status.replace(/_/g, " ")}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 leading-snug pl-10">{det.explanation}</p>
              {det.triggers.length > 0 && (
                <p className="text-[10px] text-gray-700 pl-10 leading-snug">
                  {det.triggers.slice(0, 2).join(" · ")}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </IntelCard>
  );
}

// ─── 7. Next Inning Watchpoint ────────────────────────────────────────────────

function NextInningWatchpointCard({ state }: { state: LiveState }) {
  const { nextInningWatchpoint } = state;
  if (!nextInningWatchpoint) return null;

  return (
    <IntelCard title="Next Inning">
      <p className="text-[12px] text-gray-300 leading-snug">{nextInningWatchpoint.note}</p>
    </IntelCard>
  );
}

// ─── Thesis tracking strip ────────────────────────────────────────────────────

function ThesisTrackingStrip({ state }: { state: LiveState }) {
  const { thesisTracking } = state;
  const statusColor =
    thesisTracking.status === "on_track"       ? "text-green-400" :
    thesisTracking.status === "under_pressure" ? "text-yellow-400" :
    thesisTracking.status === "broken"         ? "text-red-400" : "text-gray-500";

  return (
    <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-700/40 bg-gray-900/50">
      <span className={`text-[9px] font-bold uppercase tracking-wide ${statusColor}`}>
        Thesis {thesisTracking.status.replace(/_/g, " ")}
      </span>
      <span className="text-gray-700 text-[10px]">·</span>
      <p className="text-[11px] text-gray-500 flex-1 leading-snug">{thesisTracking.explanation}</p>
    </div>
  );
}

// ─── Key events list ──────────────────────────────────────────────────────────

function KeyEventsStrip({ state }: { state: LiveState }) {
  if (state.keyEvents.length === 0) return null;
  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-gray-700/40">
        <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Key Events</span>
      </div>
      <div className="px-4 py-2">
        {state.keyEvents.map((e, i) => (
          <div key={i} className="flex items-start gap-2 py-1.5 border-b border-gray-800/50 last:border-0">
            <span className="text-gray-700 text-xs shrink-0">•</span>
            <p className="text-[11px] text-gray-400 leading-snug">{e}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function LiveIntelSection({
  state,
  homeAbbr,
  awayAbbr,
}: {
  state:    LiveState;
  homeAbbr: string;
  awayAbbr: string;
}) {
  return (
    <div className="space-y-3">
      {/* Thesis strip always at top */}
      <ThesisTrackingStrip state={state} />

      {/* Script Tracker — always */}
      <ScriptTrackerCard state={state} />

      {/* Edge Movement — always */}
      <EdgeMovementCard state={state} />

      {/* Leverage Alert — only when active */}
      <LeverageAlertCard state={state} />

      {/* Bullpen State — always */}
      <BullpenStateCard state={state} homeAbbr={homeAbbr} awayAbbr={awayAbbr} />

      {/* Pressure Pocket — only when active/upcoming */}
      <PressurePocketCard state={state} />

      {/* Deterioration — only when watch+ */}
      <DeteriorationCard state={state} homeAbbr={homeAbbr} awayAbbr={awayAbbr} />

      {/* Next Inning Watchpoint */}
      <NextInningWatchpointCard state={state} />

      {/* Key events log at the bottom */}
      <KeyEventsStrip state={state} />
    </div>
  );
}
