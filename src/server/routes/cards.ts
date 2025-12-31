import { Elysia, t } from "elysia";
import { masterCards, type Card } from "../../system/MasterCards";

/**
 * Card API routes - provides access to master card data
 */
export const cardsRoutes = new Elysia({ prefix: "/api/cards" })
  /**
   * List all cards with optional filtering
   */
  .get(
    "/",
    ({ query }) => {
      let cards = masterCards.all;

      // Filter by type
      if (query.type) {
        cards = cards.filter((c) => c.type === query.type);
      }

      // Filter by specialty
      if (query.specialty) {
        cards = cards.filter((c) => c.specialty === query.specialty);
      }

      // Filter by level
      if (query.level) {
        cards = cards.filter((c) => c.level === query.level);
      }

      // Search by name
      if (query.search) {
        const term = query.search.toLowerCase();
        cards = cards.filter((c) => c.name.toLowerCase().includes(term));
      }

      return {
        cards,
        total: cards.length,
      };
    },
    {
      query: t.Object({
        type: t.Optional(t.String()),
        specialty: t.Optional(t.String()),
        level: t.Optional(t.String()),
        search: t.Optional(t.String()),
      }),
    }
  )

  /**
   * Get card by ID
   */
  .get(
    "/:id",
    ({ params, set }) => {
      const card = masterCards.cardByNum(params.id);
      if (!card) {
        set.status = 404;
        return { message: "Card not found" };
      }
      return card;
    },
    {
      params: t.Object({
        id: t.String(),
      }),
    }
  )

  /**
   * Get cards by specialty
   */
  .get(
    "/specialty/:specialty",
    ({ params }) => {
      const cards = masterCards.all.filter((c) => c.specialty === params.specialty);
      return {
        specialty: params.specialty,
        count: cards.length,
        cards,
      };
    },
    {
      params: t.Object({
        specialty: t.String(),
      }),
    }
  )

  /**
   * Get card type counts
   */
  .get("/stats/types", () => {
    return {
      total: masterCards.count,
      digimon: masterCards.digimonCards.length,
      option: masterCards.optionCards.length,
    };
  })

  /**
   * Get specialty breakdown
   */
  .get("/stats/specialties", () => {
    const cards = masterCards.all;
    const specialties: Record<string, number> = {};

    for (const card of cards) {
      if (card.specialty) {
        specialties[card.specialty] = (specialties[card.specialty] || 0) + 1;
      }
    }

    return specialties;
  })

  /**
   * Get partner cards and their armor forms
   */
  .get("/partners", () => {
    const partnerIds = masterCards.partnerCardIds;
    const partners = partnerIds
      .map((id) => masterCards.cardByNum(id))
      .filter((c): c is Card => c !== undefined);

    return partners.map((partner) => {
      const armorIds = masterCards.getPartnerArmors(partner.number);
      const armors = armorIds
        .map((id) => masterCards.cardByNum(id))
        .filter((c): c is Card => c !== undefined);

      return {
        partner,
        armors,
      };
    });
  });
