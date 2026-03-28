import { useState } from "react";
import { BottomNav } from "@/components/BottomNav";
import { TodayScreen } from "@/pages/TodayScreen";
import { FavoritesScreen } from "@/pages/FavoritesScreen";
import { StandingsScreen } from "@/pages/StandingsScreen";
import { useFavorites } from "@/hooks/useFavorites";

type Screen = "today" | "favorites" | "standings";

function App() {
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

export default App;
