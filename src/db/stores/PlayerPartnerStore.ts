import { db } from "@db/index";
import { playerPartners, masterCards } from "@db/schema";
import { eq, and } from "drizzle-orm";
import type { PlayerPartner, MasterCard } from "@db/schema";
import {
  isPartnerCard,
  isValidArmorForPartner,
  MAX_PARTNER_LEVEL,
} from "@constants/PartnerConfig";
import { nanoid } from "nanoid";
import { getCardImageUrl } from "@utils/card-image";
import type { MasterCardWithImage } from "@dbstore/MasterCardStore";
import { PARTNER_ARMORS } from "@constants/PartnerConfig";

/**
 * Calculated stats from base card + corrections
 */
export interface CalculatedStats {
  hp: number;
  dpr: number;
  dpb: number;
  cPow: number;
  tPow: number;
  xPow: number;
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;
}

/**
 * Extended partner with master card data and calculated stats
 */
export interface PlayerPartnerWithDetails extends PlayerPartner {
  baseCard: MasterCardWithImage | null;
  armorCard: MasterCardWithImage | null;
  unlockedArmors: string[]; // IDs from armor1, armor2, armor3
  unlockedArmorCards: MasterCardWithImage[];
  calculatedStats: CalculatedStats;
}

/**
 * Partner registration input
 */
export interface RegisterPartnerInput {
  playerId: string;
  cardId: string;
  slotIndex: number;
}

/**
 * Partner stat correction input
 */
export interface PartnerStatCorrections {
  hpCorrection?: number;
  circlePowerCorrection?: number;
  trianglePowerCorrection?: number;
  crossPowerCorrection?: number;
  dpBonusCorrection?: number;
}

/**
 * Partner effect override input
 */
export interface PartnerEffectOverrides {
  crossEffectOverride?: string | null;
  crossEffectSpeedOverride?: number | null;
  supportEffectOverride?: string | null;
  supportEffectSpeedOverride?: number | null;
}

/**
 * Partner Store - manages player partners
 */
export class PlayerPartnerStore {
  /**
   * Calculate stats from base/armor card + corrections
   */
  private static calculateStats(
    card: MasterCard,
    partner: PlayerPartner,
  ): CalculatedStats {
    return {
      hp: card.hp + (partner.hpCorrection || 0),
      dpr: card.dpr, // DPR (Required) is never corrected, only base value
      dpb: card.dpb + (partner.dpBonusCorrection || 0), // DPB (Bonus) gets correction
      cPow: card.cPow + (partner.circlePowerCorrection || 0),
      tPow: card.tPow + (partner.trianglePowerCorrection || 0),
      xPow: card.xPow + (partner.crossPowerCorrection || 0),
      xEffect: partner.crossEffectOverride ?? card.xEffect,
      xEffectSpeed: partner.crossEffectSpeedOverride ?? card.xEffectSpeed,
      support: partner.supportEffectOverride ?? card.support,
      supportSpeed: partner.supportEffectSpeedOverride ?? card.supportSpeed,
    };
  }

