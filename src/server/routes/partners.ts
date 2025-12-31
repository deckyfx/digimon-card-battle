import { Elysia, t } from "elysia";
import { db, playerPartners, masterCards as masterCardsTable } from "../../db";
import { eq, and } from "drizzle-orm";
import { PARTNER_ARMORS, PARTNER_CARD_IDS } from "../../system/PartnerConfig";

/**
 * Partner API routes
 */
export const partnersRoutes = new Elysia({ prefix: "/api/partners" })
  /**
   * Get all partners for a player
   */
  .get(
    "/player/:playerId",
    async ({ params }) => {
      const partners = await db
        .select()
        .from(playerPartners)
        .where(eq(playerPartners.playerId, params.playerId))
        .orderBy(playerPartners.slotIndex);

      // Enrich with master card data
      const enriched = await Promise.all(
        partners.map(async (partner) => {
          const [baseCard] = await db
            .select()
            .from(masterCardsTable)
            .where(eq(masterCardsTable.number, partner.cardId));

          let armorCard = null;
          if (partner.activeArmorId) {
            const [armor] = await db
              .select()
              .from(masterCardsTable)
              .where(eq(masterCardsTable.number, partner.activeArmorId));
            armorCard = armor || null;
          }

          const availableArmors = PARTNER_ARMORS[partner.cardId] || [];

          // Get all armor cards
          const allArmorCards = [];
          for (const armorId of availableArmors) {
            const [ac] = await db
              .select()
              .from(masterCardsTable)
              .where(eq(masterCardsTable.number, armorId));
            if (ac) allArmorCards.push(ac);
          }

          return {
            ...partner,
            baseCard: baseCard || null,
            armorCard,
            availableArmors,
            availableArmorCards: allArmorCards,
            expToNextLevel: partner.level * 100,
          };
        })
      );

      return { partners: enriched };
    },
    {
      params: t.Object({
        playerId: t.String(),
      }),
    }
  )

  /**
   * Get single partner by ID
   */
  .get(
    "/:id",
    async ({ params, set }) => {
      const [partner] = await db
        .select()
        .from(playerPartners)
        .where(eq(playerPartners.id, params.id));

      if (!partner) {
        set.status = 404;
        return { message: "Partner not found" };
      }

      // Get base card
      const [baseCard] = await db
        .select()
        .from(masterCardsTable)
        .where(eq(masterCardsTable.number, partner.cardId));

      // Get active armor card if any
      let armorCard = null;
      if (partner.activeArmorId) {
        const [armor] = await db
          .select()
          .from(masterCardsTable)
          .where(eq(masterCardsTable.number, partner.activeArmorId));
        armorCard = armor || null;
      }

      // Get available armors
      const availableArmors = PARTNER_ARMORS[partner.cardId] || [];
      const allArmorCards = [];
      for (const armorId of availableArmors) {
        const [ac] = await db
          .select()
          .from(masterCardsTable)
          .where(eq(masterCardsTable.number, armorId));
        if (ac) allArmorCards.push(ac);
      }

      return {
        ...partner,
        baseCard: baseCard || null,
        armorCard,
        availableArmors,
        availableArmorCards: allArmorCards,
        expToNextLevel: partner.level * 100,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Register a new partner
   */
  .post(
    "/",
    async ({ body, set }) => {
      // Validate card is a partner
      if (!PARTNER_CARD_IDS.includes(body.cardId)) {
        set.status = 400;
        return { message: "Card is not a valid partner" };
      }

      // Check if slot is available
      const existing = await db
        .select()
        .from(playerPartners)
        .where(
          and(
            eq(playerPartners.playerId, body.playerId),
            eq(playerPartners.slotIndex, body.slotIndex)
          )
        );

      if (existing.length > 0) {
        set.status = 400;
        return { message: "Partner slot already occupied" };
      }

      // Check if this partner is already registered
      const alreadyRegistered = await db
        .select()
        .from(playerPartners)
        .where(
          and(
            eq(playerPartners.playerId, body.playerId),
            eq(playerPartners.cardId, body.cardId)
          )
        );

      if (alreadyRegistered.length > 0) {
        set.status = 400;
        return { message: "This partner is already registered" };
      }

      // Get base stats from master card
      const [baseCard] = await db
        .select()
        .from(masterCardsTable)
        .where(eq(masterCardsTable.number, body.cardId));

      if (!baseCard) {
        set.status = 400;
        return { message: "Card not found" };
      }

      const now = new Date().toISOString();
      const id = crypto.randomUUID();

      const [partner] = await db
        .insert(playerPartners)
        .values({
          id,
          playerId: body.playerId,
          cardId: body.cardId,
          slotIndex: body.slotIndex,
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
        })
        .returning();

      return { ...partner, baseCard };
    },
    {
      body: t.Object({
        playerId: t.String(),
        cardId: t.String(),
        slotIndex: t.Number({ minimum: 0, maximum: 2 }),
      }),
    }
  )

  /**
   * Update partner (set active armor)
   */
  .patch(
    "/:id",
    async ({ params, body, set }) => {
      const [partner] = await db
        .select()
        .from(playerPartners)
        .where(eq(playerPartners.id, params.id));

      if (!partner) {
        set.status = 404;
        return { message: "Partner not found" };
      }

      // Validate armor if provided
      if (body.activeArmorId !== undefined && body.activeArmorId !== null) {
        const availableArmors = PARTNER_ARMORS[partner.cardId] || [];
        if (!availableArmors.includes(body.activeArmorId)) {
          set.status = 400;
          return { message: "Invalid armor for this partner" };
        }
      }

      const now = new Date().toISOString();
      const [updated] = await db
        .update(playerPartners)
        .set({
          activeArmorId: body.activeArmorId ?? null,
          updatedAt: now,
        })
        .where(eq(playerPartners.id, params.id))
        .returning();

      return updated;
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        activeArmorId: t.Optional(t.Union([t.String(), t.Null()])),
      }),
    }
  )

  /**
   * Add experience to partner (debug endpoint)
   */
  .post(
    "/:id/exp",
    async ({ params, body, set }) => {
      const [partner] = await db
        .select()
        .from(playerPartners)
        .where(eq(playerPartners.id, params.id));

      if (!partner) {
        set.status = 404;
        return { message: "Partner not found" };
      }

      const MAX_LEVEL = 99;
      const EXP_PER_LEVEL = 100;

      if (partner.level >= MAX_LEVEL) {
        return { ...partner, message: "Already at max level" };
      }

      let newExp = partner.exp + body.amount;
      let newLevel = partner.level;
      let newHp = partner.hp;
      let newDp = partner.dpr;
      let newPp = partner.dpb;
      let newCPow = partner.cPow;
      let newTPow = partner.tPow;
      let newXPow = partner.xPow;
      let levelsGained = 0;

      // Level up logic
      while (newExp >= newLevel * EXP_PER_LEVEL && newLevel < MAX_LEVEL) {
        newExp -= newLevel * EXP_PER_LEVEL;
        newLevel++;
        levelsGained++;

        // Stat growth per level
        newHp += 10;
        newDp += 1;
        newPp += 1;
        newCPow += Math.floor(Math.random() * 2) + 1;
        newTPow += Math.floor(Math.random() * 2) + 1;
        newXPow += Math.floor(Math.random() * 2) + 1;
      }

      // Cap exp at max level
      if (newLevel >= MAX_LEVEL) {
        newExp = 0;
      }

      const now = new Date().toISOString();
      const [updated] = await db
        .update(playerPartners)
        .set({
          exp: newExp,
          level: newLevel,
          hp: newHp,
          dpr: newDp,
          dpb: newPp,
          cPow: newCPow,
          tPow: newTPow,
          xPow: newXPow,
          updatedAt: now,
        })
        .where(eq(playerPartners.id, params.id))
        .returning();

      return {
        ...updated,
        levelsGained,
        expToNextLevel: newLevel * EXP_PER_LEVEL,
      };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
      body: t.Object({
        amount: t.Number({ minimum: 1 }),
      }),
    }
  )

  /**
   * Remove partner from slot
   */
  .delete(
    "/:id",
    async ({ params, set }) => {
      const [partner] = await db
        .select()
        .from(playerPartners)
        .where(eq(playerPartners.id, params.id));

      if (!partner) {
        set.status = 404;
        return { message: "Partner not found" };
      }

      await db.delete(playerPartners).where(eq(playerPartners.id, params.id));

      return { message: "Partner removed", id: params.id };
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Get available partner cards for registration
   */
  .get("/available/:playerId", async ({ params }) => {
    // Get all registered partners for this player
    const registered = await db
      .select({ cardId: playerPartners.cardId })
      .from(playerPartners)
      .where(eq(playerPartners.playerId, params.playerId));

    const registeredIds = registered.map((p) => p.cardId);

    // Get all partner master cards
    const allPartnerCards = await db
      .select()
      .from(masterCardsTable)
      .where(eq(masterCardsTable.isPartner, true));

    // Filter to only show unregistered partners
    const available = allPartnerCards.filter(
      (card) => !registeredIds.includes(card.number)
    );

    return { partners: available };
  });
