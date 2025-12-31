import { Elysia, t } from "elysia";
import { db, players, playerCards, playerPartners, playerDecks, masterCards as masterCardsTable } from "../../db";
import { eq } from "drizzle-orm";
import { PARTNER_CARD_IDS, PARTNER_ARMORS } from "../../system/PartnerConfig";

/**
 * Player API routes
 */
export const playersRoutes = new Elysia({ prefix: "/api/players" })
  /**
   * List all players
   */
  .get("/", async () => {
    const result = await db.select().from(players);
    return {
      players: result.map((p) => ({
        ...p,
        winRate: p.winCount + p.loseCount > 0
          ? Math.round((p.winCount / (p.winCount + p.loseCount)) * 100)
          : 0,
      })),
    };
  })

  /**
   * Get player by ID with cards and decks
   */
  .get(
    "/:id",
    async ({ params, set }) => {
      const player = await db.query.players.findFirst({
        where: eq(players.id, params.id),
        with: {
          cards: true,
          decks: {
            with: {
              cards: true,
            },
          },
        },
      });

      if (!player) {
        set.status = 404;
        return { message: "Player not found" };
      }

      // Sync armor cards for partner cards (retroactive fix for existing players)
      const ownedCardIds = new Set(player.cards.map((c) => c.cardId));
      const now = new Date().toISOString();
      let cardsAdded = false;

      for (const card of player.cards) {
        if (PARTNER_CARD_IDS.includes(card.cardId)) {
          const armorIds = PARTNER_ARMORS[card.cardId] || [];
          for (const armorId of armorIds) {
            if (!ownedCardIds.has(armorId)) {
              await db.insert(playerCards).values({
                playerId: params.id,
                cardId: armorId,
                numOwned: 0,
                acquiredDate: now,
                winCount: 0,
                loseCount: 0,
                highestHp: 0,
                highestC: 0,
                highestT: 0,
                highestX: 0,
              });
              ownedCardIds.add(armorId);
              cardsAdded = true;
            }
          }
        }
      }

      // Re-fetch if cards were added
      if (cardsAdded) {
        const updatedPlayer = await db.query.players.findFirst({
          where: eq(players.id, params.id),
          with: {
            cards: true,
            decks: {
              with: {
                cards: true,
              },
            },
          },
        });
        return {
          ...updatedPlayer!,
          winRate: updatedPlayer!.winCount + updatedPlayer!.loseCount > 0
            ? Math.round((updatedPlayer!.winCount / (updatedPlayer!.winCount + updatedPlayer!.loseCount)) * 100)
            : 0,
        };
      }

      return {
        ...player,
        winRate: player.winCount + player.loseCount > 0
          ? Math.round((player.winCount / (player.winCount + player.loseCount)) * 100)
          : 0,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Create new player
   */
  .post(
    "/",
    async ({ body }) => {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();

      await db.insert(players).values({
        id,
        name: body.name,
        createdAt: now,
        updatedAt: now,
        winCount: 0,
        loseCount: 0,
      });

      // Add partner cards to player's collection AND register as partners
      if (body.partnerCardIds && body.partnerCardIds.length > 0) {
        let slotIndex = 0;
        for (const cardId of body.partnerCardIds) {
          // Add to card bag
          await db.insert(playerCards).values({
            playerId: id,
            cardId,
            numOwned: 1,
            acquiredDate: now,
            winCount: 0,
            loseCount: 0,
            highestHp: 0,
            highestC: 0,
            highestT: 0,
            highestX: 0,
          });

          // Register as partner if it's a valid partner card
          if (PARTNER_CARD_IDS.includes(cardId) && slotIndex < 3) {
            // Get base stats from master card
            const [baseCard] = await db
              .select()
              .from(masterCardsTable)
              .where(eq(masterCardsTable.number, cardId));

            if (baseCard) {
              await db.insert(playerPartners).values({
                id: crypto.randomUUID(),
                playerId: id,
                cardId,
                slotIndex,
                obtainedAt: now,
                updatedAt: now,
                level: 1,
                exp: 0,
                hp: baseCard.hp,
                dpr: baseCard.dpr,
                dpb: baseCard.dpb,
                cPow: baseCard.cPow,
                tPow: baseCard.tPow,
                xPow: baseCard.xPow,
                xEffect: baseCard.xEffect,
                xEffectSpeed: baseCard.xEffectSpeed,
                support: baseCard.support,
                supportSpeed: baseCard.supportSpeed,
                activeArmorId: null,
              });
              slotIndex++;

              // Unlock armor cards with numOwned: 0
              const armorIds = PARTNER_ARMORS[cardId] || [];
              for (const armorId of armorIds) {
                await db.insert(playerCards).values({
                  playerId: id,
                  cardId: armorId,
                  numOwned: 0,
                  acquiredDate: now,
                  winCount: 0,
                  loseCount: 0,
                  highestHp: 0,
                  highestC: 0,
                  highestT: 0,
                  highestX: 0,
                });
              }
            }
          }
        }
      }

      return {
        id,
        name: body.name,
        createdAt: now,
        updatedAt: now,
        winCount: 0,
        loseCount: 0,
        winRate: 0,
      };
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        partnerCardIds: t.Optional(t.Array(t.String())),
      }),
    }
  )

  /**
   * Update player name
   */
  .patch(
    "/:id",
    async ({ params, body, set }) => {
      const existing = await db.query.players.findFirst({
        where: eq(players.id, params.id),
      });

      if (!existing) {
        set.status = 404;
        return { message: "Player not found" };
      }

      const now = new Date().toISOString();
      await db
        .update(players)
        .set({ name: body.name, updatedAt: now })
        .where(eq(players.id, params.id));

      return { ...existing, name: body.name, updatedAt: now };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        name: t.String({ minLength: 1 }),
      }),
    }
  )

  /**
   * Delete player
   */
  .delete(
    "/:id",
    async ({ params, set }) => {
      const existing = await db.query.players.findFirst({
        where: eq(players.id, params.id),
      });

      if (!existing) {
        set.status = 404;
        return { message: "Player not found" };
      }

      await db.delete(players).where(eq(players.id, params.id));
      return { message: "Player deleted", id: params.id };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Get player's card collection
   */
  .get(
    "/:id/cards",
    async ({ params, set }) => {
      const player = await db.query.players.findFirst({
        where: eq(players.id, params.id),
      });

      if (!player) {
        set.status = 404;
        return { message: "Player not found" };
      }

      const cards = await db
        .select()
        .from(playerCards)
        .where(eq(playerCards.playerId, params.id));

      return cards;
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Add card to player's collection
   */
  .post(
    "/:id/cards",
    async ({ params, body, set }) => {
      const player = await db.query.players.findFirst({
        where: eq(players.id, params.id),
      });

      if (!player) {
        set.status = 404;
        return { message: "Player not found" };
      }

      // Check if card already exists in collection
      const existingCard = await db.query.playerCards.findFirst({
        where: (pc, { and, eq: equals }) =>
          and(
            equals(pc.playerId, params.id),
            equals(pc.cardId, body.cardId)
          ),
      });

      if (existingCard) {
        // Increment count
        const newCount = existingCard.numOwned + (body.quantity || 1);
        await db
          .update(playerCards)
          .set({ numOwned: newCount })
          .where(eq(playerCards.id, existingCard.id));
        return { ...existingCard, numOwned: newCount };
      }

      // Add new card
      const now = new Date().toISOString();
      const [newCard] = await db
        .insert(playerCards)
        .values({
          playerId: params.id,
          cardId: body.cardId,
          numOwned: body.quantity || 1,
          acquiredDate: now,
          winCount: 0,
          loseCount: 0,
          highestHp: 0,
          highestC: 0,
          highestT: 0,
          highestX: 0,
        })
        .returning();

      // If it's a partner card, unlock armor cards with numOwned: 0
      if (PARTNER_CARD_IDS.includes(body.cardId)) {
        const armorIds = PARTNER_ARMORS[body.cardId] || [];
        for (const armorId of armorIds) {
          // Check if armor already exists
          const existingArmor = await db.query.playerCards.findFirst({
            where: (pc, { and, eq: equals }) =>
              and(
                equals(pc.playerId, params.id),
                equals(pc.cardId, armorId)
              ),
          });

          if (!existingArmor) {
            await db.insert(playerCards).values({
              playerId: params.id,
              cardId: armorId,
              numOwned: 0,
              acquiredDate: now,
              winCount: 0,
              loseCount: 0,
              highestHp: 0,
              highestC: 0,
              highestT: 0,
              highestX: 0,
            });
          }
        }
      }

      return newCard;
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        cardId: t.String(),
        quantity: t.Optional(t.Number({ minimum: 1 })),
      }),
    }
  )

  /**
   * Set active deck for player
   */
  .put(
    "/:id/active-deck",
    async ({ params, body, set }) => {
      const player = await db.query.players.findFirst({
        where: eq(players.id, params.id),
      });

      if (!player) {
        set.status = 404;
        return { message: "Player not found" };
      }

      // Validate deck exists and belongs to player (if not null)
      if (body.deckId !== null) {
        const deck = await db.query.playerDecks.findFirst({
          where: eq(playerDecks.id, body.deckId),
        });

        if (!deck) {
          set.status = 404;
          return { message: "Deck not found" };
        }

        if (deck.playerId !== params.id) {
          set.status = 400;
          return { message: "Deck does not belong to this player" };
        }
      }

      const now = new Date().toISOString();
      await db
        .update(players)
        .set({ activeDeckId: body.deckId, updatedAt: now })
        .where(eq(players.id, params.id));

      return {
        ...player,
        activeDeckId: body.deckId,
        updatedAt: now,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        deckId: t.Union([t.String(), t.Null()]),
      }),
    }
  );
