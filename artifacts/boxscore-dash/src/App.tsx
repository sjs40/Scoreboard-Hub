import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BottomNav } from "@/components/BottomNav";
import { TodayScreen } from "@/pages/TodayScreen";
import { FavoritesScreen } from "@/pages/FavoritesScreen";
import { StandingsScreen } from "@/pages/StandingsScreen";
import { GameDetailScreen } from "@/pages/GameDetailScreen";
import { useFavorites } from "@/hooks/useFavorites";
import type { Game } from "@/types";

const queryClient = new QueryClient();

type Screen = "today" | "favorites" | "standings";

function Dashboard() {
  const [activeScreen, setActiveScreen] = useState<Screen>("today");
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const { favorites, toggleFavorite, canAddMore } = useFavorites();

  // When navigating to a different main tab, dismiss any open game detail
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
        {/* Game detail overlays the current screen when a game is selected */}
        {selectedGame ? (
          <GameDetailScreen
            game={selectedGame}
            onBack={() => setSelectedGame(null)}
          />
        ) : (
          <>
            {activeScreen === "today" && (
              <TodayScreen
                favorites={favorites}
                onSelectGame={setSelectedGame}
              />
            )}
            {activeScreen === "favorites" && (
              <FavoritesScreen
                favorites={favorites}
                onToggle={toggleFavorite}
                canAddMore={canAddMore}
              />
            )}
            {activeScreen === "standings" && <StandingsScreen />}
          </>
        )}
      </div>
      <BottomNav activeScreen={activeScreen} onNavigate={handleNavigate} />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Dashboard />
    </QueryClientProvider>
  );
}

export default App;
