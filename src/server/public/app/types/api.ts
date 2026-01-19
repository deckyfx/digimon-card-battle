/**
 * API response types matching server-side schema
 */

/**
 * User data from database
 */
export interface User {
  id: number;
  username: string;
  isAdmin: boolean;
  createdAt: Date;
}

/**
 * Player data from database
 */
export interface Player {
  id: string;
  userId: number;
  name: string;
  displayName: string; // Customizable display name
  createdAt: Date;
  updatedAt: Date;
  winCount: number;
  loseCount: number;
  activeDeckId: string | null;
}

/**
 * Master card data (game card template)
 */
export interface MasterCard {
  number: string;
  type: string;
  name: string;
  level: string;
  specialty: string;
  hp: number;
  dpr: number;
  dpb: number;
  imgSrc: string;
  // Effect fields
  effectFirst?: string;
  effectFirstType?: string;
  effectSecond?: string;
  effectSecondType?: string;
  effectThird?: string;
  effectThirdType?: string;
  effectFourth?: string;
  effectFourthType?: string;
  effectEvolution?: string;
  effectEvolutionType?: string;
  effectCircle?: string;
  effectCircleType?: string;
  effectTriangle?: string;
  effectTriangleType?: string;
  effectX?: string;
  effectXType?: string;
  effectCounter?: string;
  effectCounterType?: string;
  // Additional stat fields
  dpwC?: number;
  dpwT?: number;
  dpwX?: number;
  pls?: number;
  lostpoint?: number;
}

/**
 * Player card data (ownership and statistics)
 */
export interface PlayerCard {
  id: number;
  playerId: string;
  cardId: string;
  numOwned: number;
  winCount: number;
  loseCount: number;
  acquiredDate: Date;
  highestHp: number;
  highestC: number;
  highestT: number;
  highestX: number;
}

/**
 * /api/me response
 */
export interface MeResponse {
  success: boolean;
  message: string;
  data: {
    user: User;
    player: Player | null;
  } | null;
}
