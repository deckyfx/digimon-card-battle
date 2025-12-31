import { Elysia, t } from "elysia";
import { BattleArena, type BattlePhase } from "../../system/BattleArena";
import type { AttackType } from "../../system/BattlePlayer";
import { masterCards } from "../../system/MasterCards";
import { loadPlayerFromDb, loadDeckFromDb } from "../helpers/loadFromDb";
import { db, battleHistory, players } from "../../db";
import { eq } from "drizzle-orm";

/**
 * Active battle sessions stored in memory
 */
const activeBattles = new Map<string, BattleArena>();

/**
 * Serializes battle state for API response
 */
function serializeBattleState(battleId: string, arena: BattleArena) {
  const serializePlayer = (bp: typeof arena.player1, index: 0 | 1) => {
    const activeCard = bp.activeDigimonCard;
    return {
      index,
      name: bp.player.name,
      playerId: bp.player.id,
      score: bp.score,
      handSize: bp.hand.length,
      hand: bp.hand.map((cardId) => {
        const card = masterCards.cardByNum(cardId);
        return card
          ? {
              id: card.number,
              name: card.name,
              type: card.type,
              level: card.level,
              specialty: card.specialty,
            }
          : { id: cardId, name: "Unknown", type: "unknown", level: "", specialty: "" };
      }),
      deckSize: bp.deckPile.length,
      trashSize: bp.trashPile.length,
      activeDigimon: activeCard
        ? {
            id: activeCard.number,
            name: activeCard.name,
            hp: activeCard.hp,
            currentHp: bp.currentHp,
            circlePower: activeCard.cPow,
            trianglePower: activeCard.tPow,
            crossPower: activeCard.xPow,
          }
        : null,
      dpSlots: bp.dpSlots.map((cardId) => {
        const card = masterCards.cardByNum(cardId);
        return card ? { id: card.number, name: card.name } : { id: cardId, name: "Unknown" };
      }),
      dpTotal: bp.totalDp,
      supportCard: bp.supportCardData
        ? { id: bp.supportCardData.number, name: bp.supportCardData.name }
        : null,
      selectedAttack: bp.selectedAttack,
    };
  };

  return {
    battleId,
    phase: arena.phase,
    round: arena.round,
    currentTurn: arena.currentTurn,
    isFirstTurnOfRound: arena.isFirstTurnOfRound,
    winScore: arena.winScore,
    isGameOver: arena.isGameOver,
    winner: arena.winner ? arena.winner.player.name : null,
    player1: serializePlayer(arena.player1, 0),
    player2: serializePlayer(arena.player2, 1),
  };
}

/**
 * Battle API routes
 */
