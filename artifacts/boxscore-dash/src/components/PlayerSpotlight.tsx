/** Placeholder — full player spotlight will be implemented in the next pass */
export function PlayerSpotlight() {
  return (
    <div className="rounded-2xl border border-gray-700/40 bg-gray-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-700/40">
        <h2 className="text-xs font-bold text-gray-400 tracking-widest uppercase">
          Player Spotlight
        </h2>
      </div>
      <div className="px-4 py-8 flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-full bg-gray-700/60 flex items-center justify-center">
          <svg
            className="w-7 h-7 text-gray-600"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
            />
          </svg>
        </div>
        <div className="text-center">
          <p className="text-sm text-gray-500">Player stats coming soon</p>
          <p className="text-xs text-gray-700 mt-0.5">Hot hitters &amp; pitchers of the day</p>
        </div>
      </div>
    </div>
  );
}
