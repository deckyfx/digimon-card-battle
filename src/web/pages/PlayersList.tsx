import React, { useState, useEffect } from "react";
import { playersApi, decksApi, cardsApi, type Player, type PlayerDeck, type Card } from "../api";
import { navigate } from "../App";
import { CardFrame } from "../components/CardFrame";

/**
 * Players list page
 */
export function PlayersList() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [peekingDeck, setPeekingDeck] = useState<PlayerDeck | null>(null);
  const [allCards, setAllCards] = useState<Card[]>([]);
  const [loadingDeck, setLoadingDeck] = useState(false);

  useEffect(() => {
    loadPlayers();
  }, []);

  const loadPlayers = async () => {
    try {
      setLoading(true);
      const [playersData, cardsData] = await Promise.all([
        playersApi.getAll(),
        cardsApi.getAll(),
      ]);
      setPlayers(playersData.players);
      setAllCards(cardsData.cards);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load players");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete player "${name}"?`)) return;
    try {
      await playersApi.delete(id);
      setPlayers(players.filter((p) => p.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete player");
    }
  };

  const handlePeekDeck = async (e: React.MouseEvent, deckId: string) => {
    e.stopPropagation();
    try {
      setLoadingDeck(true);
      const deck = await decksApi.getById(deckId);
      setPeekingDeck(deck);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to load deck");
    } finally {
      setLoadingDeck(false);
    }
  };

  const getCard = (cardId: string): Card | undefined => {
    return allCards.find((c) => c.number === cardId);
  };

  if (loading) return <div className="text-center py-8">Loading players...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Players</h2>
        <div className="flex gap-4">
          <button
            onClick={() => navigate("/players/add")}
            className="bg-primary hover:bg-primary/80 text-white px-4 py-2 rounded-lg"
          >
            Add New Player
          </button>
          <button
            onClick={() => navigate("/")}
            className="text-muted-foreground hover:text-foreground"
          >
            Back to Menu
          </button>
        </div>
      </div>

      {players.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          No players yet.{" "}
          <button onClick={() => navigate("/players/add")} className="text-primary hover:underline">
            Add one!
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {players.map((player) => (
            <div
              key={player.id}
              onClick={() => navigate(`/players/${player.id}`)}
              className="bg-card border border-border rounded-lg p-4 flex items-center justify-between hover:border-primary transition-colors cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-lg">{player.name}</h3>
                  {player.activeDeckId && (
                    <span className="bg-primary/20 text-primary text-xs px-2 py-0.5 rounded-full">
                      Deck Ready
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  W: {player.winCount} / L: {player.loseCount} | Created:{" "}
                  {new Date(player.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-2">
                {player.activeDeckId && (
                  <button
                    onClick={(e) => handlePeekDeck(e, player.activeDeckId!)}
                    disabled={loadingDeck}
                    className="bg-primary/20 hover:bg-primary/30 text-primary px-4 py-2 rounded-lg disabled:opacity-50"
                  >
                    {loadingDeck ? "..." : "Peek Deck"}
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(player.id, player.name);
                  }}
                  className="bg-destructive/20 hover:bg-destructive/30 text-destructive px-4 py-2 rounded-lg"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Peek Deck Modal */}
      {peekingDeck && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="bg-card border border-border rounded-lg p-6 max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-xl font-bold">{peekingDeck.name}</h3>
                <div className="flex gap-4 text-sm text-muted-foreground">
                  <span>{peekingDeck.cards.length}/30 cards</span>
                  <span>
                    <span className="text-nature">{peekingDeck.winCount}W</span>
                    {" / "}
                    <span className="text-fire">{peekingDeck.loseCount}L</span>
                  </span>
                </div>
              </div>
              <button
                onClick={() => setPeekingDeck(null)}
                className="text-muted-foreground hover:text-foreground text-2xl"
              >
                &times;
              </button>
            </div>

            {/* Stats */}
            <div className="flex gap-4 mb-4 text-sm">
              <div className="flex gap-3">
                <span>
                  <span className="text-primary font-medium">{peekingDeck.stats.digimonCount}</span> Digimon
                </span>
                <span>
                  <span className="text-rare font-medium">{peekingDeck.stats.optionCount}</span> Option
                </span>
              </div>
              <div className="flex gap-3">
                {peekingDeck.stats.fireCount > 0 && (
                  <span className="text-fire">Fire: {peekingDeck.stats.fireCount}</span>
                )}
                {peekingDeck.stats.iceCount > 0 && (
                  <span className="text-ice">Ice: {peekingDeck.stats.iceCount}</span>
                )}
                {peekingDeck.stats.natureCount > 0 && (
                  <span className="text-nature">Nature: {peekingDeck.stats.natureCount}</span>
                )}
                {peekingDeck.stats.darknessCount > 0 && (
                  <span className="text-darkness">Dark: {peekingDeck.stats.darknessCount}</span>
                )}
                {peekingDeck.stats.rareCount > 0 && (
                  <span className="text-rare">Rare: {peekingDeck.stats.rareCount}</span>
                )}
              </div>
            </div>

            {/* Card Grid 10x3 */}
            <div className="flex-1 overflow-auto">
              <div className="grid grid-cols-10 gap-2">
                {peekingDeck.cards.map((cardId, index) => {
                  const card = getCard(cardId);
                  if (!card) {
                    return (
                      <div
                        key={index}
                        className="aspect-[3/4] rounded-lg bg-muted/30 border border-border flex items-center justify-center text-muted-foreground text-xs"
                      >
                        ?
                      </div>
                    );
                  }
                  return (
                    <div key={index} className="aspect-[3/4]">
                      <CardFrame card={card} className="w-full h-full" />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-border flex justify-end">
              <button
                onClick={() => setPeekingDeck(null)}
                className="px-6 py-2 bg-muted text-foreground rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
