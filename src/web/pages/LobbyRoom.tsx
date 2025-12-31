import React, { useEffect, useState } from "react";
import { useLobbySocket } from "../hooks/useLobbySocket";
import { lobbiesApi, type PeekDeck } from "../api";
import { navigate } from "../App";
import { CardFrame } from "../components/CardFrame";

interface Props {
  lobbyId: string;
  playerId: string;
}

/**
 * Lobby room page - Wait for opponent and ready up
 */
export function LobbyRoom({ lobbyId, playerId }: Props) {
  const {
    lobby,
    connected,
    error,
    battleStarted,
    lobbyClosed,
    peekedDeck,
    setReady,
    leaveLobby,
    peekDeck,
    clearPeekedDeck,
  } = useLobbySocket(lobbyId, playerId);

  const [leaving, setLeaving] = useState(false);

  // Navigate to battle when started
  useEffect(() => {
    if (battleStarted) {
      navigate(`/battle/${battleStarted.battleId}/${playerId}`);
    }
  }, [battleStarted, playerId]);

  // Navigate back if lobby closed
  useEffect(() => {
    if (lobbyClosed) {
      alert(lobbyClosed);
      navigate(`/lobbies/${playerId}`);
    }
  }, [lobbyClosed, playerId]);

  const handleLeave = async () => {
    setLeaving(true);
    try {
      leaveLobby();
      await lobbiesApi.leave(lobbyId, playerId);
      navigate(`/lobbies/${playerId}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to leave lobby");
      setLeaving(false);
    }
  };

  const isHost = lobby?.host.id === playerId;
  const isGuest = lobby?.guest?.id === playerId;
  const myReady = isHost ? lobby?.hostReady : lobby?.guestReady;
  const opponentReady = isHost ? lobby?.guestReady : lobby?.hostReady;
  const opponent = isHost ? lobby?.guest : lobby?.host;
  const hasOpponent = !!lobby?.guest;

  if (!lobby) {
    return (
      <div className="text-center py-8">
        {error ? (
          <div className="text-destructive">{error}</div>
        ) : (
          <div>Connecting to lobby...</div>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">{lobby.name}</h2>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span
              className={`w-2 h-2 rounded-full ${
                connected ? "bg-nature" : "bg-fire"
              }`}
            />
            {connected ? "Connected" : "Reconnecting..."}
          </div>
        </div>
        <button
          onClick={handleLeave}
          disabled={leaving}
          className="bg-destructive/20 hover:bg-destructive/30 text-destructive px-4 py-2 rounded-lg disabled:opacity-50"
        >
          {leaving ? "Leaving..." : "Leave Lobby"}
        </button>
      </div>

      {/* Players */}
      <div className="grid grid-cols-2 gap-6 mb-8">
        {/* Host */}
        <PlayerCard
          label="Host"
          player={lobby.host}
          isReady={lobby.hostReady}
          isMe={isHost}
          onPeekDeck={() => peekDeck(lobby.host.id)}
          showPeek={true}
        />

        {/* Guest */}
        {lobby.guest ? (
          <PlayerCard
            label="Challenger"
            player={lobby.guest}
            isReady={lobby.guestReady}
            isMe={isGuest}
            onPeekDeck={() => peekDeck(lobby.guest!.id)}
            showPeek={true}
          />
        ) : (
          <div className="bg-card border-2 border-dashed border-border rounded-lg p-6 flex flex-col items-center justify-center min-h-[200px]">
            <div className="text-4xl mb-2">⏳</div>
            <p className="text-muted-foreground text-center">
              Waiting for opponent...
            </p>
          </div>
        )}
      </div>

      {/* Ready Button */}
      <div className="flex justify-center gap-4">
        {hasOpponent ? (
          <button
            onClick={() => setReady(!myReady)}
            className={`px-8 py-3 rounded-lg text-lg font-bold ${
              myReady
                ? "bg-nature text-white"
                : "bg-primary hover:bg-primary/80 text-white"
            }`}
          >
            {myReady ? "✓ Ready!" : "Ready"}
          </button>
        ) : (
          <p className="text-muted-foreground">
            Waiting for an opponent to join...
          </p>
        )}
      </div>

      {/* Battle status */}
      {hasOpponent && (
        <div className="mt-6 text-center text-sm text-muted-foreground">
          {myReady && opponentReady ? (
            <span className="text-nature font-bold animate-pulse">
              Starting battle...
            </span>
          ) : myReady && !opponentReady ? (
            <span>Waiting for opponent to ready up...</span>
          ) : !myReady && opponentReady ? (
            <span>Your opponent is ready! Click Ready to start.</span>
          ) : (
            <span>Both players must click Ready to start the battle.</span>
          )}
        </div>
      )}

      {/* Peek Deck Modal */}
      {peekedDeck && (
        <PeekDeckModal deck={peekedDeck} onClose={clearPeekedDeck} />
      )}
    </div>
  );
}

/**
 * Player card component
 */
interface PlayerCardProps {
  label: string;
  player: { id: string; name: string; activeDeckId?: string | null };
  isReady: boolean;
  isMe: boolean;
  onPeekDeck: () => void;
  showPeek: boolean;
}

function PlayerCard({
  label,
  player,
  isReady,
  isMe,
  onPeekDeck,
  showPeek,
}: PlayerCardProps) {
  return (
    <div
      className={`bg-card border-2 rounded-lg p-6 ${
        isReady ? "border-nature" : "border-border"
      }`}
    >
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-muted-foreground">{label}</span>
        {isReady && (
          <span className="bg-nature/20 text-nature text-xs px-2 py-1 rounded-full">
            Ready
          </span>
        )}
      </div>

      <div className="flex items-center gap-4">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center text-2xl">
          {player.name.charAt(0).toUpperCase()}
        </div>
        <div>
          <h3 className="font-bold text-lg">
            {player.name}
            {isMe && (
              <span className="text-primary text-sm ml-2">(You)</span>
            )}
          </h3>
          <p className="text-sm text-muted-foreground">
            {player.activeDeckId ? "Deck ready" : "No deck"}
          </p>
        </div>
      </div>

      {showPeek && (
        <button
          onClick={onPeekDeck}
          className="mt-4 w-full bg-primary/20 hover:bg-primary/30 text-primary py-2 rounded-lg text-sm"
        >
          Peek Deck
        </button>
      )}
    </div>
  );
}

/**
 * Peek deck modal
 */
interface PeekDeckModalProps {
  deck: PeekDeck;
  onClose: () => void;
}

function PeekDeckModal({ deck, onClose }: PeekDeckModalProps) {
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-card border border-border rounded-lg p-6 max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-bold">{deck.name}</h3>
            <p className="text-sm text-muted-foreground">
              {deck.cards.length} cards
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-2xl"
          >
            &times;
          </button>
        </div>

        {/* Card Grid 10x3 */}
        <div className="flex-1 overflow-auto">
          <div className="grid grid-cols-10 gap-2">
            {deck.cards.map((card, index) => (
              <div key={index} className="aspect-[3/4]">
                <CardFrame
                  card={{
                    number: card.number,
                    name: card.name,
                    type: card.type as "digimon" | "option",
                    level: card.level || "",
                    specialty: card.specialty || "",
                    hp: 0,
                    dpr: 0,
                    dpb: 0,
                    cAttack: "",
                    cPow: 0,
                    tAttack: "",
                    tPow: 0,
                    xAttack: "",
                    xPow: 0,
                    xEffect: "",
                    xEffectSpeed: 0,
                    support: "",
                    supportSpeed: 0,
                    isPartner: false,
                    imgSrc: card.imgSrc || "",
                  }}
                  className="w-full h-full"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-border flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-muted text-foreground rounded-lg"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
