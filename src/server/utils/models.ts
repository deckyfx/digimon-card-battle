/**
 * TypeBox Schema Models
 * Reusable type-safe schemas for API validation and type inference
 */

import { t, type Static } from "elysia";

/**
 * Base common types
 */
export const baseTypes = {
  id: t.Number({ minimum: 1 }),
  timestamp: t.Number(),
  uuid: t.String({ pattern: "^[a-z0-9-]+$" }),
};

/**
 * User models
 */
export const userModels = {
  // Full user object
  user: t.Object({
    id: t.Number(),
    username: t.String(),
    isAdmin: t.Boolean(),
    createdAt: t.Number(),
    updatedAt: t.Number(),
  }),

  // User without sensitive data
  publicUser: t.Object({
    id: t.Number(),
    username: t.String(),
    isAdmin: t.Boolean(),
  }),

  // User creation
  createUser: t.Object({
    username: t.String({ minLength: 3, maxLength: 20 }),
    password: t.String({ minLength: 8 }),
  }),

  // User update
  updateUser: t.Partial(
    t.Object({
      username: t.String({ minLength: 3, maxLength: 20 }),
      password: t.String({ minLength: 8 }),
      isAdmin: t.Boolean(),
    })
  ),
};

/**
 * Player models
 */
export const playerModels = {
  player: t.Object({
    id: t.String(),
    userId: t.Number(),
    name: t.String(),
    displayName: t.String(),
    createdAt: t.Number(),
    updatedAt: t.Number(),
    winCount: t.Number(),
    loseCount: t.Number(),
    activeDeckId: t.Nullable(t.String()),
  }),

  createPlayer: t.Object({
    userId: t.Number(),
    name: t.String({ minLength: 1 }),
    displayName: t.String({ minLength: 1 }),
  }),

  updatePlayer: t.Partial(
    t.Object({
      displayName: t.String({ minLength: 1 }),
      activeDeckId: t.Nullable(t.String()),
    })
  ),
};

/**
 * Card models
 */
export const cardModels = {
  cardType: t.Union([t.Literal("digimon"), t.Literal("option")]),

  masterCard: t.Object({
    number: t.String(),
    type: t.Union([t.Literal("digimon"), t.Literal("option")]),
    name: t.String(),
    level: t.String(),
    specialty: t.String(),
    hp: t.Number(),
    dpr: t.Number(),
    dpb: t.Number(),
    cAttack: t.String(),
    cPow: t.Number(),
    tAttack: t.String(),
    tPow: t.Number(),
    xAttack: t.String(),
    xPow: t.Number(),
    xEffect: t.String(),
    xEffectSpeed: t.Number(),
    xEffectScript: t.String(),
    xEffectIsJamming: t.Boolean(),
    xEffectChangesAttack: t.Boolean(),
    support: t.String(),
    supportSpeed: t.Number(),
    supportScript: t.String(),
    supportEffectIsJamming: t.Boolean(),
    supportEffectChangesAttack: t.Boolean(),
    isPartner: t.Boolean(),
    imgSrc: t.String(),
  }),

  playerCard: t.Object({
    id: t.Number(),
    playerId: t.String(),
    cardId: t.String(),
    numOwned: t.Number(),
    winCount: t.Number(),
    loseCount: t.Number(),
    acquiredDate: t.Number(),
    highestHp: t.Number(),
    highestC: t.Number(),
    highestT: t.Number(),
    highestX: t.Number(),
  }),

  createPlayerCard: t.Object({
    playerId: t.String(),
    cardId: t.String(),
    numOwned: t.Number({ minimum: 1, default: 1 }),
  }),
};

/**
 * Partner models
 */
export const partnerModels = {
  partner: t.Object({
    id: t.String(),
    playerId: t.String(),
    cardId: t.String(),
    slotIndex: t.Number({ minimum: 0, maximum: 2 }),
    obtainedAt: t.String(),
    updatedAt: t.String(),
    level: t.Number({ minimum: 1 }),
    exp: t.Number({ minimum: 0 }),
    hp: t.Number(),
    dpr: t.Number(),
    dpb: t.Number(),
    cPow: t.Number(),
    tPow: t.Number(),
    xPow: t.Number(),
    xEffect: t.String(),
    xEffectSpeed: t.Number(),
    support: t.String(),
    supportSpeed: t.Number(),
    activeArmorId: t.Nullable(t.String()),
  }),

  createPartner: t.Object({
    playerId: t.String(),
    cardId: t.String(),
    slotIndex: t.Number({ minimum: 0, maximum: 2 }),
  }),

  updatePartner: t.Partial(
    t.Object({
      activeArmorId: t.Nullable(t.String()),
    })
  ),

  addExp: t.Object({
    exp: t.Number({ minimum: 1 }),
  }),
};

