import type { ElysiaDefaultCookie } from "@src/server/types";
import { t, type Cookie } from "elysia";
import { db, players, playerPartners, masterCards } from "@src/db";
import { eq, and } from "drizzle-orm";
import type { JWT } from "../utils/isAuthenticated";
import { checkAuth } from "../utils/auth-guard";
import { PARTNER_ARMORS, PARTNER_CARD_IDS } from "@src/system/PartnerConfig";

/**
 * GET /api/partners/player/:playerId - Get all partners for a player
 */
export const apiGetPlayerPartnersSchema = {
  params: t.Object({
    playerId: t.String(),
  }),
};

type GetPlayerPartnersParams = typeof apiGetPlayerPartnersSchema.params.static;

export const apiGetPlayerPartners = async ({
  params,
  jwt,
  cookie,
}: {
  params: GetPlayerPartnersParams;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Get partners with enriched data
    const partners = await db.query.playerPartners.findMany({
      where: eq(playerPartners.playerId, params.playerId),
      orderBy: (pp, { asc }) => [asc(pp.slotIndex)],
    });

    // Enrich with master card data
    const enriched = await Promise.all(
      partners.map(async (partner) => {
        const [baseCard] = await db
          .select()
          .from(masterCards)
          .where(eq(masterCards.number, partner.cardId));

        let armorCard = null;
        if (partner.activeArmorId) {
          const [armor] = await db
            .select()
            .from(masterCards)
            .where(eq(masterCards.number, partner.activeArmorId));
          armorCard = armor || null;
        }

        const availableArmors = PARTNER_ARMORS[partner.cardId] || [];

        // Get all armor cards
        const allArmorCards = [];
        for (const armorId of availableArmors) {
          const [ac] = await db
            .select()
            .from(masterCards)
            .where(eq(masterCards.number, armorId));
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

    return {
      success: true,
      message: "Partners retrieved successfully",
      data: enriched,
    };
  } catch (error) {
    console.error("Get player partners error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * POST /api/partners - Register a new partner
 */
export const apiCreatePartnerSchema = {
  body: t.Object({
    playerId: t.String(),
    cardId: t.String(),
    slotIndex: t.Number({ minimum: 0, maximum: 2 }),
  }),
};

type CreatePartnerBody = typeof apiCreatePartnerSchema.body.static;

export const apiCreatePartner = async ({
  body,
  jwt,
  cookie,
}: {
  body: CreatePartnerBody;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    // Validate card is a partner
    if (!PARTNER_CARD_IDS.includes(body.cardId)) {
      return {
        success: false,
        message: "Card is not a valid partner",
        data: null,
      };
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
      return {
        success: false,
        message: "Partner slot already occupied",
        data: null,
      };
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
      return {
        success: false,
        message: "This partner is already registered",
        data: null,
      };
    }

    // Get base stats from master card
    const [baseCard] = await db
      .select()
      .from(masterCards)
      .where(eq(masterCards.number, body.cardId));

    if (!baseCard) {
      return { success: false, message: "Card not found", data: null };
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

    return {
      success: true,
      message: "Partner registered successfully",
      data: { ...partner, baseCard },
    };
  } catch (error) {
    console.error("Create partner error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * PATCH /api/partners/:id - Update partner (set active armor)
 */
export const apiUpdatePartnerSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    activeArmorId: t.Optional(t.Union([t.String(), t.Null()])),
  }),
};

type UpdatePartnerParams = typeof apiUpdatePartnerSchema.params.static;
type UpdatePartnerBody = typeof apiUpdatePartnerSchema.body.static;

export const apiUpdatePartner = async ({
  params,
  body,
  jwt,
  cookie,
}: {
  params: UpdatePartnerParams;
  body: UpdatePartnerBody;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, params.id));

    if (!partner) {
      return { success: false, message: "Partner not found", data: null };
    }

    // Validate armor if provided
    if (body.activeArmorId !== undefined && body.activeArmorId !== null) {
      const availableArmors = PARTNER_ARMORS[partner.cardId] || [];
      if (!availableArmors.includes(body.activeArmorId)) {
        return {
          success: false,
          message: "Invalid armor for this partner",
          data: null,
        };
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

    return {
      success: true,
      message: "Partner updated successfully",
      data: updated,
    };
  } catch (error) {
    console.error("Update partner error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * DELETE /api/partners/:id - Remove partner from slot
 */
export const apiDeletePartnerSchema = {
  params: t.Object({
    id: t.String(),
  }),
};

type DeletePartnerParams = typeof apiDeletePartnerSchema.params.static;

export const apiDeletePartner = async ({
  params,
  jwt,
  cookie,
}: {
  params: DeletePartnerParams;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, params.id));

    if (!partner) {
      return { success: false, message: "Partner not found", data: null };
    }

    await db.delete(playerPartners).where(eq(playerPartners.id, params.id));

    return {
      success: true,
      message: "Partner removed successfully",
      data: { id: params.id },
    };
  } catch (error) {
    console.error("Delete partner error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};

/**
 * POST /api/partners/:id/exp - Add experience to partner (debug endpoint)
 */
export const apiAddPartnerExpSchema = {
  params: t.Object({
    id: t.String(),
  }),
  body: t.Object({
    amount: t.Number({ minimum: 1 }),
  }),
};

type AddPartnerExpParams = typeof apiAddPartnerExpSchema.params.static;
type AddPartnerExpBody = typeof apiAddPartnerExpSchema.body.static;

export const apiAddPartnerExp = async ({
  params,
  body,
  jwt,
  cookie,
}: {
  params: AddPartnerExpParams;
  body: AddPartnerExpBody;
  jwt: JWT;
  cookie: ElysiaDefaultCookie;
}) => {
  try {
    const authUser = await checkAuth(jwt, cookie);
    if (!authUser) {
      return { success: false, message: "Not authenticated", data: null };
    }

    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, params.id));

    if (!partner) {
      return { success: false, message: "Partner not found", data: null };
    }

    const MAX_LEVEL = 99;
    const EXP_PER_LEVEL = 100;

    if (partner.level >= MAX_LEVEL) {
      return {
        success: true,
        message: "Already at max level",
        data: { ...partner, levelsGained: 0 },
      };
    }

    let newExp = partner.exp + body.amount;
    let newLevel = partner.level;
    let newHp = partner.hp;
    let newDpr = partner.dpr;
    let newDpb = partner.dpb;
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
      newDpr += 1;
      newDpb += 1;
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
        dpr: newDpr,
        dpb: newDpb,
        cPow: newCPow,
        tPow: newTPow,
        xPow: newXPow,
        updatedAt: now,
      })
      .where(eq(playerPartners.id, params.id))
      .returning();

    return {
      success: true,
      message: "Experience added successfully",
      data: {
        ...updated,
        levelsGained,
        expToNextLevel: newLevel * EXP_PER_LEVEL,
      },
    };
  } catch (error) {
    console.error("Add partner exp error:", error);
    return { success: false, message: "An error occurred", data: null };
  }
};
