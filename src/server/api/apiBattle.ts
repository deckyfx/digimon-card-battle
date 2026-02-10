import { t, type Static } from "elysia";
import { lobbyPresence } from "../websocket/lobbyPresence";
import { checkAuth } from "@utils/auth-guard";
import { UnauthorizedError } from "@utils/errors";
import type { ElysiaAuthContext } from "@serverTypes/index";
import { UserStore } from "@dbstore/UserStore";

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