/**
 * Deck models
 */
export const deckModels = {
  deck: t.Object({
    id: t.String(),
    playerId: t.String(),
    name: t.String(),
    createdAt: t.String(),
    updatedAt: t.String(),
    winCount: t.Number(),
    loseCount: t.Number(),
  }),

  deckWithCards: t.Object({
    id: t.String(),
    playerId: t.String(),
    name: t.String(),
    createdAt: t.String(),
    updatedAt: t.String(),
    winCount: t.Number(),
    loseCount: t.Number(),
    cards: t.Array(
      t.Object({
        cardId: t.String(),
        position: t.Number(),
      })
    ),
  }),

  createDeck: t.Object({
    playerId: t.String(),
    name: t.String({ minLength: 1, maxLength: 50 }),
  }),

  updateDeck: t.Object({
    name: t.Optional(t.String({ minLength: 1, maxLength: 50 })),
    cards: t.Optional(
      t.Array(t.String(), {
        minItems: 30,
        maxItems: 30,
      })
    ),
  }),
};

/**
 * Generic API response wrappers
 */
export const responseModels = {
  // Standard API response
  apiResponse: <T extends TSchema>(data: T) =>
    t.Object({
      success: t.Boolean(),
      message: t.String(),
      data: t.Union([data, t.Null()]),
    }),

  // Paginated response
  pagination: t.Object({
    page: t.Number({ minimum: 1 }),
    limit: t.Number({ minimum: 1, maximum: 100 }),
    total: t.Number({ minimum: 0 }),
    totalPages: t.Number({ minimum: 0 }),
  }),

  paginatedResponse: <T extends TSchema>(data: T) =>
    t.Object({
      success: t.Boolean(),
      data: t.Array(data),
      pagination: responseModels.pagination,
    }),

  // Error response
  errorResponse: t.Object({
    success: t.Literal(false),
    error: t.String(),
    code: t.String(),
    details: t.Optional(t.Any()),
  }),
};

/**
 * Game-specific models
 */
export const gameModels = {
  // Game room state
  gameState: t.Object({
    phase: t.Union([
      t.Literal("waiting"),
      t.Literal("ready"),
      t.Literal("playing"),
      t.Literal("finished"),
    ]),
    turn: t.Number({ minimum: 0 }),
    currentPlayer: t.Nullable(t.String()),
    winner: t.Nullable(t.String()),
  }),

  // Game action
  gameAction: t.Union([
    t.Object({ type: t.Literal("ready") }),
    t.Object({ type: t.Literal("draw_card") }),
    t.Object({
      type: t.Literal("play_card"),
      cardId: t.String(),
      position: t.Number(),
    }),
    t.Object({
      type: t.Literal("attack"),
      attackerId: t.String(),
      defenderId: t.String(),
    }),
    t.Object({ type: t.Literal("end_turn") }),
    t.Object({ type: t.Literal("surrender") }),
  ]),
};

/**
 * Export combined models for easy import
 */
export const models = {
  ...baseTypes,
  ...userModels,
  ...playerModels,
  ...cardModels,
  ...partnerModels,
  ...deckModels,
  ...responseModels,
  ...gameModels,
};

/**
 * Type inference helpers
 * Extract TypeScript types from TypeBox schemas
 */
export type User = Static<typeof userModels.user>;
export type PublicUser = Static<typeof userModels.publicUser>;
export type CreateUser = Static<typeof userModels.createUser>;
export type UpdateUser = Static<typeof userModels.updateUser>;

export type Player = Static<typeof playerModels.player>;
export type CreatePlayer = Static<typeof playerModels.createPlayer>;
export type UpdatePlayer = Static<typeof playerModels.updatePlayer>;

export type MasterCard = Static<typeof cardModels.masterCard>;
export type PlayerCard = Static<typeof cardModels.playerCard>;
export type CreatePlayerCard = Static<typeof cardModels.createPlayerCard>;

export type Partner = Static<typeof partnerModels.partner>;
export type CreatePartner = Static<typeof partnerModels.createPartner>;
export type UpdatePartner = Static<typeof partnerModels.updatePartner>;

export type Deck = Static<typeof deckModels.deck>;
export type DeckWithCards = Static<typeof deckModels.deckWithCards>;
export type CreateDeck = Static<typeof deckModels.createDeck>;
export type UpdateDeck = Static<typeof deckModels.updateDeck>;

export type GameState = Static<typeof gameModels.gameState>;
export type GameAction = Static<typeof gameModels.gameAction>;

export type TSchema = typeof t extends { [K in keyof typeof t]: infer T }
  ? T extends (...args: any[]) => any
    ? ReturnType<T>
    : never
  : never;
