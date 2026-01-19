import { useState, useEffect } from "react";
import type { PlayerCard } from "@react-app/types/api";

/**
 * Player Card Management Component
 * Admin interface for CRUD operations on player card ownership
 */
export function PlayerCardManagement() {
  const [playerCards, setPlayerCards] = useState<PlayerCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    numOwned: 0,
    winCount: 0,
    loseCount: 0,
    highestHp: 0,
    highestC: 0,
    highestT: 0,
    highestX: 0,
  });
  const [createMode, setCreateMode] = useState(false);
  const [createForm, setCreateForm] = useState({
    playerId: "",
    cardId: "",
    numOwned: 1,
  });

  useEffect(() => {
    fetchPlayerCards();
  }, []);

  const fetchPlayerCards = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/player-cards", {
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setPlayerCards(data.data);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch player cards",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (playerCard: PlayerCard) => {
    setEditingId(playerCard.id);
    setEditForm({
      numOwned: playerCard.numOwned,
      winCount: playerCard.winCount,
      loseCount: playerCard.loseCount,
      highestHp: playerCard.highestHp,
      highestC: playerCard.highestC,
      highestT: playerCard.highestT,
      highestX: playerCard.highestX,
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditForm({
      numOwned: 0,
      winCount: 0,
      loseCount: 0,
      highestHp: 0,
      highestC: 0,
      highestT: 0,
      highestX: 0,
    });
  };

  const handleSaveEdit = async (id: number) => {
    try {
      const response = await fetch(`/api/player-cards/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(editForm),
      });
      const data = await response.json();

      if (data.success) {
        setPlayerCards(
          playerCards.map((pc) =>
            pc.id === id ? { ...pc, ...editForm } : pc,
          ),
        );
        setEditingId(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update player card",
      );
    }
  };

  const handleDelete = async (id: number) => {
    if (
      !confirm(
        `Are you sure you want to delete this player card entry? This action cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      const response = await fetch(`/api/player-cards/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setPlayerCards(playerCards.filter((pc) => pc.id !== id));
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete player card",
      );
    }
  };

  const handleCreate = async () => {
    try {
      const response = await fetch("/api/player-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(createForm),
      });
      const data = await response.json();

      if (data.success) {
        setPlayerCards([...playerCards, data.data]);
        setCreateMode(false);
        setCreateForm({
          playerId: "",
          cardId: "",
          numOwned: 1,
        });
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create player card",
      );
    }
  };

  const calculateWinRate = (wins: number, losses: number) => {
    const total = wins + losses;
    if (total === 0) return "N/A";
    return `${((wins / total) * 100).toFixed(1)}%`;
  };

  if (loading) return <div>Loading player cards...</div>;
  if (error) return <div style={{ color: "red" }}>Error: {error}</div>;

  return (
    <div>
      <div
        style={{
          marginBottom: "1rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h2>Player Cards ({playerCards.length})</h2>
        <button
          onClick={() => setCreateMode(!createMode)}
          style={{
            padding: "0.5rem 1rem",
            backgroundColor: createMode ? "#6c757d" : "#28a745",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          {createMode ? "Cancel" : "Assign Card to Player"}
        </button>
      </div>

      {createMode && (
        <div
          style={{
            marginBottom: "1rem",
            padding: "1rem",
            border: "1px solid #dee2e6",
            borderRadius: "4px",
          }}
        >
          <h3>Assign Card to Player</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "0.5rem",
            }}
          >
            <input
              type="text"
              placeholder="Player ID"
              value={createForm.playerId}
              onChange={(e) =>
                setCreateForm({ ...createForm, playerId: e.target.value })
              }
              style={{ padding: "0.25rem" }}
            />
            <input
              type="text"
              placeholder="Card ID"
              value={createForm.cardId}
              onChange={(e) =>
                setCreateForm({ ...createForm, cardId: e.target.value })
              }
              style={{ padding: "0.25rem" }}
            />
            <input
              type="number"
              placeholder="Number Owned"
              value={createForm.numOwned}
              onChange={(e) =>
                setCreateForm({
                  ...createForm,
                  numOwned: Number(e.target.value),
                })
              }
              style={{ padding: "0.25rem" }}
            />
          </div>
          <button
            onClick={handleCreate}
            style={{
              marginTop: "0.5rem",
              padding: "0.5rem 1rem",
              backgroundColor: "#28a745",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            Assign Card
          </button>
        </div>
      )}

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "0.875rem",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#f8f9fa" }}>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "left",
                  border: "1px solid #dee2e6",
                }}
              >
                ID
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "left",
                  border: "1px solid #dee2e6",
                }}
              >
                Player ID
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "left",
                  border: "1px solid #dee2e6",
                }}
              >
                Card ID
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "right",
                  border: "1px solid #dee2e6",
                }}
              >
                Owned
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "right",
                  border: "1px solid #dee2e6",
                }}
              >
                Wins
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "right",
                  border: "1px solid #dee2e6",
                }}
              >
                Losses
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "right",
                  border: "1px solid #dee2e6",
                }}
              >
                Win Rate
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "right",
                  border: "1px solid #dee2e6",
                }}
              >
                High HP
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "right",
                  border: "1px solid #dee2e6",
                }}
              >
                High C
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "right",
                  border: "1px solid #dee2e6",
                }}
              >
                High T
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "right",
                  border: "1px solid #dee2e6",
                }}
              >
                High X
              </th>
              <th
                style={{
                  padding: "0.5rem",
                  textAlign: "center",
                  border: "1px solid #dee2e6",
                }}
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {playerCards.map((pc) => (
              <tr key={pc.id}>
                {editingId === pc.id ? (
                  <>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      {pc.id}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      {pc.playerId}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      {pc.cardId}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      <input
                        type="number"
                        value={editForm.numOwned}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            numOwned: Number(e.target.value),
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "0.25rem",
                          textAlign: "right",
                        }}
                      />
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      <input
                        type="number"
                        value={editForm.winCount}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            winCount: Number(e.target.value),
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "0.25rem",
                          textAlign: "right",
                        }}
                      />
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      <input
                        type="number"
                        value={editForm.loseCount}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            loseCount: Number(e.target.value),
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "0.25rem",
                          textAlign: "right",
                        }}
                      />
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "right",
                      }}
                    >
                      {calculateWinRate(editForm.winCount, editForm.loseCount)}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      <input
                        type="number"
                        value={editForm.highestHp}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            highestHp: Number(e.target.value),
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "0.25rem",
                          textAlign: "right",
                        }}
                      />
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      <input
                        type="number"
                        value={editForm.highestC}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            highestC: Number(e.target.value),
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "0.25rem",
                          textAlign: "right",
                        }}
                      />
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      <input
                        type="number"
                        value={editForm.highestT}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            highestT: Number(e.target.value),
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "0.25rem",
                          textAlign: "right",
                        }}
                      />
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      <input
                        type="number"
                        value={editForm.highestX}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            highestX: Number(e.target.value),
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "0.25rem",
                          textAlign: "right",
                        }}
                      />
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "center",
                      }}
                    >
                      <button
                        onClick={() => handleSaveEdit(pc.id)}
                        style={{
                          padding: "0.25rem 0.5rem",
                          marginRight: "0.25rem",
                          backgroundColor: "#28a745",
                          color: "white",
                          border: "none",
                          borderRadius: "3px",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        Save
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        style={{
                          padding: "0.25rem 0.5rem",
                          backgroundColor: "#6c757d",
                          color: "white",
                          border: "none",
                          borderRadius: "3px",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        Cancel
                      </button>
                    </td>
                  </>
                ) : (
                  <>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      {pc.id}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      {pc.playerId}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                      }}
                    >
                      {pc.cardId}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "right",
                      }}
                    >
                      {pc.numOwned}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "right",
                      }}
                    >
                      {pc.winCount}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "right",
                      }}
                    >
                      {pc.loseCount}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "right",
                      }}
                    >
                      {calculateWinRate(pc.winCount, pc.loseCount)}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "right",
                      }}
                    >
                      {pc.highestHp}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "right",
                      }}
                    >
                      {pc.highestC}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "right",
                      }}
                    >
                      {pc.highestT}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "right",
                      }}
                    >
                      {pc.highestX}
                    </td>
                    <td
                      style={{
                        padding: "0.5rem",
                        border: "1px solid #dee2e6",
                        textAlign: "center",
                      }}
                    >
                      <button
                        onClick={() => handleEdit(pc)}
                        style={{
                          padding: "0.25rem 0.5rem",
                          marginRight: "0.25rem",
                          backgroundColor: "#007bff",
                          color: "white",
                          border: "none",
                          borderRadius: "3px",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(pc.id)}
                        style={{
                          padding: "0.25rem 0.5rem",
                          backgroundColor: "#dc3545",
                          color: "white",
                          border: "none",
                          borderRadius: "3px",
                          cursor: "pointer",
                          fontSize: "0.75rem",
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
