import type { GameOverview } from "@/lib/gameOverview";

const CONTROL_BAR: Record<string, string> = {
  "Controlled Game":        "bg-blue-500",
  "Slight Edge":            "bg-sky-500/80",
  "Even":                   "bg-gray-500",
  "Outplayed but survived": "bg-gray-700",
};

const LABEL_CONTROL_TEXT: Record<string, string> = {
  "Controlled Game":        "text-blue-400",
  "Slight Edge":            "text-sky-400",
  "Even":                   "text-gray-400",
  "Outplayed but survived": "text-gray-600",
};

const PRESSURE_COLOR: Record<string, string> = {
  "High Pressure • High Conversion":    "text-green-400",
  "High Pressure • Low Conversion":     "text-orange-400",
  "High Pressure • Wasteful":           "text-red-400",
  "Moderate Pressure • High Conversion": "text-teal-400",
  "Moderate Pressure • Low Conversion":  "text-gray-400",
  "Low Pressure • Efficient":           "text-sky-400",
  "Low Pressure • Unproductive":        "text-gray-600",
};

export function GameControlPressureCard({ overview }: { overview: GameOverview }) {
  const [awayCtrl, homeCtrl] = overview.gameControl;
  const [awayPV, homePV]     = overview.pressureVsConversion;

  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      {/* ── Game Control ─────────────────────────────────── */}
      <div className="px-4 py-3 border-b border-gray-700/40">
        <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
          Game Control
        </h3>
      </div>

      <div className="px-4 pt-3 pb-3 space-y-3">
        {[
          { ctrl: awayCtrl, pv: awayPV },
          { ctrl: homeCtrl, pv: homePV },
        ].map(({ ctrl, pv }) => (
          <div key={ctrl.teamId}>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-white w-8 shrink-0">{ctrl.abbr}</span>
                <span
                  className={`text-[10px] font-semibold ${LABEL_CONTROL_TEXT[ctrl.label] ?? "text-gray-500"}`}
                >
                  {ctrl.label}
                </span>
              </div>
              <span className="text-[11px] font-bold text-gray-400 tabular-nums">
                {ctrl.controlScore}
              </span>
            </div>

            {/* Control bar */}
            <div className="h-1.5 rounded-full bg-gray-700/50 overflow-hidden ml-10 mb-1.5">
              <div
                className={`h-full rounded-full transition-all ${CONTROL_BAR[ctrl.label] ?? "bg-gray-600"}`}
                style={{ width: `${ctrl.controlScore}%` }}
              />
            </div>

            {/* Pressure / Conversion label */}
            <p
              className={`text-[10px] font-medium ml-10 ${PRESSURE_COLOR[pv.label] ?? "text-gray-500"}`}
            >
              {pv.label}
            </p>
          </div>
        ))}
      </div>

      {/* Explanation from winner's control */}
      {(() => {
        const winner = awayCtrl.controlScore >= homeCtrl.controlScore ? awayCtrl : homeCtrl;
        if (winner.controlScore < 50) return null;
        return (
          <div className="px-4 pb-3 pt-0.5 border-t border-gray-700/20">
            <p className="text-[11px] text-gray-600 leading-snug">{winner.shortExplanation}</p>
          </div>
        );
      })()}
    </div>
  );
}
