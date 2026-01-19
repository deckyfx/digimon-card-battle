import { useState } from "react";
import { Link } from "react-router-dom";
import { useUser, usePlayer, useIsAdmin, useAuthStore } from "@react-app/store/authStore";

/**
 * Home page component
 * Main game landing page
 */
function Home() {
  const user = useUser();
  const player = usePlayer();
  const isAdmin = useIsAdmin();
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(player?.displayName || "");
  const [saving, setSaving] = useState(false);

  if (!user) {
    return null; // Should never happen due to Suspense
  }

  const handleSaveDisplayName = async () => {
    if (!player) return;

    setSaving(true);
    try {
      const response = await fetch(`/api/players/${player.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ displayName }),
      });
      const data = await response.json();

      if (data.success) {
        // Update Zustand store with new player data
        useAuthStore.getState().setAuth(user, data.data);
        setIsEditing(false);
      } else {
        alert(data.message);
      }
    } catch (err) {
      alert("Failed to update display name");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main style={{ padding: "2rem" }}>
      <h1>Digimon Card Battle - Game</h1>
      <p>Welcome back, {user.username}!</p>

      {player && (
        <section style={{ marginTop: "2rem" }}>
          <h2>Your Profile</h2>
          <div style={{ marginBottom: "1rem" }}>
            <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "bold" }}>
              Display Name:
            </label>
            {isEditing ? (
              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  style={{ padding: "0.5rem", fontSize: "1rem", flex: 1, maxWidth: "300px" }}
                  disabled={saving}
                />
                <button
                  onClick={handleSaveDisplayName}
                  disabled={saving}
                  style={{ padding: "0.5rem 1rem" }}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
                <button
                  onClick={() => {
                    setIsEditing(false);
                    setDisplayName(player.displayName);
                  }}
                  disabled={saving}
                  style={{ padding: "0.5rem 1rem" }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                <span style={{ fontSize: "1.2rem" }}>{player.displayName}</span>
                <button onClick={() => setIsEditing(true)} style={{ padding: "0.25rem 0.75rem" }}>
                  Edit
                </button>
              </div>
            )}
          </div>

          <h3 style={{ marginTop: "1.5rem" }}>Your Stats</h3>
          <p>
            Wins: {player.winCount} | Losses: {player.loseCount}
          </p>
          {player.winCount + player.loseCount > 0 && (
            <p>
              Win Rate:{" "}
              {((player.winCount / (player.winCount + player.loseCount)) * 100).toFixed(1)}%
            </p>
          )}
        </section>
      )}

      <nav style={{ marginTop: "2rem", display: "flex", gap: "1rem" }}>
        {isAdmin && (
          <Link
            to="/admin"
            style={{
              padding: "0.5rem 1rem",
              background: "#f44336",
              color: "white",
              textDecoration: "none",
              borderRadius: "4px",
            }}
          >
            Admin Dashboard
          </Link>
        )}
        <a
          href="/signout"
          style={{
            padding: "0.5rem 1rem",
            background: "#666",
            color: "white",
            textDecoration: "none",
            borderRadius: "4px",
          }}
        >
          Sign Out
        </a>
      </nav>
    </main>
  );
}

export default Home;
