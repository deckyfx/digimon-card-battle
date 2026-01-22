import { t, type Static } from "elysia";
import { lobbyPresence } from "../websocket/lobbyPresence";
import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { UserStore } from "@dbstore/UserStore";
import { PlayerStore } from "@dbstore/PlayerStore";
import { BattleRoomStore } from "@dbstore/BattleRoomStore";
import { battleManager } from "@src/server/game/BattleManager";
import { db } from "@src/db";
import { battleRooms } from "@src/db/schema";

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
