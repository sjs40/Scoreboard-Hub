// ─── Navigation types ─────────────────────────────────────────────────────────
// Exported so App.tsx and any other consumers can share the same Screen type.

export type Screen = "today" | "watchlist" | "live" | "more";

interface BottomNavProps {
  activeScreen: Screen;
  onNavigate: (screen: Screen) => void;
  liveCount?: number; // badge on the Live tab
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function TodayIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke={active ? "#60a5fa" : "#4b5563"}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function WatchlistIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke={active ? "#60a5fa" : "#4b5563"}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    >
      {/* Bookmark shape */}
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function LiveIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke={active ? "#34d399" : "#4b5563"}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    >
      {/* Signal / broadcast waves */}
      <circle cx="12" cy="12" r="2" fill={active ? "#34d399" : "#4b5563"} stroke="none" />
      <path d="M16.24 7.76a6 6 0 0 1 0 8.49" />
      <path d="M7.76 7.76a6 6 0 0 0 0 8.49" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
      <path d="M4.93 4.93a10 10 0 0 0 0 14.14" />
    </svg>
  );
}

function MoreIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke={active ? "#60a5fa" : "#4b5563"}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    >
      {/* Grid / 3×2 dots */}
      <circle cx="5"  cy="5"  r="1.5" fill={active ? "#60a5fa" : "#4b5563"} stroke="none" />
      <circle cx="12" cy="5"  r="1.5" fill={active ? "#60a5fa" : "#4b5563"} stroke="none" />
      <circle cx="19" cy="5"  r="1.5" fill={active ? "#60a5fa" : "#4b5563"} stroke="none" />
      <circle cx="5"  cy="12" r="1.5" fill={active ? "#60a5fa" : "#4b5563"} stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill={active ? "#60a5fa" : "#4b5563"} stroke="none" />
      <circle cx="19" cy="12" r="1.5" fill={active ? "#60a5fa" : "#4b5563"} stroke="none" />
      <circle cx="5"  cy="19" r="1.5" fill={active ? "#60a5fa" : "#4b5563"} stroke="none" />
      <circle cx="12" cy="19" r="1.5" fill={active ? "#60a5fa" : "#4b5563"} stroke="none" />
      <circle cx="19" cy="19" r="1.5" fill={active ? "#60a5fa" : "#4b5563"} stroke="none" />
    </svg>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function BottomNav({ activeScreen, onNavigate, liveCount = 0 }: BottomNavProps) {
  const navItems = [
    {
      screen: "today" as Screen,
      label: "Today",
      icon: (a: boolean) => <TodayIcon active={a} />,
      badge: null,
    },
    {
      screen: "watchlist" as Screen,
      label: "Watchlist",
      icon: (a: boolean) => <WatchlistIcon active={a} />,
      badge: null,
    },
    {
      screen: "live" as Screen,
      label: "Live",
      icon: (a: boolean) => <LiveIcon active={a} />,
      // Show pulsing badge when there are live games and this tab isn't active
      badge: liveCount > 0 ? liveCount : null,
    },
    {
      screen: "more" as Screen,
      label: "More",
      icon: (a: boolean) => <MoreIcon active={a} />,
      badge: null,
    },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 bg-gray-950/95 backdrop-blur-sm border-t border-gray-800/80"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="flex items-stretch max-w-lg mx-auto">
        {navItems.map((item) => {
          const isActive = activeScreen === item.screen;
          const isLiveTab = item.screen === "live";

          return (
            <button
              key={item.screen}
              onClick={() => onNavigate(item.screen)}
              className="flex-1 flex flex-col items-center justify-center pt-3 pb-3 gap-1.5 min-h-[58px] relative active:opacity-70 transition-opacity"
            >
              {/* Active indicator bar */}
              {isActive && (
                <span className={`absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2px] rounded-full ${isLiveTab ? "bg-green-400" : "bg-blue-400"}`} />
              )}

              {/* Icon + live badge overlay */}
              <div className="relative">
                {item.icon(isActive)}
                {item.badge !== null && !isActive && (
                  <span className="absolute -top-1 -right-1.5 flex items-center justify-center w-4 h-4 rounded-full bg-green-500 text-[9px] font-bold text-black">
                    {item.badge}
                  </span>
                )}
                {/* Pulsing dot when live tab is active and there are games */}
                {isLiveTab && isActive && liveCount > 0 && (
                  <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                )}
              </div>

              <span className={`text-[11px] font-medium ${
                isActive
                  ? isLiveTab ? "text-green-400" : "text-blue-400"
                  : "text-gray-500"
              }`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
