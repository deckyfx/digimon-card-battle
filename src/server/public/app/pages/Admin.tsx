import { useState } from "react";
import { useUser } from "@react-app/store/authStore";
import UserManagement from "@react-app/components/UserManagement";
import PlayerManagement from "@react-app/components/PlayerManagement";
import { MasterCardManagement } from "@react-app/components/MasterCardManagement";
import { PlayerCardManagement } from "@react-app/components/PlayerCardManagement";
import { DeckManagement } from "@react-app/components/DeckManagement";
import { PartnerManagement } from "@react-app/components/PartnerManagement";

/**
 * Admin page component
 * Only accessible to admin users
 */
function Admin() {
  const user = useUser();
  const [activeTab, setActiveTab] = useState<
    "users" | "players" | "mastercards" | "playercards" | "decks" | "partners"
  >("users");

  if (!user) {
    return null; // Should never happen due to Suspense
  }

  return (
    <main style={{ padding: "2rem", maxWidth: "1400px", margin: "0 auto" }}>
      <header style={{ marginBottom: "2rem" }}>
        <h1>Admin Dashboard</h1>
        <p>Welcome, {user.username}!</p>
      </header>

      <nav style={{ marginBottom: "2rem" }}>
        <button
          onClick={() => setActiveTab("users")}
          style={{
            padding: "0.5rem 1rem",
            marginRight: "0.5rem",
            background: activeTab === "users" ? "#4CAF50" : "#ddd",
            color: activeTab === "users" ? "white" : "black",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          Users
        </button>
        <button
          onClick={() => setActiveTab("players")}
          style={{
            padding: "0.5rem 1rem",
            marginRight: "0.5rem",
            background: activeTab === "players" ? "#4CAF50" : "#ddd",
            color: activeTab === "players" ? "white" : "black",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          Players
        </button>
        <button
          onClick={() => setActiveTab("mastercards")}
          style={{
            padding: "0.5rem 1rem",
            marginRight: "0.5rem",
            background: activeTab === "mastercards" ? "#4CAF50" : "#ddd",
            color: activeTab === "mastercards" ? "white" : "black",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          Master Cards
        </button>
        <button
          onClick={() => setActiveTab("playercards")}
          style={{
            padding: "0.5rem 1rem",
            marginRight: "0.5rem",
            background: activeTab === "playercards" ? "#4CAF50" : "#ddd",
            color: activeTab === "playercards" ? "white" : "black",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          Player Cards
        </button>
        <button
          onClick={() => setActiveTab("decks")}
          style={{
            padding: "0.5rem 1rem",
            marginRight: "0.5rem",
            background: activeTab === "decks" ? "#4CAF50" : "#ddd",
            color: activeTab === "decks" ? "white" : "black",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          Decks
        </button>
        <button
          onClick={() => setActiveTab("partners")}
          style={{
            padding: "0.5rem 1rem",
            background: activeTab === "partners" ? "#4CAF50" : "#ddd",
            color: activeTab === "partners" ? "white" : "black",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          Partners
        </button>
      </nav>

      <section style={{ background: "#f9f9f9", padding: "2rem", borderRadius: "8px" }}>
        {activeTab === "users" && <UserManagement />}
        {activeTab === "players" && <PlayerManagement />}
        {activeTab === "mastercards" && <MasterCardManagement />}
        {activeTab === "playercards" && <PlayerCardManagement />}
        {activeTab === "decks" && <DeckManagement />}
        {activeTab === "partners" && <PartnerManagement />}
      </section>

      <nav style={{ marginTop: "2rem" }}>
        <a
          href="/game"
          style={{
            padding: "0.5rem 1rem",
            background: "#666",
            color: "white",
            textDecoration: "none",
            borderRadius: "4px",
            display: "inline-block",
          }}
        >
          ← Back to Game
        </a>
      </nav>
    </main>
  );
}

export default Admin;
