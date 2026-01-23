import { t, type Static } from "elysia";
import { lobbyPresence } from "../websocket/lobbyPresence";
import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { UserStore } from "@dbstore/UserStore";
import { PlayerStore } from "@dbstore/PlayerStore";
import { BattleRoomStore } from "@dbstore/BattleRoomStore";
import { PlayerPartnerStore } from "@dbstore/PlayerPartnerStore";
import { DeckStore } from "@dbstore/DeckStore";
import { battleManager } from "@src/server/game/BattleManager";
import { db } from "@src/db";
import { battleRooms } from "@src/db/schema";
import { dbModel } from "@src/db/model";

/**
 * TypeBox schema for MasterCardWithImage
 * (MasterCard + imgSrc computed field)
 */
const MasterCardWithImageSchema = t.Object({
  ...dbModel.select.masterCards,
  imgSrc: t.String(),
});

/**
 * TypeBox schema for CalculatedStats
 */
const CalculatedStatsSchema = t.Object({
  hp: t.Number(),
  dpr: t.Number(),
  dpb: t.Number(),
  cPow: t.Number(),
  tPow: t.Number(),
  xPow: t.Number(),
  xEffect: t.String(),
  xEffectSpeed: t.Number(),
  support: t.String(),
  supportSpeed: t.Number(),
});

/**
 * TypeBox schema for PlayerPartnerWithDetails
 * (PlayerPartner + baseCard + armorCard + unlocked armors + calculated stats)
 */
const PlayerPartnerWithDetailsSchema = t.Object({
  ...dbModel.select.playerPartners,
  baseCard: t.Union([MasterCardWithImageSchema, t.Null()]),
  armorCard: t.Union([MasterCardWithImageSchema, t.Null()]),
  unlockedArmors: t.Array(t.String()),
  unlockedArmorCards: t.Array(MasterCardWithImageSchema),
  calculatedStats: CalculatedStatsSchema,
});

/**
 * Battle API schemas
 */
export const apiBattleSchemas = {
  createRoom: {
    body: t.Object({
      opponentId: t.String(),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Object({
          roomId: t.String(),
          player1Id: t.String(),
          player2Id: t.String(),
        }),
      }),
    },
  },
  getRoom: {
    params: t.Object({
      roomId: t.String(),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Object({
          roomId: t.String(),
          player1Id: t.String(),
          player2Id: t.String(),
          status: t.String(),
          createdAt: t.Number(),
          startedAt: t.Optional(t.Number()),
        }),
      }),
    },
  },
  getCurrentBattle: {
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Optional(
          t.Object({
            matchData: t.Object({
              player1Id: t.String(),
              player2Id: t.String(),
              startedAt: t.Number(),
            }),
            opponentId: t.String(),
          }),
        ),
      }),
    },
  },
  getGameData: {
    params: t.Object({
      roomId: t.String(),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Object({
          roomId: t.String(),
          me: t.Object({
            id: t.String(),
            name: t.String(),
            deckName: t.String(),
            partners: t.Array(PlayerPartnerWithDetailsSchema),
            isTurn: t.Boolean(),
            socketId: t.Union([t.String(), t.Null()]),
          }),
          opponent: t.Object({
            id: t.String(),
            name: t.String(),
            deckName: t.String(),
            partners: t.Array(PlayerPartnerWithDetailsSchema),
            isTurn: t.Boolean(),
            socketId: t.Union([t.String(), t.Null()]),
          }),
        }),
      }),
    },
  },
  purgeRooms: {
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
      }),
    },
  },
};

type CreateRoomBody = Static<typeof apiBattleSchemas.createRoom.body>;
type GetRoomParams = Static<typeof apiBattleSchemas.getRoom.params>;
type GetGameDataParams = Static<typeof apiBattleSchemas.getGameData.params>;

/**
 * GET /api/battle/rooms/:roomId
 * Get battle room data by room ID
 */
