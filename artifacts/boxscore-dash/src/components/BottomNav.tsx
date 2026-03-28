type Screen = "today" | "favorites" | "standings";

interface BottomNavProps {
  activeScreen: Screen;
  onNavigate: (screen: Screen) => void;
}

interface NavItem {
  screen: Screen;
  label: string;
  icon: React.ReactNode;
}

function TodayIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke={active ? "#60a5fa" : "#6b7280"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function FavoritesIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill={active ? "#60a5fa" : "none"}
      stroke={active ? "#60a5fa" : "#6b7280"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function StandingsIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke={active ? "#60a5fa" : "#6b7280"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}

export function BottomNav({ activeScreen, onNavigate }: BottomNavProps) {
  const navItems: NavItem[] = [
    {
      screen: "today",
      label: "Today",
      icon: <TodayIcon active={activeScreen === "today"} />,
    },
    {
      screen: "favorites",
      label: "Favorites",
      icon: <FavoritesIcon active={activeScreen === "favorites"} />,
    },
    {
      screen: "standings",
      label: "Standings",
      icon: <StandingsIcon active={activeScreen === "standings"} />,
    },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-gray-900 border-t border-gray-800 safe-area-pb">
      <div className="flex items-stretch">
        {navItems.map((item) => {
          const isActive = activeScreen === item.screen;
          return (
            <button
              key={item.screen}
              onClick={() => onNavigate(item.screen)}
              className={`flex-1 flex flex-col items-center justify-center py-3 gap-1 min-h-[60px] transition-colors active:bg-gray-800 ${
                isActive ? "text-blue-400" : "text-gray-500"
              }`}
            >
              {item.icon}
              <span
                className={`text-xs font-medium ${
                  isActive ? "text-blue-400" : "text-gray-500"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
