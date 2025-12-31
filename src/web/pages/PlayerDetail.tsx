import React, { useState, useEffect } from "react";
import { playersApi, type PlayerDetail as PlayerDetailType } from "../api";
import { navigate } from "../App";

interface Props {
  playerId: string;
}

/**
 * Player Detail page with sub-menu
 */
export function PlayerDetail({ playerId }: Props) {
  const [player, setPlayer] = useState<PlayerDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPlayer();
  }, [playerId]);

  const loadPlayer = async () => {
    try {
      setLoading(true);
      const data = await playersApi.getById(playerId);
      setPlayer(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load player");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="text-center py-8">Loading player...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;
  if (!player) return <div className="text-center py-8">Player not found</div>;

  const menuItems = [
    { label: "Battle Arena", path: `/lobbies/${playerId}`, icon: "⚔️", highlight: true },
    { label: "Manage Decks", path: `/players/${playerId}/decks`, icon: "📚" },
    { label: "Partners", path: `/players/${playerId}/partners`, icon: "🤝" },
    { label: "Card Inventory", path: `/players/${playerId}/inventory`, icon: "🎴" },
    { label: "[Debug] Obtain Card", path: `/players/${playerId}/obtain`, icon: "🔧" },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">{player.name}</h2>
          <p className="text-muted-foreground">
            W: {player.winCount} / L: {player.loseCount} | Cards: {player.cards.length} | Decks:{" "}
            {player.decks.length}
          </p>
        </div>
        <button
          onClick={() => navigate("/players")}
          className="text-muted-foreground hover:text-foreground"
        >
          Back to Players
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {menuItems.map((item) => (
          <button
            key={item.label}
            onClick={() => navigate(item.path)}
            className={`p-6 rounded-lg border text-left transition-colors ${
              (item as any).highlight
                ? "bg-primary/20 border-primary hover:bg-primary/30"
                : "bg-card border-border hover:border-primary hover:bg-card/80"
            }`}
          >
            <div className="text-3xl mb-2">{item.icon}</div>
            <div className="font-semibold">{item.label}</div>
            {(item as any).highlight && !player.activeDeckId && (
              <div className="text-sm text-fire mt-1">Need active deck</div>
            )}
          </button>
        ))}
      </div>

      <div className="mt-8 p-4 bg-card border border-border rounded-lg">
        <h3 className="font-semibold mb-2">Player Stats</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Total Cards:</span>
            <span className="ml-2 font-medium">{player.cards.length}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Total Decks:</span>
            <span className="ml-2 font-medium">{player.decks.length}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Win Rate:</span>
            <span className="ml-2 font-medium">
              {player.winCount + player.loseCount > 0
                ? ((player.winCount / (player.winCount + player.loseCount)) * 100).toFixed(1)
                : 0}
              %
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">Created:</span>
            <span className="ml-2 font-medium">
              {new Date(player.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
