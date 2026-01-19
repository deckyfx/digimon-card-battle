import { useState, useEffect } from "react";

/**
 * Deck Management Component
 * Admin interface for CRUD operations on player decks
 */

interface DeckStats {
  totalCards: number;
  digimonCount: number;
  optionCount: number;
  specialtyBreakdown: Record<string, number>;
  levelBreakdown: Record<string, number>;
}

interface Deck {
  id: string;
  playerId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  winCount: number;
  loseCount: number;
  cards: string[];
  stats: DeckStats;
}

interface Player {
  id: string;
  name: string;
  displayName: string;
}

export function DeckManagement() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
  });
  const [createMode, setCreateMode] = useState(false);
  const [createForm, setCreateForm] = useState({
    playerId: "",
    name: "",
  });
  const [expandedDeckId, setExpandedDeckId] = useState<string | null>(null);

  useEffect(() => {
    fetchPlayers();
  }, []);

  useEffect(() => {
    if (selectedPlayerId) {
      fetchDecks(selectedPlayerId);
    }
  }, [selectedPlayerId]);

  const fetchPlayers = async () => {
    try {
      const response = await fetch("/api/players", {
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setPlayers(data.data);
        if (data.data.length > 0) {
          setSelectedPlayerId(data.data[0].id);
        }
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch players");
    }
  };

  const fetchDecks = async (playerId: string) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/decks/player/${playerId}`, {
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setDecks(data.data);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch decks");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (deck: Deck) => {
    setEditingId(deck.id);
    setEditForm({
      name: deck.name,
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditForm({
      name: "",
    });
  };

  const handleSaveEdit = async (id: string) => {
    try {
      const response = await fetch(`/api/decks/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(editForm),
      });
      const data = await response.json();

      if (data.success) {
        setDecks(
          decks.map((deck) =>
            deck.id === id ? { ...deck, ...editForm } : deck,
          ),
        );
        setEditingId(null);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update deck");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this deck?")) {
      return;
    }

    try {
      const response = await fetch(`/api/decks/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json();

      if (data.success) {
        setDecks(decks.filter((deck) => deck.id !== id));
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete deck");
    }
  };

  const handleCreate = async () => {
    try {
      const response = await fetch("/api/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(createForm),
      });
      const data = await response.json();

      if (data.success) {
        if (selectedPlayerId === createForm.playerId) {
          setDecks([...decks, data.data]);
        }
        setCreateMode(false);
        setCreateForm({
          playerId: "",
          name: "",
        });
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create deck");
    }
  };

  const toggleExpandDeck = (deckId: string) => {
    setExpandedDeckId(expandedDeckId === deckId ? null : deckId);
  };

  if (loading && decks.length === 0) {
    return <div>Loading decks...</div>;
  }

  return (
    <div>
      <h2>Deck Management</h2>

      {error && (
        <div
          style={{
            color: "red",
            padding: "1rem",
            background: "#ffebee",
            borderRadius: "4px",
            marginBottom: "1rem",
          }}
        >
          Error: {error}
          <button
            onClick={() => setError(null)}
            style={{ marginLeft: "1rem" }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Player Selection */}
      <div style={{ marginBottom: "1rem" }}>
        <label>
          Select Player:{" "}
          <select
            value={selectedPlayerId}
            onChange={(e) => setSelectedPlayerId(e.target.value)}
            style={{ padding: "0.5rem", marginLeft: "0.5rem" }}
          >
            <option value="">-- Select Player --</option>
            {players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.displayName} ({player.name})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Create New Deck Button */}
      {!createMode && selectedPlayerId && (
        <button
          onClick={() => setCreateMode(true)}
          style={{
            padding: "0.5rem 1rem",
            background: "#4CAF50",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            marginBottom: "1rem",
          }}
        >
          + Create New Deck
        </button>
      )}

      {/* Create Form */}
      {createMode && (
        <div
          style={{
            background: "#e8f5e9",
            padding: "1rem",
            borderRadius: "4px",
            marginBottom: "1rem",
          }}
        >
          <h3>Create New Deck</h3>
          <div style={{ marginBottom: "0.5rem" }}>
            <label>
              Player:{" "}
              <select
                value={createForm.playerId}
                onChange={(e) =>
                  setCreateForm({ ...createForm, playerId: e.target.value })
                }
                style={{ padding: "0.25rem", marginLeft: "0.5rem" }}
              >
                <option value="">-- Select Player --</option>
                {players.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.displayName} ({player.name})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div style={{ marginBottom: "0.5rem" }}>
            <label>
              Deck Name:{" "}
              <input
                type="text"
                value={createForm.name}
                onChange={(e) =>
                  setCreateForm({ ...createForm, name: e.target.value })
                }
                style={{ padding: "0.25rem", marginLeft: "0.5rem" }}
              />
            </label>
          </div>
          <button
            onClick={handleCreate}
            style={{
              padding: "0.5rem 1rem",
              background: "#4CAF50",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              marginRight: "0.5rem",
            }}
          >
            Create
          </button>
          <button
            onClick={() => {
              setCreateMode(false);
              setCreateForm({ playerId: "", name: "" });
            }}
            style={{
              padding: "0.5rem 1rem",
              background: "#757575",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Decks Table */}
      {selectedPlayerId && (
        <div>
          <h3>
            Decks for {players.find((p) => p.id === selectedPlayerId)?.displayName} ({decks.length}/3)
          </h3>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              background: "white",
            }}
          >
            <thead>
              <tr style={{ background: "#e0e0e0" }}>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  Name
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  Cards
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  W/L
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  Created
                </th>
                <th style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {decks.map((deck) => (
                <>
                  <tr key={deck.id}>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {editingId === deck.id ? (
                        <input
                          type="text"
                          value={editForm.name}
                          onChange={(e) =>
                            setEditForm({ ...editForm, name: e.target.value })
                          }
                          style={{ padding: "0.25rem", width: "90%" }}
                        />
                      ) : (
                        <span
                          onClick={() => toggleExpandDeck(deck.id)}
                          style={{ cursor: "pointer", color: "#2196F3" }}
                        >
                          {expandedDeckId === deck.id ? "▼ " : "► "}
                          {deck.name}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {deck.stats.totalCards}/30
                      {deck.stats.totalCards === 30 ? " ✓" : " (incomplete)"}
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {deck.winCount}/{deck.loseCount}
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {new Date(deck.createdAt).toLocaleDateString()}
                    </td>
                    <td style={{ padding: "0.5rem", border: "1px solid #ccc" }}>
                      {editingId === deck.id ? (
                        <>
                          <button
                            onClick={() => handleSaveEdit(deck.id)}
                            style={{
                              padding: "0.25rem 0.5rem",
                              background: "#4CAF50",
                              color: "white",
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                              marginRight: "0.25rem",
                            }}
                          >
                            Save
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            style={{
                              padding: "0.25rem 0.5rem",
                              background: "#757575",
                              color: "white",
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                            }}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => handleEdit(deck)}
                            style={{
                              padding: "0.25rem 0.5rem",
                              background: "#2196F3",
                              color: "white",
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                              marginRight: "0.25rem",
                            }}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(deck.id)}
                            style={{
                              padding: "0.25rem 0.5rem",
                              background: "#f44336",
                              color: "white",
                              border: "none",
                              borderRadius: "4px",
                              cursor: "pointer",
                            }}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                  {/* Expanded deck details */}
                  {expandedDeckId === deck.id && (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          padding: "1rem",
                          border: "1px solid #ccc",
                          background: "#f5f5f5",
                        }}
                      >
                        <div>
                          <h4>Deck Statistics</h4>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                            <div>
                              <strong>Card Types:</strong>
                              <ul>
                                <li>Digimon: {deck.stats.digimonCount}</li>
                                <li>Option: {deck.stats.optionCount}</li>
                              </ul>
                            </div>
                            <div>
                              <strong>Specialties:</strong>
                              <ul>
                                {Object.entries(deck.stats.specialtyBreakdown).map(([spec, count]) => (
                                  <li key={spec}>{spec}: {count}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                          <div style={{ marginTop: "1rem" }}>
                            <strong>Levels:</strong>
                            <div>
                              {Object.entries(deck.stats.levelBreakdown).map(([level, count]) => (
                                <span key={level} style={{ marginRight: "1rem" }}>
                                  {level}: {count}
                                </span>
                              ))}
                            </div>
                          </div>
                          {deck.cards.length > 0 && (
                            <div style={{ marginTop: "1rem" }}>
                              <strong>Cards ({deck.cards.length}):</strong>
                              <div style={{ maxHeight: "200px", overflow: "auto", padding: "0.5rem", background: "white" }}>
                                {deck.cards.map((cardId, idx) => (
                                  <span key={idx} style={{ marginRight: "0.5rem" }}>
                                    {cardId}
                                    {idx < deck.cards.length - 1 ? "," : ""}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