export const battleRoutes = new Elysia({ prefix: "/api/battle" })
  /**
   * List active battles
   */
  .get("/", () => {
    const battles: Array<{
      id: string;
      player1: string;
      player2: string;
      phase: BattlePhase;
      round: number;
    }> = [];

    for (const [id, arena] of activeBattles) {
      battles.push({
        id,
        player1: arena.player1.player.name,
        player2: arena.player2.player.name,
        phase: arena.phase,
        round: arena.round,
      });
    }

    return { activeBattles: battles, count: battles.length };
  })

  /**
   * Start a new battle
   */
  .post(
    "/start",
    async ({ body, set }) => {
      // Load players
      const player1 = await loadPlayerFromDb(body.player1Id);
      const player2 = await loadPlayerFromDb(body.player2Id);

      if (!player1) {
        set.status = 404;
        return { message: "Player 1 not found" };
      }
      if (!player2) {
        set.status = 404;
        return { message: "Player 2 not found" };
      }

      // Load decks
      const deck1 = await loadDeckFromDb(body.deck1Id);
      const deck2 = await loadDeckFromDb(body.deck2Id);

      if (!deck1) {
        set.status = 404;
        return { message: "Deck 1 not found" };
      }
      if (!deck2) {
        set.status = 404;
        return { message: "Deck 2 not found" };
      }

      // Validate deck sizes
      if (!deck1.isValid) {
        set.status = 400;
        return { message: `Deck 1 is invalid (${deck1.size} cards)` };
      }
      if (!deck2.isValid) {
        set.status = 400;
        return { message: `Deck 2 is invalid (${deck2.size} cards)` };
      }

      // Create battle
      const battleId = crypto.randomUUID();
      const arena = new BattleArena(player1, deck1, player2, deck2, body.winScore ?? 3);
      arena.startBattle();

      activeBattles.set(battleId, arena);

      return serializeBattleState(battleId, arena);
    },
    {
      body: t.Object({
        player1Id: t.String(),
        player2Id: t.String(),
        deck1Id: t.String(),
        deck2Id: t.String(),
        winScore: t.Optional(t.Number({ minimum: 1, maximum: 10 })),
      }),
    }
  )

  /**
   * Get battle state
   */
  .get(
    "/:id",
    ({ params, set }) => {
      const arena = activeBattles.get(params.id);
      if (!arena) {
        set.status = 404;
        return { message: "Battle not found" };
      }
      return serializeBattleState(params.id, arena);
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Draw phase - draw cards or discard and redraw
   */
  .post(
    "/:id/draw",
    ({ params, body, set }) => {
      const arena = activeBattles.get(params.id);
      if (!arena) {
        set.status = 404;
        return { message: "Battle not found" };
      }
      if (arena.phase !== "draw") {
        set.status = 400;
        return { message: "Not in draw phase" };
      }

      let cardsDrawn: number;
      if (body.redraw) {
        cardsDrawn = arena.discardAndRedraw();
      } else {
        cardsDrawn = arena.drawPhase();
      }

      return {
        ...serializeBattleState(params.id, arena),
        action: body.redraw ? "redraw" : "draw",
        cardsDrawn,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        redraw: t.Optional(t.Boolean()),
      }),
    }
  )

  /**
   * Advance to next phase
   */
  .post(
    "/:id/next-phase",
    ({ params, set }) => {
      const arena = activeBattles.get(params.id);
      if (!arena) {
        set.status = 404;
        return { message: "Battle not found" };
      }

      const previousPhase = arena.phase;
      arena.nextPhase();

      return {
        ...serializeBattleState(params.id, arena),
        previousPhase,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Select digimon phase - set active digimon or armor digivolve
   */
  .post(
    "/:id/select-digimon",
    ({ params, body, set }) => {
      const arena = activeBattles.get(params.id);
      if (!arena) {
        set.status = 404;
        return { message: "Battle not found" };
      }
      if (arena.phase !== "select_digimon") {
        set.status = 400;
        return { message: "Not in select_digimon phase" };
      }

      let success: boolean;
      if (body.armorDigivolve && body.armorCardId) {
        success = arena.armorDigivolve(body.armorCardId);
      } else {
        success = arena.setActiveDigimon(body.cardId);
      }

      if (!success) {
        set.status = 400;
        return { message: "Failed to set digimon" };
      }

      return {
        ...serializeBattleState(params.id, arena),
        action: body.armorDigivolve ? "armor_digivolve" : "set_digimon",
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        cardId: t.String(),
        armorDigivolve: t.Optional(t.Boolean()),
        armorCardId: t.Optional(t.String()),
      }),
    }
  )

  /**
   * Digivolve phase - add to DP or digivolve
   */
  .post(
    "/:id/digivolve",
    ({ params, body, set }) => {
      const arena = activeBattles.get(params.id);
      if (!arena) {
        set.status = 404;
        return { message: "Battle not found" };
      }
      if (arena.phase !== "digivolve") {
        set.status = 400;
        return { message: "Not in digivolve phase" };
      }

      let success: boolean;
      if (body.action === "add_dp") {
        success = arena.addToDp(body.cardId);
      } else {
        success = arena.digivolve(body.cardId);
      }

      if (!success) {
        set.status = 400;
        return { message: `Failed to ${body.action}` };
      }

      return {
        ...serializeBattleState(params.id, arena),
        action: body.action,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        action: t.Union([t.Literal("add_dp"), t.Literal("digivolve")]),
        cardId: t.String(),
      }),
    }
  )

  /**
   * Battle phase - select attack type
   */
  .post(
    "/:id/attack",
    ({ params, body, set }) => {
      const arena = activeBattles.get(params.id);
      if (!arena) {
        set.status = 404;
        return { message: "Battle not found" };
      }
      if (arena.phase !== "battle") {
        set.status = 400;
        return { message: "Not in battle phase" };
      }

      const attack = body.attack as AttackType;
      arena.setAttack(body.playerIndex as 0 | 1, attack);

      return {
        ...serializeBattleState(params.id, arena),
        action: "set_attack",
        playerIndex: body.playerIndex,
        attack,
        bothSelected: arena.bothPlayersSelectedAttack(),
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        playerIndex: t.Number({ minimum: 0, maximum: 1 }),
        attack: t.Union([t.Literal("circle"), t.Literal("triangle"), t.Literal("cross")]),
      }),
    }
  )

  /**
   * Support phase - set support card
   */
  .post(
    "/:id/support",
    ({ params, body, set }) => {
      const arena = activeBattles.get(params.id);
      if (!arena) {
        set.status = 404;
        return { message: "Battle not found" };
      }
      if (arena.phase !== "support") {
        set.status = 400;
        return { message: "Not in support phase" };
      }

      let success: boolean;
      if (body.fromDeck) {
        success = arena.setSupportFromDeck(body.playerIndex as 0 | 1);
      } else if (body.cardId) {
        success = arena.setSupportFromHand(body.playerIndex as 0 | 1, body.cardId);
      } else {
        // Skip support
        success = true;
      }

      if (!success) {
        set.status = 400;
        return { message: "Failed to set support" };
      }

      return {
        ...serializeBattleState(params.id, arena),
        action: body.fromDeck ? "support_from_deck" : body.cardId ? "support_from_hand" : "skip_support",
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        playerIndex: t.Number({ minimum: 0, maximum: 1 }),
        cardId: t.Optional(t.String()),
        fromDeck: t.Optional(t.Boolean()),
      }),
    }
  )

  /**
   * Calculate phase - resolve battle damage
   */
  .post(
    "/:id/calculate",
    async ({ params, set }) => {
      const arena = activeBattles.get(params.id);
      if (!arena) {
        set.status = 404;
        return { message: "Battle not found" };
      }
      if (arena.phase !== "calculate") {
        set.status = 400;
        return { message: "Not in calculate phase" };
      }

      const result = arena.calculateBattle();

      // If game is over, save to history and update player stats
      if (arena.isGameOver) {
        const winner = arena.winner;
        const loser = winner === arena.player1 ? arena.player2 : arena.player1;

        // Save battle history
        await db.insert(battleHistory).values({
          id: params.id,
          player1Id: arena.player1.player.id,
          player2Id: arena.player2.player.id,
          winnerId: winner?.player.id ?? null,
          player1Score: arena.player1.score,
          player2Score: arena.player2.score,
          totalRounds: arena.round,
          createdAt: new Date().toISOString(),
        });

        // Update player stats
        if (winner) {
          await db
            .update(players)
            .set({ winCount: winner.player.winCount + 1 })
            .where(eq(players.id, winner.player.id));
          await db
            .update(players)
            .set({ loseCount: loser.player.loseCount + 1 })
            .where(eq(players.id, loser.player.id));
        }

        // Remove from active battles
        activeBattles.delete(params.id);
      }

      return {
        ...serializeBattleState(params.id, arena),
        battleResult: {
          attackerPower: result.attackerPower,
          defenderPower: result.defenderPower,
          attackerSupport: result.attackerSupport,
          defenderSupport: result.defenderSupport,
          attackerDamage: result.attackerDamage,
          defenderDamage: result.defenderDamage,
          attackerKo: result.attackerKo,
          defenderKo: result.defenderKo,
        },
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Forfeit a battle
   */
  .post(
    "/:id/forfeit",
    async ({ params, body, set }) => {
      const arena = activeBattles.get(params.id);
      if (!arena) {
        set.status = 404;
        return { message: "Battle not found" };
      }

      const forfeitingPlayer = body.playerIndex === 0 ? arena.player1 : arena.player2;
      const winner = body.playerIndex === 0 ? arena.player2 : arena.player1;

      // Save battle history
      await db.insert(battleHistory).values({
        id: params.id,
        player1Id: arena.player1.player.id,
        player2Id: arena.player2.player.id,
        winnerId: winner.player.id,
        player1Score: arena.player1.score,
        player2Score: arena.player2.score,
        totalRounds: arena.round,
        createdAt: new Date().toISOString(),
      });

      // Update stats
      await db
        .update(players)
        .set({ winCount: winner.player.winCount + 1 })
        .where(eq(players.id, winner.player.id));
      await db
        .update(players)
        .set({ loseCount: forfeitingPlayer.player.loseCount + 1 })
        .where(eq(players.id, forfeitingPlayer.player.id));

      activeBattles.delete(params.id);

      return {
        message: "Battle forfeited",
        forfeitedBy: forfeitingPlayer.player.name,
        winner: winner.player.name,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        playerIndex: t.Number({ minimum: 0, maximum: 1 }),
      }),
    }
  )

  /**
   * Get battle history
   */
  .get("/history", async () => {
    const history = await db.query.battleHistory.findMany({
      with: {
        player1: true,
        player2: true,
        winner: true,
      },
      orderBy: (bh, { desc }) => desc(bh.createdAt),
      limit: 50,
    });

    return history.map((h) => ({
      id: h.id,
      player1: h.player1.name,
      player2: h.player2.name,
      winner: h.winner?.name ?? "Draw",
      player1Score: h.player1Score,
      player2Score: h.player2Score,
      totalRounds: h.totalRounds,
      createdAt: h.createdAt,
    }));
  });
