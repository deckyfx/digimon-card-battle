/**
 * Shared interfaces and types for battle state management
 * Importable by both server and client
 */
import type { Specialty } from "../types";

/**
 * Hand card display data structure (sent to client for rendering)
 */
export interface IHandCardValue {
  id: string; // Card no (string)
  name: string;
  level: string;
  type: string;
  specialty?: string;
  hp?: number;
  cPow?: number;
  tPow?: number;
  xPow?: number;
  xEffect?: string;
  support?: string;
  dpb?: number;
  dpr?: number;
}

/**
 * Active Digimon value object properties
 */
export interface IActiveDigimonValue {
  name: string;
  level: string;
  cardId: string | null; // Card no (string)
  hp: number;
  cPower: number;
  cAttack: string | null;
  tPower: number;
  tAttack: string | null;
  xPower: number;
  xAttack: string | null;
  xEffect: string | null;
  xEffectScript: string;
  xEffectSpeed: number;
  xEffectIsJamming: boolean;
  xEffectChangesAttack: boolean;
  attack: null | "c" | "t" | "x";
  specialty: Specialty | null;
  penalty: null | "half" | "quatre";
  // Base stats snapshot (with penalties, before battle effects)
  baseCPower: number;
  baseTPower: number;
  baseXPower: number;
  baseHp: number;
  baseSpecialty: Specialty | null;
  // Battle flags
  countering: ("c" | "t" | "x")[];
  reviving: number; // 0 = no revival, >0 = HP to revive to
  firstAttack: boolean;
  crashing: boolean;
  absorbing: boolean;
  jamming: boolean; // Voids opponent's support effect
}

/**
 * Support card value object properties
 */
export interface ISupportCardValue {
  cardId: string | null; // Card no (string)
  cardName: string | null;
  effect: string | null;
  effectScript: string;
  effectSpeed: number;
  effectIsJamming: boolean;
  effectChangesAttack: boolean;
  voided: boolean; // Support effect was voided by opponent jamming
  faceDown: boolean; // Server-controlled: true = show as face-down card back until revealed
}

/**
 * Player battle state interface
 * Shared between server and client implementations
 */
export interface IPlayerBattleState {
  name: string;
  deckName: string;
  phase: string | null;
  winCount: number;

  // Active Digimon state (display data)
  activeDigimon: IActiveDigimonValue;

  // Support card state (display data)
  supportCard: ISupportCardValue;

  // DP state
  dpTotal: number;
  dpCount: number;
  dpTopCardId: string | null; // Card no (string)

  // Deck state
  deckCount: number;

  // Trash state
  trashCount: number;
  trashTopCardId: string | null; // Card no (string)

  // Turn state
  isTurn: boolean;
  isIdle: boolean;

  // Hand cards (slot number -> card data)
  handCards: Record<number, IHandCardValue>;
}

/**
 * Full battle state with both players
 */
export interface IBattleState {
  p1: IPlayerBattleState;
  p2: IPlayerBattleState;
}

/**
 * MessagePack-optimized format for serialization
 * Uses shorter property names to reduce bandwidth
 */
export interface IPlayerStatePackedFormat {
  n: string; // name
  dn: string; // deckName
  ph: string | null; // phase
  wc: number; // winCount

  // Active Digimon (prefixed with 'a')
  an: string; // active.name
  al: string; // active.level
  aid: string | null; // active.cardId
  ahp: number; // active.hp
  acp: number; // active.cPower
  aca: string | null; // active.cAttack
  atp: number; // active.tPower
  ata: string | null; // active.tAttack
  axp: number; // active.xPower
  axa: string | null; // active.xAttack
  axe: string | null; // active.xEffect
  axes: string; // active.xEffectScript
  axespd: number; // active.xEffectSpeed
  axej: boolean; // active.xEffectIsJamming
  axeca: boolean; // active.xEffectChangesAttack
  aa: null | "c" | "t" | "x"; // active.attack
  as: Specialty | null; // active.specialty
  ap: null | "half" | "quatre"; // active.penalty
  abcp: number; // active.baseCPower
  abtp: number; // active.baseTPower
  abxp: number; // active.baseXPower
  abhp: number; // active.baseHp
  abs: Specialty | null; // active.baseSpecialty
  acnt: ("c" | "t" | "x")[]; // active.countering
  arv: number; // active.reviving
  afa: boolean; // active.firstAttack
  acr: boolean; // active.crashing
  aab: boolean; // active.absorbing
  ajm: boolean; // active.jamming

  // Support card (prefixed with 's')
  sid: string | null; // support.cardId
  sn: string | null; // support.cardName
  se: string | null; // support.effect
  ses: string; // support.effectScript
  sespd: number; // support.effectSpeed
  sej: boolean; // support.effectIsJamming
  seca: boolean; // support.effectChangesAttack
  sv: boolean; // support.voided
  sfd: boolean; // support.faceDown

  // DP state
  dpt: number; // dpTotal
  dpc: number; // dpCount
  dpid: string | null; // dpTopCardId

  // Deck state
  dc: number; // deckCount

  // Trash state
  tc: number; // trashCount
  tid: string | null; // trashTopCardId

  // Turn state
  it: boolean; // isTurn
  ii: boolean; // isIdle

  // Hand cards
  hc: Record<number, {
    i: string; // id
    n: string; // name
    l: string; // level
    t: string; // type
    s?: string; // specialty
    h?: number; // hp
    c?: number; // cPow
    tp?: number; // tPow
    x?: number; // xPow
    xe?: string; // xEffect
    su?: string; // support
    db?: number; // dpb
    dr?: number; // dpr
  }>;
}

/**
 * Full packed battle state
 */
export interface IBattleStatePackedFormat {
  p1: IPlayerStatePackedFormat;
  p2: IPlayerStatePackedFormat;
}
