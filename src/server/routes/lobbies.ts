import { Elysia, t } from "elysia";
import { db, battleLobbies, players } from "../../db";
import { eq, ne, and, or, lt } from "drizzle-orm";

/**
 * Cleanup stale lobbies (waiting for more than 30 min or in_battle for more than 15 min)
 */
async function cleanupStaleLobbies(): Promise<void> {
  const now = new Date();
  const thirtyMinAgo = new Date(now.getTime() - 30 * 60 * 1000).toISOString();
  const fifteenMinAgo = new Date(now.getTime() - 15 * 60 * 1000).toISOString();

  // Mark old waiting lobbies as finished
  await db
    .update(battleLobbies)
    .set({ status: "finished", updatedAt: now.toISOString() })
    .where(
      and(
        eq(battleLobbies.status, "waiting"),
        lt(battleLobbies.updatedAt, thirtyMinAgo)
      )
    );

  // Mark old in_battle lobbies as finished (stale battles)
  await db
    .update(battleLobbies)
    .set({ status: "finished", updatedAt: now.toISOString() })
    .where(
      and(
        eq(battleLobbies.status, "in_battle"),
        lt(battleLobbies.updatedAt, fifteenMinAgo)
      )
    );
}

/**
 * Lobby state with player details for API responses
 */
interface LobbyWithPlayers {
  id: string;
  name: string;
  status: string;
  hostReady: boolean;
  guestReady: boolean;
  battleId: string | null;
  createdAt: string;
  updatedAt: string;
  host: {
    id: string;
    name: string;
    activeDeckId: string | null;
  };
  guest: {
    id: string;
    name: string;
    activeDeckId: string | null;
  } | null;
}

/**
 * Get lobby with player details
 */
