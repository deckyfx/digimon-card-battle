import { Elysia } from "elysia";
import { db, battleLobbies, players, playerDecks, masterCards } from "../../db";
import { eq } from "drizzle-orm";

/**
 * WebSocket connection data stored per client
 */
interface WSClientData {
  lobbyId: string | null;
  playerId: string | null;
}

/**
 * Track connected clients per lobby
 * Map<lobbyId, Map<playerId, WebSocket>>
 */
const lobbyConnections = new Map<string, Map<string, any>>();

/**
 * Broadcast message to all clients in a lobby
 */
function broadcastToLobby(lobbyId: string, message: object, excludePlayerId?: string) {
  const clients = lobbyConnections.get(lobbyId);
  if (!clients) return;

  const messageStr = JSON.stringify(message);
  for (const [playerId, ws] of clients) {
    if (playerId !== excludePlayerId) {
      try {
        ws.send(messageStr);
      } catch (err) {
        console.error(`Failed to send to player ${playerId}:`, err);
      }
    }
  }
}

/**
 * Send message to a specific client
 */
function sendToClient(lobbyId: string, playerId: string, message: object) {
  const clients = lobbyConnections.get(lobbyId);
  if (!clients) return;

  const ws = clients.get(playerId);
  if (ws) {
    try {
      ws.send(JSON.stringify(message));
    } catch (err) {
      console.error(`Failed to send to player ${playerId}:`, err);
    }
  }
}

/**
 * Get lobby state with player details
 */
async function getLobbyState(lobbyId: string) {
  const lobby = await db.query.battleLobbies.findFirst({
    where: eq(battleLobbies.id, lobbyId),
    with: {
      host: true,
      guest: true,
    },
  });

  if (!lobby) return null;

  return {
    id: lobby.id,
    name: lobby.name,
    status: lobby.status,
    hostReady: lobby.hostReady,
    guestReady: lobby.guestReady,
    battleId: lobby.battleId,
    host: {
      id: lobby.host.id,
      name: lobby.host.name,
      activeDeckId: lobby.host.activeDeckId,
    },
    guest: lobby.guest
      ? {
          id: lobby.guest.id,
          name: lobby.guest.name,
          activeDeckId: lobby.guest.activeDeckId,
        }
      : null,
  };
}

/**
 * Get deck data for peeking
 */
async function getDeckForPeek(playerId: string) {
  const player = await db.query.players.findFirst({
    where: eq(players.id, playerId),
  });

  if (!player || !player.activeDeckId) return null;

  const deck = await db.query.playerDecks.findFirst({
    where: eq(playerDecks.id, player.activeDeckId),
    with: {
      cards: {
        orderBy: (cards, { asc }) => [asc(cards.position)],
      },
    },
  });

  if (!deck) return null;

  // Get card details
  const cardIds = deck.cards.map((c) => c.cardId);
  const allCards = await db.select().from(masterCards);
  const cardMap = new Map(allCards.map((c) => [c.number, c]));

  return {
    id: deck.id,
    name: deck.name,
    cards: cardIds.map((id) => {
      const card = cardMap.get(id);
      return card
        ? {
            number: card.number,
            name: card.name,
            type: card.type,
            level: card.level,
            specialty: card.specialty,
            imgSrc: card.imgSrc,
          }
        : { number: id, name: "Unknown", type: "unknown" };
    }),
  };
}

/**
 * Handle player leaving a lobby
 */
async function handlePlayerLeave(lobbyId: string, playerId: string) {
  const lobby = await db.query.battleLobbies.findFirst({
    where: eq(battleLobbies.id, lobbyId),
  });

  if (!lobby) return;

  const now = new Date().toISOString();

  // If host leaves, close the lobby
  if (lobby.hostPlayerId === playerId) {
    await db
      .update(battleLobbies)
      .set({ status: "finished", updatedAt: now })
      .where(eq(battleLobbies.id, lobbyId));

    // Notify remaining guest
    broadcastToLobby(lobbyId, {
      type: "lobby_closed",
      reason: "Host left the lobby",
    });

    // Clean up connections
    lobbyConnections.delete(lobbyId);
  }
  // If guest leaves, update lobby
  else if (lobby.guestPlayerId === playerId) {
    await db
      .update(battleLobbies)
      .set({
        guestPlayerId: null,
        guestReady: false,
        updatedAt: now,
      })
      .where(eq(battleLobbies.id, lobbyId));

    // Notify host
    const lobbyState = await getLobbyState(lobbyId);
    broadcastToLobby(lobbyId, {
      type: "player_left",
      playerId,
      lobby: lobbyState,
    });

    // Remove from connections
    const clients = lobbyConnections.get(lobbyId);
    if (clients) {
      clients.delete(playerId);
    }
  }
}

/**
 * Lobby WebSocket routes
 */
