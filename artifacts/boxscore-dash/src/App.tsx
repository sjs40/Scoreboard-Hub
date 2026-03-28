import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BottomNav } from "@/components/BottomNav";
import { TodayScreen } from "@/pages/TodayScreen";
import { FavoritesScreen } from "@/pages/FavoritesScreen";
import { StandingsScreen } from "@/pages/StandingsScreen";
import { useFavorites } from "@/hooks/useFavorites";

const queryClient = new QueryClient();

type Screen = "today" | "favorites" | "standings";

function Dashboard() {
  const [activeScreen, setActiveScreen] = useState<Screen>("today");
  const { favorites, toggleFavorite, canAddMore } = useFavorites();

  return (
    <div className="min-h-screen bg-gray-950 text-white max-w-lg mx-auto relative">
      <div
        className="pb-24 min-h-screen overflow-y-auto"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        {activeScreen === "today" && (
          <TodayScreen favorites={favorites} />
        )}
        {activeScreen === "favorites" && (
          <FavoritesScreen
            favorites={favorites}
            onToggle={toggleFavorite}
            canAddMore={canAddMore}
          />
        )}
        {activeScreen === "standings" && <StandingsScreen />}
      </div>
      <BottomNav activeScreen={activeScreen} onNavigate={setActiveScreen} />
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