export async function apiGetRoom({
  jwt,
  cookie,
  params,
}: ElysiaAuthContext & { params: GetRoomParams }) {
  const user = await checkAuth(jwt, cookie);

  if (!user) {
    throw new UnauthorizedError("Please sign in to continue");
  }

  const { roomId } = params;

  // Get room from database
  const room = await BattleRoomStore.getRoomById(roomId);

  if (!room) {
    throw new Error(`Battle room not found: ${roomId}`);
  }

  return {
    success: true,
    message: "Battle room retrieved",
    data: {
      roomId: room.id,
      player1Id: room.player1Id,
      player2Id: room.player2Id,
      status: room.status,
      createdAt: room.createdAt.getTime(),
      startedAt: room.startedAt?.getTime(),
    },
  };
}

/**
 * POST /api/battle/rooms
 * Create a new battle room between two players
 * This is step 5 in the new flow: Player 1 creates the room via HTTP
 */
export async function apiCreateRoom({
  jwt,
  cookie,
  body,
}: ElysiaAuthContext & { body: CreateRoomBody }) {
  const user = await checkAuth(jwt, cookie);

  if (!user) {
    throw new UnauthorizedError("Please sign in to continue");
  }

  // Get player ID from user ID
  const userWithPlayer = await UserStore.getUserWithPlayer(user.id);

  if (!userWithPlayer?.player) {
    throw new UnauthorizedError("Player data not found");
  }

  const player1Id = userWithPlayer.player.id;
  const player2Id = body.opponentId;

  console.log(`🎮 Creating battle room: ${player1Id} vs ${player2Id}`);

  // Get player 2 details (BattleRoomStore will validate both players exist)
  const player2 = await PlayerStore.findById(player2Id);
  if (!player2) {
    throw new Error(`Opponent player not found: ${player2Id}`);
  }

  // Create battle room in database
  const room = await BattleRoomStore.createRoom(player1Id, player2Id);

  console.log(`✅ Battle room created: ${room.id}`);
  console.log(`   Player 1: ${room.player1.displayName} (${room.player1Id})`);
  console.log(`   Player 2: ${room.player2.displayName} (${room.player2Id})`);

  // Challenger will notify via WebSocket after receiving roomId
  console.log(`   Waiting for P1 to notify P2 via WebSocket...`);

  return {
    success: true,
    message: "Battle room created",
    data: {
      roomId: room.id,
      player1Id: room.player1Id,
      player2Id: room.player2Id,
    },
  };
}

/**
 * GET /api/battle/current
 * Get current active battle for the authenticated player
 */
export async function apiGetCurrentBattle({ jwt, cookie }: ElysiaAuthContext) {
  const user = await checkAuth(jwt, cookie);

  if (!user) {
    throw new UnauthorizedError("Please sign in to continue");
  }

  // Get player ID from user ID (user.id is from users table, we need player.id)
  const userWithPlayer = await UserStore.getUserWithPlayer(user.id);

  if (!userWithPlayer?.player) {
    throw new UnauthorizedError("Player data not found");
  }

  const playerId = userWithPlayer.player.id;
  const match = lobbyPresence.getMatch(playerId);

  if (!match) {
    return {
      success: false,
      message: "No active battle found",
    };
  }

  // Determine opponent based on which player is requesting
  const isPlayer1 = match.player1Id === playerId;
  const opponentId = isPlayer1 ? match.player2Id : match.player1Id;

  return {
    success: true,
    message: "Battle data retrieved",
    data: {
      matchData: {
        player1Id: match.player1Id,
        player2Id: match.player2Id,
        startedAt: match.startedAt,
      },
      opponentId,
    },
  };
}

/**
 * GET /api/battle/game-data/:roomId
 * Get game data for battle with relative perspective
 * Requester is always "me", opponent is always "opponent"
 */