export const lobbyWsRoutes = new Elysia()
  .ws("/ws/lobby", {
    open(ws) {
      // Initialize client data
      (ws.data as any).clientData = {
        lobbyId: null,
        playerId: null,
      } as WSClientData;
    },

    async message(ws, message: any) {
      const clientData = (ws.data as any).clientData as WSClientData;

      try {
        const msg = typeof message === "string" ? JSON.parse(message) : message;

        switch (msg.type) {
          case "join_lobby": {
            const { lobbyId, playerId } = msg;

            // Verify lobby exists and player is in it
            const lobby = await db.query.battleLobbies.findFirst({
              where: eq(battleLobbies.id, lobbyId),
            });

            if (!lobby) {
              ws.send(JSON.stringify({ type: "error", message: "Lobby not found" }));
              return;
            }

            if (lobby.hostPlayerId !== playerId && lobby.guestPlayerId !== playerId) {
              ws.send(JSON.stringify({ type: "error", message: "You are not in this lobby" }));
              return;
            }

            // Store client data
            clientData.lobbyId = lobbyId;
            clientData.playerId = playerId;

            // Add to lobby connections
            if (!lobbyConnections.has(lobbyId)) {
              lobbyConnections.set(lobbyId, new Map());
            }
            lobbyConnections.get(lobbyId)!.set(playerId, ws);

            // Send current lobby state
            const lobbyState = await getLobbyState(lobbyId);
            ws.send(JSON.stringify({ type: "lobby_state", lobby: lobbyState }));

            // Notify other players
            broadcastToLobby(
              lobbyId,
              {
                type: "player_connected",
                playerId,
                lobby: lobbyState,
              },
              playerId
            );
            break;
          }

          case "leave_lobby": {
            if (!clientData.lobbyId || !clientData.playerId) return;

            await handlePlayerLeave(clientData.lobbyId, clientData.playerId);
            break;
          }

          case "ready": {
            if (!clientData.lobbyId || !clientData.playerId) return;

            const lobby = await db.query.battleLobbies.findFirst({
              where: eq(battleLobbies.id, clientData.lobbyId),
            });

            if (!lobby || lobby.status !== "waiting") return;

            const now = new Date().toISOString();
            const isHost = lobby.hostPlayerId === clientData.playerId;

            // Update ready status
            if (isHost) {
              await db
                .update(battleLobbies)
                .set({ hostReady: msg.ready, updatedAt: now })
                .where(eq(battleLobbies.id, clientData.lobbyId));
            } else {
              await db
                .update(battleLobbies)
                .set({ guestReady: msg.ready, updatedAt: now })
                .where(eq(battleLobbies.id, clientData.lobbyId));
            }

            // Broadcast updated state
            const lobbyState = await getLobbyState(clientData.lobbyId);
            broadcastToLobby(clientData.lobbyId, {
              type: "ready_changed",
              playerId: clientData.playerId,
              ready: msg.ready,
              lobby: lobbyState,
            });

            // Check if both players are ready
            const updatedLobby = await db.query.battleLobbies.findFirst({
              where: eq(battleLobbies.id, clientData.lobbyId),
            });

            if (
              updatedLobby &&
              updatedLobby.hostReady &&
              updatedLobby.guestReady &&
              updatedLobby.guestPlayerId
            ) {
              // Create battle and start
              const battleId = crypto.randomUUID();

              await db
                .update(battleLobbies)
                .set({
                  status: "in_battle",
                  battleId,
                  updatedAt: now,
                })
                .where(eq(battleLobbies.id, clientData.lobbyId));

              // Notify all players to go to battle
              broadcastToLobby(clientData.lobbyId, {
                type: "battle_started",
                battleId,
                lobbyId: clientData.lobbyId,
              });
            }
            break;
          }

          case "peek_deck": {
            if (!clientData.lobbyId || !clientData.playerId) return;

            const { targetPlayerId } = msg;

            // Verify target is in the same lobby
            const lobby = await db.query.battleLobbies.findFirst({
              where: eq(battleLobbies.id, clientData.lobbyId),
            });

            if (!lobby) return;

            if (lobby.hostPlayerId !== targetPlayerId && lobby.guestPlayerId !== targetPlayerId) {
              ws.send(JSON.stringify({ type: "error", message: "Player not in this lobby" }));
              return;
            }

            // Get deck data
            const deck = await getDeckForPeek(targetPlayerId);

            ws.send(
              JSON.stringify({
                type: "deck_peek",
                playerId: targetPlayerId,
                deck,
              })
            );
            break;
          }

          default:
            ws.send(JSON.stringify({ type: "error", message: "Unknown message type" }));
        }
      } catch (err) {
        console.error("WebSocket message error:", err);
        ws.send(JSON.stringify({ type: "error", message: "Invalid message format" }));
      }
    },

    async close(ws) {
      const clientData = (ws.data as any).clientData as WSClientData;

      if (clientData.lobbyId && clientData.playerId) {
        // Remove from connections (but don't close lobby - player may reconnect)
        const clients = lobbyConnections.get(clientData.lobbyId);
        if (clients) {
          clients.delete(clientData.playerId);
        }

        // Notify other players that this player disconnected (they may reconnect)
        const lobbyState = await getLobbyState(clientData.lobbyId);
        if (lobbyState) {
          broadcastToLobby(clientData.lobbyId, {
            type: "player_disconnected",
            playerId: clientData.playerId,
            lobby: lobbyState,
          });
        }
      }
    },
  });
