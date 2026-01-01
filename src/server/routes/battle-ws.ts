import { Elysia } from "elysia";
import {
  db,
  players,
  playerDecks,
  deckCards,
  masterCards,
  playerPartners,
} from "../../db";
import { eq } from "drizzle-orm";
import { BattleServer, type PlayerData } from "../../system/BattleServer";

/**
 * Track active BattleServer instances
 * Map<battleId, BattleServer>
 */
const activeBattles = new Map<string, BattleServer>();

/**
 * Track connected clients per battle
 * Map<battleId, Map<playerId, WebSocket>>
 */
const battleConnections = new Map<string, Map<string, any>>();

/**
 * Broadcast message to all clients in a battle
 */
function broadcastToBattle(battleId: string, message: object) {
  const clients = battleConnections.get(battleId);
  if (!clients) return;

  const messageStr = JSON.stringify(message);
  for (const [_, ws] of clients) {
    try {
      ws.send(messageStr);
    } catch (err) {
      console.error(`[NewBattleWS] Failed to send message:`, err);
    }
  }
}

/**
 * Disband battle and kick all connected clients
 */
function disbandBattle(battleId: string, reason: string = "Battle disbanded") {
  console.log(`[NewBattleWS] Disbanding battle ${battleId}: ${reason}`);

  // Notify all clients
  broadcastToBattle(battleId, {
    type: "disbanded",
    reason,
  });

  // Close all connections
  const clients = battleConnections.get(battleId);
  if (clients) {
    for (const [playerId, ws] of clients) {
      try {
        console.log(`[NewBattleWS] Kicking player ${playerId}`);
        ws.close();
      } catch (err) {
        console.error(`[NewBattleWS] Failed to close connection:`, err);
      }
    }
  }

  // Clean up
  activeBattles.delete(battleId);
  battleConnections.delete(battleId);
  console.log(`[NewBattleWS] Battle ${battleId} cleaned up`);
}

/**
 * Send message to specific player
 */
function sendToPlayer(battleId: string, playerId: string, message: object) {
  const clients = battleConnections.get(battleId);
  if (!clients) return;

  const ws = clients.get(playerId);
  if (ws) {
    try {
      ws.send(JSON.stringify(message));
    } catch (err) {
      console.error(`[NewBattleWS] Failed to send to player ${playerId}:`, err);
    }
  }
}

/**
 * Load full player data for battle
 */
async function loadPlayerData(playerId: string): Promise<PlayerData | null> {
  const player = await db.query.players.findFirst({
    where: eq(players.id, playerId),
  });

  if (!player || !player.activeDeckId) return null;

  // Load deck
  const deck = await db.query.playerDecks.findFirst({
    where: eq(playerDecks.id, player.activeDeckId),
  });

  if (!deck) return null;

  // Load deck cards
  const cards = await db
    .select()
    .from(deckCards)
    .where(eq(deckCards.deckId, deck.id))
    .orderBy(deckCards.position);

  // Load partners
  const partners = await db
    .select()
    .from(playerPartners)
    .where(eq(playerPartners.playerId, playerId));

  // Get card details
  const allCards = await db.select().from(masterCards);
  const cardMap = new Map(allCards.map((c) => [c.number, c]));

  // Build deck cards array - use actual card data from master cards
  const deck_cards = cards
    .map((dc) => cardMap.get(dc.cardId))
    .filter((card): card is NonNullable<typeof card> => card !== undefined);

  // Build armors array from partners' active armor IDs
  const armorIds = partners
    .map((p) => p.activeArmorId)
    .filter((id): id is string => id !== null);

  const armors = armorIds
    .map((armorId) => cardMap.get(armorId))
    .filter((card): card is NonNullable<typeof card> => card !== undefined);

  // Build player data
  return {
    id: player.id,
    name: player.name,
    deck_name: deck.name,
    deck_cards,
    partners,
    armors,
  };
}

/**
 * Battle System WebSocket Endpoint
 * Gateway layer - forwards commands to BattleServer
 */