export async function apiGetGameData({
  jwt,
  cookie,
  params,
}: ElysiaAuthContext & { params: GetGameDataParams }) {
  const user = await checkAuth(jwt, cookie);

  if (!user) {
    throw new UnauthorizedError("Please sign in to continue");
  }

  // Get player ID from user ID
  const userWithPlayer = await UserStore.getUserWithPlayer(user.id);

  if (!userWithPlayer?.player) {
    throw new UnauthorizedError("Player data not found");
  }

  const requesterId = userWithPlayer.player.id;
  const { roomId } = params;

  // Get room from database
  const room = await BattleRoomStore.getRoomById(roomId);

  if (!room) {
    throw new Error(`Battle room not found: ${roomId}`);
  }

  // Verify requester is in the room
  if (room.player1Id !== requesterId && room.player2Id !== requesterId) {
    throw new UnauthorizedError("You are not a participant in this battle");
  }

  // Determine perspective: requester is "me", other player is "opponent"
  const isPlayer1 = room.player1Id === requesterId;
  const myPlayerId = requesterId;
  const opponentPlayerId = isPlayer1 ? room.player2Id : room.player1Id;
  const myPlayerData = isPlayer1 ? room.player1 : room.player2;
  const opponentPlayerData = isPlayer1 ? room.player2 : room.player1;

  // Get battle instance for turn tracking
  const battle = battleManager.getBattle(roomId);
  const battleState = battle?.getState();

  // Get socket IDs from battleManager
  const mySocketId = battleManager.getSocketIdByPlayerId(myPlayerId);
  const opponentSocketId = battleManager.getSocketIdByPlayerId(opponentPlayerId);

  // Determine turn state (default false if battle not started)
  let myTurn = false;
  let opponentTurn = false;

  if (battleState && battleState.stage === "in_battle") {
    // Turn logic will be implemented in battle state
    // For now, default to false
    myTurn = false;
    opponentTurn = false;
  }

  // Get my partners
  const myPartners = await PlayerPartnerStore.getPlayerPartners(myPlayerId);

  // Get opponent partners
  const opponentPartners = await PlayerPartnerStore.getPlayerPartners(opponentPlayerId);

  // Get my active deck name
  const myPlayer = await PlayerStore.findById(myPlayerId);
  let myDeckName = "Unknown Deck";
  if (myPlayer?.activeDeckId) {
    const myDecks = await DeckStore.getPlayerDecks(myPlayerId);
    const myActiveDeck = myDecks.find(d => d.id === myPlayer.activeDeckId);
    if (myActiveDeck) {
      myDeckName = myActiveDeck.name;
    }
  }

  // Get opponent's active deck name
  const opponentPlayer = await PlayerStore.findById(opponentPlayerId);
  let opponentDeckName = "Unknown Deck";
  if (opponentPlayer?.activeDeckId) {
    const opponentDecks = await DeckStore.getPlayerDecks(opponentPlayerId);
    const opponentActiveDeck = opponentDecks.find(d => d.id === opponentPlayer.activeDeckId);
    if (opponentActiveDeck) {
      opponentDeckName = opponentActiveDeck.name;
    }
  }

  return {
    success: true,
    message: "Game data retrieved",
    data: {
      roomId,
      me: {
        id: myPlayerId,
        name: myPlayerData.displayName,
        deckName: myDeckName,
        partners: myPartners, // Full partner data with joined active armor
        isTurn: myTurn,
        socketId: mySocketId,
      },
      opponent: {
        id: opponentPlayerId,
        name: opponentPlayerData.displayName,
        deckName: opponentDeckName,
        partners: opponentPartners, // Full partner data with joined active armor
        isTurn: opponentTurn,
        socketId: opponentSocketId,
      },
    },
  };
}

/**
 * POST /api/battle/purge-rooms
 * Purge all battle rooms (admin only)
 * Clears both database and in-memory state
 */
export async function apiPurgeRooms({ jwt, cookie }: ElysiaAuthContext) {
  const user = await checkAuth(jwt, cookie);

  if (!user) {
    throw new UnauthorizedError("Please sign in to continue");
  }

  // Check admin privileges
  const fullUser = await UserStore.findById(user.id);

  if (!fullUser || !fullUser.isAdmin) {
    throw new UnauthorizedError("Admin privileges required");
  }

  console.log(`🗑️  Admin ${user.username} purging all battle rooms...`);

  // Clear database
  await db.delete(battleRooms);
  console.log("   ✅ Database: battle_rooms table purged");

  // Clear in-memory state
  battleManager.clearAllState();
  console.log("   ✅ In-memory: BattleManager state cleared");

  return {
    success: true,
    message: "All battle rooms purged successfully",
  };
}
