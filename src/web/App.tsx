import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./global.css";

// Pages
import { MainMenu } from "./pages/MainMenu";
import { CardDatabase } from "./pages/CardDatabase";
import { PlayersList } from "./pages/PlayersList";
import { AddPlayer } from "./pages/AddPlayer";
import { PlayerDetail } from "./pages/PlayerDetail";
import { ManageDecks } from "./pages/ManageDecks";
import { Partners } from "./pages/Partners";
import { PartnerDetail } from "./pages/PartnerDetail";
import { CardInventory } from "./pages/CardInventory";
import { ObtainCard } from "./pages/ObtainCard";
import { LobbyList } from "./pages/LobbyList";
import { LobbyRoom } from "./pages/LobbyRoom";
import { BattleArena } from "./pages/BattleArena";

/**
 * Simple hash-based router
 */
type Route =
  | { page: "menu" }
  | { page: "cards" }
  | { page: "players" }
  | { page: "add-player" }
  | { page: "player-detail"; playerId: string }
  | { page: "manage-decks"; playerId: string }
  | { page: "partners"; playerId: string }
  | { page: "partner-detail"; playerId: string; partnerId: string }
  | { page: "card-inventory"; playerId: string }
  | { page: "obtain-card"; playerId: string }
  | { page: "lobbies"; playerId: string }
  | { page: "lobby"; lobbyId: string; playerId: string }
  | { page: "battle"; battleId: string; playerId: string }
  | { page: "battle-test" };

function parseHash(): Route {
  const hash = window.location.hash.slice(1) || "/";
  const parts = hash.split("/").filter(Boolean);

  if (parts.length === 0) return { page: "menu" };
  if (parts[0] === "cards") return { page: "cards" };
  if (parts[0] === "battle-test") return { page: "battle-test" };

  // Lobby routes: /lobbies/:playerId
  if (parts[0] === "lobbies" && parts.length >= 2) {
    return { page: "lobbies", playerId: parts[1] || "" };
  }

  // Lobby room routes: /lobby/:lobbyId/:playerId
  if (parts[0] === "lobby" && parts.length >= 3) {
    return { page: "lobby", lobbyId: parts[1] || "", playerId: parts[2] || "" };
  }

  // Battle routes: /battle/:battleId/:playerId
  if (parts[0] === "battle" && parts.length >= 3) {
    return { page: "battle", battleId: parts[1] || "", playerId: parts[2] || "" };
  }

  if (parts[0] === "players") {
    if (parts.length === 1) return { page: "players" };
    if (parts[1] === "add") return { page: "add-player" };
    if (parts.length >= 2) {
      const playerId = parts[1] || "";
      if (parts.length === 2) return { page: "player-detail", playerId };
      if (parts[2] === "decks") return { page: "manage-decks", playerId };
      if (parts[2] === "partners") {
        if (parts.length === 3) return { page: "partners", playerId };
        if (parts.length === 4) return { page: "partner-detail", playerId, partnerId: parts[3] || "" };
      }
      if (parts[2] === "inventory") return { page: "card-inventory", playerId };
      if (parts[2] === "obtain") return { page: "obtain-card", playerId };
    }
  }

  return { page: "menu" };
}

export function navigate(path: string): void {
  window.location.hash = path;
}

function App() {
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const handleHashChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const renderPage = () => {
    switch (route.page) {
      case "menu":
        return <MainMenu />;
      case "cards":
        return <CardDatabase />;
      case "players":
        return <PlayersList />;
      case "add-player":
        return <AddPlayer />;
      case "player-detail":
        return <PlayerDetail playerId={route.playerId} />;
      case "manage-decks":
        return <ManageDecks playerId={route.playerId} />;
      case "partners":
        return <Partners playerId={route.playerId} />;
      case "partner-detail":
        return <PartnerDetail playerId={route.playerId} partnerId={route.partnerId} />;
      case "card-inventory":
        return <CardInventory playerId={route.playerId} />;
      case "obtain-card":
        return <ObtainCard playerId={route.playerId} />;
      case "lobbies":
        return <LobbyList playerId={route.playerId} />;
      case "lobby":
        return <LobbyRoom lobbyId={route.lobbyId} playerId={route.playerId} />;
      case "battle":
        return <BattleArena battleId={route.battleId} playerId={route.playerId} />;
      case "battle-test":
        return <BattleArena battleId="test" playerId="test" />;
      default:
        return <MainMenu />;
    }
  };

  // Full-screen mode for battle arena
  if (route.page === "battle" || route.page === "battle-test") {
    return (
      <div className="min-h-screen bg-background">
        {renderPage()}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card p-4">
        <div className="container mx-auto flex items-center justify-between">
          <h1
            className="text-xl font-bold text-primary cursor-pointer"
            onClick={() => navigate("/")}
          >
            Digimon Card Battle
          </h1>
          <nav className="flex gap-4">
            <button
              onClick={() => navigate("/players")}
              className="text-muted-foreground hover:text-foreground"
            >
              Players
            </button>
            <button
              onClick={() => navigate("/cards")}
              className="text-muted-foreground hover:text-foreground"
            >
              Card Database
            </button>
          </nav>
        </div>
      </header>
      <main className="container mx-auto p-4">{renderPage()}</main>
    </div>
  );
}

// Mount React app
const root = createRoot(document.getElementById("root")!);
root.render(<App />);
