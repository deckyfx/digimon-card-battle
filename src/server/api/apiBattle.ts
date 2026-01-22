import { t, type Static } from "elysia";
import { lobbyPresence } from "../websocket/lobbyPresence";
import { battleManager } from "@src/server/game/BattleManager";
import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { UserStore } from "@dbstore/UserStore";
import { PlayerStore } from "@dbstore/PlayerStore";

/**
 * Battle API schemas
 */
export const apiBattleSchemas = {
  getCurrentBattle: {
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Optional(
          t.Object({
            matchData: t.Object({
              player1Id: t.String(),
              player1Name: t.String(),
              player2Id: t.String(),
              player2Name: t.String(),
              startedAt: t.Number(),
            }),
            opponentId: t.String(),
            opponentName: t.String(),
          })
        ),
      }),
    },
  },
  createDevBattle: {
    query: t.Object({
      playAs: t.Optional(t.Union([t.Literal("player1"), t.Literal("player2")])),
    }),
    response: {
      200: t.Object({
        success: t.Boolean(),
        message: t.String(),
        data: t.Object({
          matchData: t.Object({
            player1Id: t.String(),
            player1Name: t.String(),
            player2Id: t.String(),
            player2Name: t.String(),
            startedAt: t.Number(),
          }),
          opponentId: t.String(),
          opponentName: t.String(),
          playAs: t.Union([t.Literal("player1"), t.Literal("player2")]),
        }),
      }),
    },
  },
};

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
  const opponentName = isPlayer1 ? match.player2Name : match.player1Name;

  return {
    success: true,
    message: "Battle data retrieved",
    data: {
      matchData: match,
      opponentId,
      opponentName,
    },
  };
}

type CreateDevBattleQuery = Static<typeof apiBattleSchemas.createDevBattle.query>;

/**
 * POST /api/battle/dev
 * Create a dev battle for testing (admin only)
 * Uses first 2 players from database
 */
export async function apiCreateDevBattle({
  jwt,
  cookie,
  query,
}: ElysiaAuthContext & { query: CreateDevBattleQuery }) {
  const user = await checkAuth(jwt, cookie);

  if (!user) {
    throw new UnauthorizedError("Please sign in to continue");
  }

  // Get user with admin status
  const fullUser = await UserStore.findById(user.id);

  if (!fullUser || !fullUser.isAdmin) {
    throw new UnauthorizedError("Admin privileges required");
  }

  const playAs = query.playAs === "player2" ? ("player2" as const) : ("player1" as const);

  console.log("🔍 Creating dev battle for admin:", {
    admin: user.username,
    playAs,
  });

  // Fetch first 2 players from database
  const players = await PlayerStore.getAllPlayers(2);

  if (players.length < 2) {
    throw new Error("Need at least 2 players in database for dev battle");
  }

  const player1 = players[0]!;
  const player2 = players[1]!;

  console.log("🔧 Dev battle players:");
  console.log(`  Player 1: ${player1.displayName} (ID: ${player1.id})`);
  console.log(`  Player 2: ${player2.displayName} (ID: ${player2.id})`);
  console.log(`  Admin will play as: ${playAs}`);

  const matchData = {
    player1Id: player1.id,
    player1Name: player1.displayName,
    player2Id: player2.id,
    player2Name: player2.displayName,
    startedAt: Date.now(),
  };

  // Create match in lobby presence (stores match data)
  lobbyPresence.createMatch(matchData);
  console.log("✅ Dev battle match created in lobby presence");

  // Create BattleGame instance (required for WebSocket connection)
  try {
    battleManager.createBattle(
      player1.id,
      player1.displayName,
      player2.id,
      player2.displayName
    );
    console.log(`🎮 Dev BattleGame created: ${player1.displayName} vs ${player2.displayName}`);
  } catch (error) {
    console.error("Failed to create dev BattleGame:", error);
    // If battle already exists, continue anyway
  }

  // Determine opponent based on which player we're controlling
  const opponentId = playAs === "player1" ? player2.id : player1.id;
  const opponentName = playAs === "player1" ? player2.displayName : player1.displayName;

  return {
    success: true,
    message: "Dev battle created",
    data: {
      matchData,
      opponentId,
      opponentName,
      playAs: playAs as "player1" | "player2",
    },
  };
}
