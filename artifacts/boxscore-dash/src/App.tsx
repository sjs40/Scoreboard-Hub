import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BottomNav } from "@/components/BottomNav";
import type { Screen } from "@/components/BottomNav";
import { TodayScreen }     from "@/pages/TodayScreen";
import { WatchlistScreen } from "@/pages/WatchlistScreen";
import { LiveScreen }      from "@/pages/LiveScreen";
import { MoreScreen }      from "@/pages/MoreScreen";
import { GameDetailScreen } from "@/pages/GameDetailScreen";
import { useFavorites } from "@/hooks/useFavorites";
import { useGames }     from "@/hooks/useGames";
import type { Game } from "@/types";

const queryClient = new QueryClient();

// ─── Dashboard ────────────────────────────────────────────────────────────────

function Dashboard() {
  const [activeScreen, setActiveScreen] = useState<Screen>("today");
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const { favorites, toggleFavorite, canAddMore } = useFavorites();

  // Live badge count — reads from the shared React Query cache (no extra fetch)
  const { data: games } = useGames();
  const liveCount = games?.filter((g) => g.status === "live").length ?? 0;

  function handleNavigate(screen: Screen) {
    setSelectedGame(null);
    setActiveScreen(screen);
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white max-w-lg mx-auto relative">
      <div
        className="pb-24 min-h-screen overflow-y-auto"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        {selectedGame ? (
          <GameDetailScreen
            game={selectedGame}
            onBack={() => setSelectedGame(null)}
          />
        ) : (
          <>
            {/* TODAY — daily intelligence + game list */}
            {activeScreen === "today" && (
              <TodayScreen favorites={favorites} onSelectGame={setSelectedGame} />
            )}

            {/* WATCHLIST — followed teams, briefs, pitchers, angles */}
            {activeScreen === "watchlist" && (
              <WatchlistScreen
                favorites={favorites}
                onToggle={toggleFavorite}
                canAddMore={canAddMore}
              />
            )}

            {/* LIVE — leverage-ranked in-progress games */}
            {activeScreen === "live" && (
              <LiveScreen onSelectGame={setSelectedGame} />
            )}

            {/* MORE — Standings+, Model Scorecard, Settings, Saved Preferences */}
            {activeScreen === "more" && <MoreScreen favorites={favorites} />}
          </>
        )}
      </div>

      <BottomNav
        activeScreen={activeScreen}
        onNavigate={handleNavigate}
        liveCount={liveCount}
      />
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Dashboard />
    </QueryClientProvider>
  );
}

export default App;