async function getLobbyWithPlayers(lobbyId: string): Promise<LobbyWithPlayers | null> {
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
    createdAt: lobby.createdAt,
    updatedAt: lobby.updatedAt,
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
 * Lobby API routes
 */
export const lobbiesRoutes = new Elysia({ prefix: "/api/lobbies" })
  /**
   * Cleanup stale lobbies endpoint
   */
  .post("/cleanup", async () => {
    const cleaned = await cleanupStaleLobbies();
    return { message: `Cleaned up ${cleaned} stale lobbies` };
  })

  /**
   * Force leave all lobbies (for stuck players)
   * Must be before /:id routes to avoid matching
   */
  .post(
    "/force-leave",
    async ({ body }) => {
      const now = new Date().toISOString();

      // Find any lobby where this player is host or guest (any status except finished)
      const lobbies = await db.query.battleLobbies.findMany({
        where: and(
          or(
            eq(battleLobbies.hostPlayerId, body.playerId),
            eq(battleLobbies.guestPlayerId, body.playerId)
          ),
          or(
            eq(battleLobbies.status, "waiting"),
            eq(battleLobbies.status, "in_battle")
          )
        ),
      });

      let cleaned = 0;
      for (const lobby of lobbies) {
        // If player is host, close the lobby
        if (lobby.hostPlayerId === body.playerId) {
          await db
            .update(battleLobbies)
            .set({ status: "finished", updatedAt: now })
            .where(eq(battleLobbies.id, lobby.id));
          cleaned++;
        } else if (lobby.guestPlayerId === body.playerId) {
          // If player is guest, just remove them
          await db
            .update(battleLobbies)
            .set({ guestPlayerId: null, guestReady: false, updatedAt: now })
            .where(eq(battleLobbies.id, lobby.id));
          cleaned++;
        }
      }

      return { message: `Left ${cleaned} lobby(ies)`, cleaned };
    },
    {
      body: t.Object({
        playerId: t.String(),
      }),
    }
  )

  /**
   * List all lobbies (waiting or in_battle)
   * Also performs automatic cleanup of stale lobbies
   */
  .get("/", async () => {
    // Cleanup stale lobbies before listing
    await cleanupStaleLobbies();

    const lobbies = await db.query.battleLobbies.findMany({
      where: or(
        eq(battleLobbies.status, "waiting"),
        eq(battleLobbies.status, "in_battle")
      ),
      with: {
        host: true,
        guest: true,
      },
      orderBy: (lobbies, { desc }) => [desc(lobbies.createdAt)],
    });

    return {
      lobbies: lobbies.map((lobby) => ({
        id: lobby.id,
        name: lobby.name,
        status: lobby.status,
        hostReady: lobby.hostReady,
        guestReady: lobby.guestReady,
        createdAt: lobby.createdAt,
        host: {
          id: lobby.host.id,
          name: lobby.host.name,
        },
        guest: lobby.guest
          ? {
              id: lobby.guest.id,
              name: lobby.guest.name,
            }
          : null,
      })),
    };
  })

  /**
   * Get lobby by ID
   */
  .get(
    "/:id",
    async ({ params, set }) => {
      const lobby = await getLobbyWithPlayers(params.id);

      if (!lobby) {
        set.status = 404;
        return { message: "Lobby not found" };
      }

      return lobby;
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Create new lobby (host a game)
   */
  .post(
    "/",
    async ({ body, set }) => {
      // Check player exists and has active deck
      const player = await db.query.players.findFirst({
        where: eq(players.id, body.hostPlayerId),
      });

      if (!player) {
        set.status = 404;
        return { message: "Player not found" };
      }

      if (!player.activeDeckId) {
        set.status = 400;
        return { message: "You need an active deck to host a game" };
      }

      // Check player isn't already in a lobby
      const existingLobby = await db.query.battleLobbies.findFirst({
        where: and(
          or(
            eq(battleLobbies.hostPlayerId, body.hostPlayerId),
            eq(battleLobbies.guestPlayerId, body.hostPlayerId)
          ),
          or(
            eq(battleLobbies.status, "waiting"),
            eq(battleLobbies.status, "in_battle")
          )
        ),
      });

      if (existingLobby) {
        set.status = 400;
        return { message: "You are already in a lobby" };
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();

      await db.insert(battleLobbies).values({
        id,
        name: body.name,
        hostPlayerId: body.hostPlayerId,
        guestPlayerId: null,
        hostReady: false,
        guestReady: false,
        status: "waiting",
        battleId: null,
        createdAt: now,
        updatedAt: now,
      });

      const lobby = await getLobbyWithPlayers(id);
      return lobby;
    },
    {
      body: t.Object({
        hostPlayerId: t.String(),
        name: t.String({ minLength: 1 }),
      }),
    }
  )

  /**
   * Join a lobby
   */
  .post(
    "/:id/join",
    async ({ params, body, set }) => {
      const lobby = await db.query.battleLobbies.findFirst({
        where: eq(battleLobbies.id, params.id),
      });

      if (!lobby) {
        set.status = 404;
        return { message: "Lobby not found" };
      }

      if (lobby.status !== "waiting") {
        set.status = 400;
        return { message: "Lobby is not available" };
      }

      if (lobby.guestPlayerId) {
        set.status = 400;
        return { message: "Lobby is full" };
      }

      if (lobby.hostPlayerId === body.playerId) {
        set.status = 400;
        return { message: "Cannot join your own lobby" };
      }

      // Check player exists and has active deck
      const player = await db.query.players.findFirst({
        where: eq(players.id, body.playerId),
      });

      if (!player) {
        set.status = 404;
        return { message: "Player not found" };
      }

      if (!player.activeDeckId) {
        set.status = 400;
        return { message: "You need an active deck to join a game" };
      }

      // Check player isn't already in another lobby
      const existingLobby = await db.query.battleLobbies.findFirst({
        where: and(
          ne(battleLobbies.id, params.id),
          or(
            eq(battleLobbies.hostPlayerId, body.playerId),
            eq(battleLobbies.guestPlayerId, body.playerId)
          ),
          or(
            eq(battleLobbies.status, "waiting"),
            eq(battleLobbies.status, "in_battle")
          )
        ),
      });

      if (existingLobby) {
        set.status = 400;
        return { message: "You are already in another lobby" };
      }

      const now = new Date().toISOString();
      await db
        .update(battleLobbies)
        .set({
          guestPlayerId: body.playerId,
          updatedAt: now,
        })
        .where(eq(battleLobbies.id, params.id));

      const updatedLobby = await getLobbyWithPlayers(params.id);
      return updatedLobby;
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        playerId: t.String(),
      }),
    }
  )

  /**
   * Leave a lobby
   */
  .post(
    "/:id/leave",
    async ({ params, body, set }) => {
      const lobby = await db.query.battleLobbies.findFirst({
        where: eq(battleLobbies.id, params.id),
      });

      if (!lobby) {
        set.status = 404;
        return { message: "Lobby not found" };
      }

      const now = new Date().toISOString();

      // If host leaves, close the lobby
      if (lobby.hostPlayerId === body.playerId) {
        await db
          .update(battleLobbies)
          .set({
            status: "finished",
            updatedAt: now,
          })
          .where(eq(battleLobbies.id, params.id));

        return { message: "Lobby closed" };
      }

      // If guest leaves, remove them from lobby
      if (lobby.guestPlayerId === body.playerId) {
        await db
          .update(battleLobbies)
          .set({
            guestPlayerId: null,
            guestReady: false,
            updatedAt: now,
          })
          .where(eq(battleLobbies.id, params.id));

        const updatedLobby = await getLobbyWithPlayers(params.id);
        return updatedLobby;
      }

      set.status = 400;
      return { message: "You are not in this lobby" };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        playerId: t.String(),
      }),
    }
  )

  /**
   * Set ready status
   */
  .post(
    "/:id/ready",
    async ({ params, body, set }) => {
      const lobby = await db.query.battleLobbies.findFirst({
        where: eq(battleLobbies.id, params.id),
      });

      if (!lobby) {
        set.status = 404;
        return { message: "Lobby not found" };
      }

      if (lobby.status !== "waiting") {
        set.status = 400;
        return { message: "Cannot change ready status now" };
      }

      const now = new Date().toISOString();
      const isHost = lobby.hostPlayerId === body.playerId;
      const isGuest = lobby.guestPlayerId === body.playerId;

      if (!isHost && !isGuest) {
        set.status = 400;
        return { message: "You are not in this lobby" };
      }

      // Update ready status
      if (isHost) {
        await db
          .update(battleLobbies)
          .set({
            hostReady: body.ready,
            updatedAt: now,
          })
          .where(eq(battleLobbies.id, params.id));
      } else {
        await db
          .update(battleLobbies)
          .set({
            guestReady: body.ready,
            updatedAt: now,
          })
          .where(eq(battleLobbies.id, params.id));
      }

      const updatedLobby = await getLobbyWithPlayers(params.id);
      return updatedLobby;
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        playerId: t.String(),
        ready: t.Boolean(),
      }),
    }
  )

  /**
   * Delete a lobby (host only)
   */
  .delete(
    "/:id",
    async ({ params, body, set }) => {
      const lobby = await db.query.battleLobbies.findFirst({
        where: eq(battleLobbies.id, params.id),
      });

      if (!lobby) {
        set.status = 404;
        return { message: "Lobby not found" };
      }

      if (lobby.hostPlayerId !== body.playerId) {
        set.status = 403;
        return { message: "Only the host can delete the lobby" };
      }

      await db.delete(battleLobbies).where(eq(battleLobbies.id, params.id));

      return { message: "Lobby deleted" };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        playerId: t.String(),
      }),
    }
  );
