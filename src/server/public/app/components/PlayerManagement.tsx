import { useState, useEffect } from "react";
import type { Player } from "@react-app/types/api";

/**
 * Player management component for admin panel
 * Allows updating player stats (name, wins, losses)
 * Note: Deleting players should be done via User Management (cascade delete)
 */
function PlayerManagement() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    displayName: "",
    winCount: 0,
    loseCount: 0,
  });

  // Fetch players on mount
  useEffect(() => {
    fetchPlayers();
  }, []);

  const fetchPlayers = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/players", { credentials: "include" });
      const data = await response.json();

      if (data.success) {
        setPlayers(data.data);
        setError(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError("Failed to fetch players");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (player: Player) => {
    setEditingId(player.id);
    setEditForm({
      name: player.name,
      displayName: player.displayName,
      winCount: player.winCount,
      loseCount: player.loseCount,
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditForm({ name: "", displayName: "", winCount: 0, loseCount: 0 });
  };

  const handleUpdate = async (id: string) => {
    try {
      const response = await fetch(`/api/players/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(editForm),
      });
      const data = await response.json();

      if (data.success) {
        await fetchPlayers();
        setEditingId(null);
        setEditForm({ name: "", displayName: "", winCount: 0, loseCount: 0 });
      } else {
        alert(data.message);
      }
    } catch (err) {
      alert("Failed to update player");
    }
  };

  if (loading) {
    return <p>Loading players...</p>;
  }

  if (error) {
    return <p style={{ color: "red" }}>Error: {error}</p>;
  }

  return (
    <div>
      <h2>Player Management</h2>
      <p style={{ fontSize: "0.9rem", color: "#666", marginBottom: "1rem" }}>
        Note: To delete a player, delete the associated user (cascade delete will remove the
        player).
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: "2px solid #333" }}>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>User ID</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Name</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Display Name</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Wins</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Losses</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Win Rate</th>
            <th style={{ padding: "0.5rem", textAlign: "left" }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {players.map((player) => {
            const totalGames = player.winCount + player.loseCount;
            const winRate =
              totalGames > 0 ? ((player.winCount / totalGames) * 100).toFixed(1) : "N/A";

            return (
              <tr key={player.id} style={{ borderBottom: "1px solid #ddd" }}>
                <td style={{ padding: "0.5rem" }}>{player.userId}</td>
                <td style={{ padding: "0.5rem" }}>
                  {editingId === player.id ? (
                    <input
                      type="text"
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      style={{ padding: "0.25rem", width: "100%" }}
                    />
                  ) : (
                    player.name
                  )}
                </td>
                <td style={{ padding: "0.5rem" }}>
                  {editingId === player.id ? (
                    <input
                      type="text"
                      value={editForm.displayName}
                      onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                      style={{ padding: "0.25rem", width: "100%" }}
                    />
                  ) : (
                    player.displayName
                  )}
                </td>
                <td style={{ padding: "0.5rem" }}>
                  {editingId === player.id ? (
                    <input
                      type="number"
                      value={editForm.winCount}
                      onChange={(e) =>
                        setEditForm({ ...editForm, winCount: parseInt(e.target.value) || 0 })
                      }
                      style={{ padding: "0.25rem", width: "60px" }}
                      min="0"
                    />
                  ) : (
                    player.winCount
                  )}
                </td>
                <td style={{ padding: "0.5rem" }}>
                  {editingId === player.id ? (
                    <input
                      type="number"
                      value={editForm.loseCount}
                      onChange={(e) =>
                        setEditForm({ ...editForm, loseCount: parseInt(e.target.value) || 0 })
                      }
                      style={{ padding: "0.25rem", width: "60px" }}
                      min="0"
                    />
                  ) : (
                    player.loseCount
                  )}
                </td>
                <td style={{ padding: "0.5rem" }}>{winRate}</td>
                <td style={{ padding: "0.5rem", display: "flex", gap: "0.5rem" }}>
                  {editingId === player.id ? (
                    <>
                      <button onClick={() => handleUpdate(player.id)}>Save</button>
                      <button onClick={handleCancelEdit}>Cancel</button>
                    </>
                  ) : (
                    <button onClick={() => handleEdit(player)}>Edit</button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default PlayerManagement;