export const battleWsRoutes = new Elysia().ws("/ws/battle", {
  open(ws) {
    console.log("[NewBattleWS] Client connected");
    (ws.data as any).clientData = {
      battleId: null,
      playerId: null,
    };
  },

  async message(ws, message: any) {
    const clientData = (ws.data as any).clientData;
    const msg = typeof message === "string" ? JSON.parse(message) : message;

    console.log("[NewBattleWS] Received message:", msg);

    switch (msg.type) {
      case "join": {
        const { battleId, playerId } = msg;
        clientData.battleId = battleId;
        clientData.playerId = playerId;

        // Load player data from database
        const player = await db.query.players.findFirst({
          where: eq(players.id, playerId),
        });

        if (!player) {
          ws.send(
            JSON.stringify({ type: "error", message: "Player not found" })
          );
          return;
        }

        // Add to battle connections
        if (!battleConnections.has(battleId)) {
          battleConnections.set(battleId, new Map());
        }
        battleConnections.get(battleId)!.set(playerId, ws);

        console.log(`[NewBattleWS] ${player.name} joined battle ${battleId}`);

        // Determine player key based on connection order
        const clients = battleConnections.get(battleId)!;
        const playerIds = Array.from(clients.keys());
        const playerKey = playerIds.indexOf(playerId) === 0 ? "p1" : "p2";

        ws.send(
          JSON.stringify({
            type: "connected",
            battleId,
            playerId,
            playerName: player.name,
            playerKey, // Send which player they are (p1 or p2)
          })
        );

        // Check if both players are now connected
        if (clients.size === 2 && !activeBattles.has(battleId)) {
          console.log(
            `[NewBattleWS] Both players connected to battle ${battleId}, initializing BattleServer...`
          );

          // Get both player IDs
          const playerIds = Array.from(clients.keys());
          const p1Id = playerIds[0]!;
          const p2Id = playerIds[1]!;

          // Load full player data
          const p1Data = await loadPlayerData(p1Id);
          const p2Data = await loadPlayerData(p2Id);

          if (!p1Data || !p2Data) {
            console.error("[NewBattleWS] Failed to load player data");
            broadcastToBattle(battleId, {
              type: "error",
              message: "Failed to load player data",
            });
            return;
          }

          // Create BattleServer instance
          const battle = new BattleServer(battleId, p1Data, p2Data);

          // Setup event listeners
          battle.on("battleBegin", (data) => {
            console.log("[NewBattleWS] Battle begin event:", data);
            broadcastToBattle(battleId, { type: "battleBegin", data });
          });

          battle.on("serverCommand", (data) => {
            console.log("[NewBattleWS] Server command:", data);
            sendToPlayer(battleId, data.playerId, {
              type: "serverCommand",
              command: data.command,
            });
          });

          // Listen for disband signal from BattleServer
          battle.on("disband", (data) => {
            console.log("[NewBattleWS] Disband event from BattleServer:", data);
            disbandBattle(
              battleId,
              data.reason || "BattleServer requested disband"
            );
          });

          // Store battle instance
          activeBattles.set(battleId, battle);

          // Start the battle
          battle.begin();
        }
        break;
      }

      case "leave": {
        if (clientData.battleId) {
          console.log(
            `[NewBattleWS] Player ${clientData.playerId} leaving battle ${clientData.battleId}`
          );
          disbandBattle(
            clientData.battleId,
            `Player ${clientData.playerId} left the battle`
          );
        }
        break;
      }

      case "ping": {
        ws.send(JSON.stringify({ type: "pong" }));
        break;
      }

      default: {
        // Route all other messages to BattleServer's input() method
        const battle = activeBattles.get(clientData.battleId);
        if (battle) {
          battle.input(clientData.playerId, msg);
        } else {
          ws.send(
            JSON.stringify({
              type: "error",
              message:
                "Battle not started yet. Wait for both players to connect.",
            })
          );
        }
        break;
      }
    }
  },

  close(ws) {
    const clientData = (ws.data as any).clientData;
    console.log("[NewBattleWS] Client disconnected:", clientData);

    if (clientData.battleId && clientData.playerId) {
      // Check if battle exists
      const battle = activeBattles.get(clientData.battleId);
      if (battle) {
        // Player disconnected during active battle - disband it
        console.log(
          `[NewBattleWS] Player ${clientData.playerId} disconnected from active battle`
        );
        disbandBattle(
          clientData.battleId,
          `Player ${clientData.playerId} disconnected`
        );
      } else {
        // Battle not started yet, just clean up connection
        const clients = battleConnections.get(clientData.battleId);
        if (clients) {
          clients.delete(clientData.playerId);
          if (clients.size === 0) {
            battleConnections.delete(clientData.battleId);
          }
        }
      }
    }
  },
});
