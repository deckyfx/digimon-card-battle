import React, { useState, useEffect } from "react";
import { lobbiesApi, playersApi, type LobbyListItem, type Player } from "../api";
import { navigate } from "../App";

interface Props {
  playerId: string;
}

/**
 * Lobby list page - Browse and join game lobbies
 */
export function LobbyList({ playerId }: Props) {
  const [lobbies, setLobbies] = useState<LobbyListItem[]>([]);
  const [player, setPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showHostDialog, setShowHostDialog] = useState(false);
  const [lobbyName, setLobbyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState<string | null>(null);

  useEffect(() => {
    loadData();
    // Poll for lobby updates every 3 seconds
    const interval = setInterval(loadLobbies, 3000);
    return () => clearInterval(interval);
  }, [playerId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [playerData, lobbiesData] = await Promise.all([
        playersApi.getById(playerId),
        lobbiesApi.getAll(),
      ]);
      setPlayer(playerData);
      setLobbies(lobbiesData.lobbies);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const loadLobbies = async () => {
    try {
      const data = await lobbiesApi.getAll();
      setLobbies(data.lobbies);
    } catch (err) {
      // Silently fail on poll errors
    }
  };

  const handleHostGame = () => {
    if (!player?.activeDeckId) {
      alert("You need an active deck to host a game. Go to Manage Decks first.");
      return;
    }
    setShowHostDialog(true);
  };

  const createLobby = async () => {
    if (!lobbyName.trim()) return;

    try {
      setCreating(true);
      const lobby = await lobbiesApi.create({
        hostPlayerId: playerId,
        name: lobbyName.trim(),
      });
      navigate(`/lobby/${lobby.id}/${playerId}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create lobby";
      if (message.includes("already in a lobby")) {
        if (confirm(`${message}\n\nDo you want to force-leave all lobbies and try again?`)) {
          await handleForceLeave();
          // Retry creating after force leave
          try {
            const lobby = await lobbiesApi.create({
              hostPlayerId: playerId,
              name: lobbyName.trim(),
            });
            navigate(`/lobby/${lobby.id}/${playerId}`);
            return;
          } catch (retryErr) {
            alert(retryErr instanceof Error ? retryErr.message : "Still failed to create lobby");
          }
        }
      } else {
        alert(message);
      }
    } finally {
      setCreating(false);
    }
  };

  const handleForceLeave = async () => {
    try {
      const result = await lobbiesApi.forceLeave(playerId);
      if (result.cleaned > 0) {
        console.log(`Force-left ${result.cleaned} lobby(ies)`);
        await loadLobbies();
      }
      return result;
    } catch (err) {
      console.error("Force leave failed:", err);
    }
  };

  const joinLobby = async (lobbyId: string) => {
    if (!player?.activeDeckId) {
      alert("You need an active deck to join a game. Go to Manage Decks first.");
      return;
    }

    try {
      setJoining(lobbyId);
      await lobbiesApi.join(lobbyId, playerId);
      navigate(`/lobby/${lobbyId}/${playerId}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to join lobby");
    } finally {
      setJoining(null);
    }
  };

  if (loading) return <div className="text-center py-8">Loading...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;

  const waitingLobbies = lobbies.filter((l) => l.status === "waiting" && !l.guest);
  const inProgressLobbies = lobbies.filter((l) => l.status === "in_battle" || l.guest);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">Battle Lobby</h2>
          <p className="text-muted-foreground">Playing as {player?.name}</p>
        </div>
        <div className="flex gap-4">
          <button
            onClick={handleHostGame}
            className="bg-primary hover:bg-primary/80 text-white px-4 py-2 rounded-lg"
          >
            Host Game
          </button>
          <button
            onClick={async () => {
              const result = await handleForceLeave();
              if (result && result.cleaned > 0) {
                alert(`Left ${result.cleaned} stuck lobby(ies)`);
              } else {
                alert("No stuck lobbies found");
              }
            }}
            className="bg-fire hover:bg-fire/80 text-white px-4 py-2 rounded-lg"
            title="Force leave any stuck lobbies"
          >
            Force Leave
          </button>
          <button
            onClick={() => navigate(`/players/${playerId}`)}
            className="text-muted-foreground hover:text-foreground"
          >
            Back to Profile
          </button>
        </div>
      </div>

      {/* Active Deck Status */}
      {!player?.activeDeckId && (
        <div className="mb-6 p-4 bg-fire/20 border border-fire rounded-lg">
          <p className="text-fire">
            You need an active deck to play.{" "}
            <button
              onClick={() => navigate(`/players/${playerId}/decks`)}
              className="underline hover:no-underline"
            >
              Manage your decks
            </button>
          </p>
        </div>
      )}

      {/* Available Lobbies */}
      <div className="mb-8">
        <h3 className="text-lg font-bold mb-4">Available Games ({waitingLobbies.length})</h3>
        {waitingLobbies.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground bg-card border border-border rounded-lg">
            No games available. Host one to get started!
          </div>
        ) : (
          <div className="space-y-3">
            {waitingLobbies.map((lobby) => (
              <div
                key={lobby.id}
                className="bg-card border border-border rounded-lg p-4 flex items-center justify-between"
              >
                <div>
                  <h4 className="font-bold">{lobby.name}</h4>
                  <p className="text-sm text-muted-foreground">
                    Hosted by {lobby.host.name} • Created{" "}
                    {new Date(lobby.createdAt).toLocaleTimeString()}
                  </p>
                </div>
                <button
                  onClick={() => joinLobby(lobby.id)}
                  disabled={joining === lobby.id || lobby.host.id === playerId || !player?.activeDeckId}
                  className="bg-nature hover:bg-nature/80 text-white px-4 py-2 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {joining === lobby.id
                    ? "Joining..."
                    : lobby.host.id === playerId
                    ? "Your Lobby"
                    : "Join"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* In Progress Games */}
      {inProgressLobbies.length > 0 && (
        <div>
          <h3 className="text-lg font-bold mb-4">Games In Progress ({inProgressLobbies.length})</h3>
          <div className="space-y-3">
            {inProgressLobbies.map((lobby) => (
              <div
                key={lobby.id}
                className="bg-card border border-border rounded-lg p-4 flex items-center justify-between opacity-60"
              >
                <div>
                  <h4 className="font-bold">{lobby.name}</h4>
                  <p className="text-sm text-muted-foreground">
                    {lobby.host.name} vs {lobby.guest?.name || "Waiting..."} •{" "}
                    {lobby.status === "in_battle" ? "In Battle" : "Waiting for players"}
                  </p>
                </div>
                <span className="text-sm text-muted-foreground px-3 py-1 bg-muted rounded">
                  {lobby.status === "in_battle" ? "In Battle" : "Full"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Host Game Dialog */}
      {showHostDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-card border border-border rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Host a Game</h3>
            <input
              type="text"
              placeholder="Enter lobby name..."
              value={lobbyName}
              onChange={(e) => setLobbyName(e.target.value)}
              className="w-full px-4 py-2 bg-background border border-border rounded-lg text-foreground mb-4"
              onKeyDown={(e) => e.key === "Enter" && createLobby()}
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={createLobby}
                disabled={!lobbyName.trim() || creating}
                className="flex-1 bg-primary hover:bg-primary/80 text-white py-2 rounded-lg disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Lobby"}
              </button>
              <button
                onClick={() => {
                  setShowHostDialog(false);
                  setLobbyName("");
                }}
                className="px-6 py-2 bg-muted text-foreground rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