  /**
   * Get all partners for a player
   */
  static async getPlayerPartners(
    playerId: string,
  ): Promise<PlayerPartnerWithDetails[]> {
    const partners = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.playerId, playerId))
      .orderBy(playerPartners.slotIndex);

    // Enrich with master card data
    const enriched = await Promise.all(
      partners.map(async (partner) => {
        const [baseCard] = await db
          .select()
          .from(masterCards)
          .where(eq(masterCards.number, partner.cardId));

        let armorCard = null;
        let activeCard = baseCard;

        // If armor is active, use armor card for display and stats
        if (partner.activeArmor) {
          const [armor] = await db
            .select()
            .from(masterCards)
            .where(eq(masterCards.number, partner.activeArmor));
          armorCard = armor || null;
          if (armor) {
            activeCard = armor;
          }
        }

        // Get unlocked armors
        const unlockedArmors = [
          partner.armor1,
          partner.armor2,
          partner.armor3,
        ].filter((id): id is string => id !== null);

        // Get unlocked armor cards
        const unlockedArmorCards: MasterCard[] = [];
        for (const armorId of unlockedArmors) {
          const [ac] = await db
            .select()
            .from(masterCards)
            .where(eq(masterCards.number, armorId));
          if (ac) unlockedArmorCards.push(ac);
        }

        // Calculate stats from active card (base or armor) + corrections
        const calculatedStats = activeCard
          ? this.calculateStats(activeCard, partner)
          : {
              hp: 0,
              dpr: 0,
              dpb: 0,
              cPow: 0,
              tPow: 0,
              xPow: 0,
              xEffect: "",
              xEffectSpeed: 0,
              support: "",
              supportSpeed: 0,
            };

        return {
          ...partner,
          baseCard: baseCard
            ? { ...baseCard, imgSrc: getCardImageUrl(baseCard.number) }
            : null,
          armorCard: armorCard
            ? { ...armorCard, imgSrc: getCardImageUrl(armorCard.number) }
            : null,
          unlockedArmors,
          unlockedArmorCards: unlockedArmorCards.map((card) => ({
            ...card,
            imgSrc: getCardImageUrl(card.number),
          })),
          calculatedStats,
        };
      }),
    );

    return enriched;
  }

  /**
   * Get single partner by ID
   */
  static async getPartner(
    id: string,
  ): Promise<PlayerPartnerWithDetails | null> {
    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, id));

    if (!partner) return null;

    // Get base card
    const [baseCard] = await db
      .select()
      .from(masterCards)
      .where(eq(masterCards.number, partner.cardId));

    let armorCard = null;
    let activeCard = baseCard;

    // Get active armor card if any
    if (partner.activeArmor) {
      const [armor] = await db
        .select()
        .from(masterCards)
        .where(eq(masterCards.number, partner.activeArmor));
      armorCard = armor || null;
      if (armor) {
        activeCard = armor;
      }
    }

    // Get unlocked armors
    const unlockedArmors = [
      partner.armor1,
      partner.armor2,
      partner.armor3,
    ].filter((id): id is string => id !== null);

    const unlockedArmorCards: MasterCard[] = [];
    for (const armorId of unlockedArmors) {
      const [ac] = await db
        .select()
        .from(masterCards)
        .where(eq(masterCards.number, armorId));
      if (ac) unlockedArmorCards.push(ac);
    }

    // Calculate stats
    const calculatedStats = activeCard
      ? this.calculateStats(activeCard, partner)
      : {
          hp: 0,
          dpr: 0,
          dpb: 0,
          cPow: 0,
          tPow: 0,
          xPow: 0,
          xEffect: "",
          xEffectSpeed: 0,
          support: "",
          supportSpeed: 0,
        };

    return {
      ...partner,
      baseCard: baseCard
        ? { ...baseCard, imgSrc: getCardImageUrl(baseCard.number) }
        : null,
      armorCard: armorCard
        ? { ...armorCard, imgSrc: getCardImageUrl(armorCard.number) }
        : null,
      unlockedArmors,
      unlockedArmorCards: unlockedArmorCards.map((card) => ({
        ...card,
        imgSrc: getCardImageUrl(card.number),
      })),
      calculatedStats,
    };
  }

  /**
   * Register a new partner
   */
  static async registerPartner(
    input: RegisterPartnerInput,
  ): Promise<PlayerPartner> {
    // Validate card is a partner
    if (!isPartnerCard(input.cardId)) {
      throw new Error("Card is not a valid partner");
    }

    // Validate slot index
    if (input.slotIndex < 0 || input.slotIndex > 2) {
      throw new Error("Invalid slot index (must be 0-2)");
    }

    // Check if slot is available
    const [existing] = await db
      .select()
      .from(playerPartners)
      .where(
        and(
          eq(playerPartners.playerId, input.playerId),
          eq(playerPartners.slotIndex, input.slotIndex),
        ),
      );

    if (existing) {
      throw new Error("Partner slot already occupied");
    }

    // Check if this partner is already registered
    const [alreadyRegistered] = await db
      .select()
      .from(playerPartners)
      .where(
        and(
          eq(playerPartners.playerId, input.playerId),
          eq(playerPartners.cardId, input.cardId),
        ),
      );

    if (alreadyRegistered) {
      throw new Error("This partner is already registered");
    }

    const now = new Date().toISOString();
    const id = nanoid();

    const [partner] = await db
      .insert(playerPartners)
      .values({
        id,
        playerId: input.playerId,
        cardId: input.cardId,
        slotIndex: input.slotIndex,
        obtainedAt: now,
        updatedAt: now,
        level: 1,
        exp: 0,
        nextLevel: 100,
        // All corrections start at 0
        hpCorrection: 0,
        circlePowerCorrection: 0,
        trianglePowerCorrection: 0,
        crossPowerCorrection: 0,
        dpBonusCorrection: 0,
        // No overrides initially
        crossEffectOverride: null,
        crossEffectSpeedOverride: null,
        supportEffectOverride: null,
        supportEffectSpeedOverride: null,
        // No armor unlocked
        armor1: null,
        armor2: null,
        armor3: null,
        activeArmor: null,
        // No parts equipped
        part1: null,
        part2: null,
        part3: null,
      })
      .returning();

    if (!partner) {
      throw new Error("Failed to create partner");
    }

    return partner;
  }

  /**
   * Unlock/register an armor for a partner
   */
  static async registerArmor(
    partnerId: string,
    armorId: string,
  ): Promise<PlayerPartner> {
    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, partnerId));

    if (!partner) {
      throw new Error("Partner not found");
    }

    // Validate armor
    if (!isValidArmorForPartner(partner.cardId, armorId)) {
      throw new Error("Invalid armor for this partner");
    }

    // Check if already registered
    if (
      partner.armor1 === armorId ||
      partner.armor2 === armorId ||
      partner.armor3 === armorId
    ) {
      throw new Error("Armor already registered");
    }

    // Find first empty slot
    const now = new Date().toISOString();
    let updateData: Partial<PlayerPartner> = { updatedAt: now };

    if (!partner.armor1) {
      updateData.armor1 = armorId;
    } else if (!partner.armor2) {
      updateData.armor2 = armorId;
    } else if (!partner.armor3) {
      updateData.armor3 = armorId;
    } else {
      throw new Error("All armor slots are full");
    }

    const [updated] = await db
      .update(playerPartners)
      .set(updateData)
      .where(eq(playerPartners.id, partnerId))
      .returning();

    if (!updated) {
      throw new Error("Failed to register armor");
    }

    return updated;
  }

  /**
   * Set active armor for a partner
   */
  static async setActiveArmor(
    id: string,
    armorId: string | null,
  ): Promise<PlayerPartner> {
    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, id));

    if (!partner) {
      throw new Error("Partner not found");
    }

    // If setting armor, validate it's unlocked
    if (armorId !== null) {
      const isUnlocked =
        partner.armor1 === armorId ||
        partner.armor2 === armorId ||
        partner.armor3 === armorId;

      if (!isUnlocked) {
        throw new Error("Armor is not unlocked for this partner");
      }
    }

    const now = new Date().toISOString();
    const [updated] = await db
      .update(playerPartners)
      .set({
        activeArmor: armorId,
        updatedAt: now,
      })
      .where(eq(playerPartners.id, id))
      .returning();

    if (!updated) {
      throw new Error("Failed to update partner armor");
    }

    return updated;
  }

  /**
   * Update partner stat corrections
   */
  static async updateStatCorrections(
    partnerId: string,
    corrections: PartnerStatCorrections,
  ): Promise<PlayerPartner> {
    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, partnerId));

    if (!partner) {
      throw new Error("Partner not found");
    }

    const now = new Date().toISOString();
    const [updated] = await db
      .update(playerPartners)
      .set({
        ...corrections,
        updatedAt: now,
      })
      .where(eq(playerPartners.id, partnerId))
      .returning();

    if (!updated) {
      throw new Error("Failed to update stat corrections");
    }

    return updated;
  }

  /**
   * Update partner effect overrides
   */
  static async updateEffectOverrides(
    partnerId: string,
    overrides: PartnerEffectOverrides,
  ): Promise<PlayerPartner> {
    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, partnerId));

    if (!partner) {
      throw new Error("Partner not found");
    }

    const now = new Date().toISOString();
    const [updated] = await db
      .update(playerPartners)
      .set({
        ...overrides,
        updatedAt: now,
      })
      .where(eq(playerPartners.id, partnerId))
      .returning();

    if (!updated) {
      throw new Error("Failed to update effect overrides");
    }

    return updated;
  }

  /**
   * Add experience to partner (for leveling up)
   * Increases corrections based on level gained
   */
  static async addExperience(
    id: string,
    amount: number,
  ): Promise<{
    partner: PlayerPartner;
    levelsGained: number;
  }> {
    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, id));

    if (!partner) {
      throw new Error("Partner not found");
    }

    if (partner.level >= MAX_PARTNER_LEVEL) {
      return {
        partner,
        levelsGained: 0,
      };
    }

    let newExp = partner.exp + amount;
    let newLevel = partner.level;
    let newNextLevel = partner.nextLevel;
    let levelsGained = 0;

    // Stat correction growth per level
    let hpGrowth = 0;
    let dpGrowth = 0;
    let circlePowerGrowth = 0;
    let trianglePowerGrowth = 0;
    let crossPowerGrowth = 0;

    // Level up logic
    while (newExp >= newNextLevel && newLevel < MAX_PARTNER_LEVEL) {
      newExp -= newNextLevel;
      newLevel++;
      levelsGained++;

      // Calculate next level requirement (for now, simple: level * 100)
      newNextLevel = newLevel * 100;

      // Stat growth per level (corrections)
      hpGrowth += 10;
      dpGrowth += 1;
      circlePowerGrowth += Math.floor(Math.random() * 2) + 1; // 1-2
      trianglePowerGrowth += Math.floor(Math.random() * 2) + 1; // 1-2
      crossPowerGrowth += Math.floor(Math.random() * 2) + 1; // 1-2
    }

    // Cap exp at max level
    if (newLevel >= MAX_PARTNER_LEVEL) {
      newExp = 0;
      newNextLevel = 0;
    }

    const now = new Date().toISOString();
    const [updated] = await db
      .update(playerPartners)
      .set({
        exp: newExp,
        level: newLevel,
        nextLevel: newNextLevel,
        // Add growth to corrections
        hpCorrection: (partner.hpCorrection || 0) + hpGrowth,
        dpBonusCorrection: (partner.dpBonusCorrection || 0) + dpGrowth,
        circlePowerCorrection:
          (partner.circlePowerCorrection || 0) + circlePowerGrowth,
        trianglePowerCorrection:
          (partner.trianglePowerCorrection || 0) + trianglePowerGrowth,
        crossPowerCorrection:
          (partner.crossPowerCorrection || 0) + crossPowerGrowth,
        updatedAt: now,
      })
      .where(eq(playerPartners.id, id))
      .returning();

    if (!updated) {
      throw new Error("Failed to update partner experience");
    }

    return {
      partner: updated,
      levelsGained,
    };
  }

  /**
   * Remove partner from slot
   */
  static async deletePartner(id: string): Promise<void> {
    const [partner] = await db
      .select()
      .from(playerPartners)
      .where(eq(playerPartners.id, id));

    if (!partner) {
      throw new Error("Partner not found");
    }

    await db.delete(playerPartners).where(eq(playerPartners.id, id));
  }

  /**
   * Get available partners that player hasn't registered yet
   */
  static async getAvailablePartners(
    playerId: string,
  ): Promise<MasterCardWithImage[]> {
    // Get all registered partners for this player
    const registered = await db
      .select({ cardId: playerPartners.cardId })
      .from(playerPartners)
      .where(eq(playerPartners.playerId, playerId));

    const registeredIds = registered.map((p) => p.cardId);

    // Get all partner master cards
    const allPartnerCards = await db
      .select()
      .from(masterCards)
      .where(eq(masterCards.isPartner, true));

    // Filter to only show unregistered partners and add imgSrc
    const available = allPartnerCards
      .filter((card) => !registeredIds.includes(card.number))
      .map((card) => ({ ...card, imgSrc: getCardImageUrl(card.number) }));

    return available;
  }

  /**
   * Get available armors for a partner (from PARTNER_ARMORS config)
   */
  static getAvailableArmorsForPartner(cardId: string): string[] {
    return PARTNER_ARMORS[cardId] || [];
  }
}
