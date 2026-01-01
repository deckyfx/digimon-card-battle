/**
 * HandCardValue - Immutable value object for hand card display data
 *
 * Represents card information sent to client for UI rendering.
 * Includes all necessary data for displaying card details in hand.
 */
import type { IHandCardValue } from "../interfaces";
import type { masterCards } from "../../../db/schema";

type CardData = typeof masterCards.$inferSelect;

/**
 * Immutable hand card value object
 */
export class HandCardValue implements IHandCardValue {
  readonly id: string; // Card no (string)
  readonly name: string;
  readonly level: string;
  readonly type: string;
  readonly specialty?: string;
  readonly hp?: number;
  readonly cPow?: number;
  readonly tPow?: number;
  readonly xPow?: number;
  readonly xEffect?: string;
  readonly support?: string;
  readonly dpb?: number;
  readonly dpr?: number;

  private constructor(data: IHandCardValue) {
    this.id = data.id;
    this.name = data.name;
    this.level = data.level;
    this.type = data.type;
    this.specialty = data.specialty;
    this.hp = data.hp;
    this.cPow = data.cPow;
    this.tPow = data.tPow;
    this.xPow = data.xPow;
    this.xEffect = data.xEffect;
    this.support = data.support;
    this.dpb = data.dpb;
    this.dpr = data.dpr;
  }

  /**
   * Create HandCardValue from database card data
   */
  static fromCardData(card: CardData): HandCardValue {
    return new HandCardValue({
      id: card.number, // Card no (string)
      name: card.name,
      level: card.level || "",
      type: card.type,
      specialty: card.specialty,
      hp: card.hp,
      cPow: card.cPow,
      tPow: card.tPow,
      xPow: card.xPow,
      xEffect: card.xEffect,
      support: card.support,
      dpb: card.dpb,
      dpr: card.dpr,
    });
  }

  /**
   * Convert to plain object for serialization
   */
  toJSON(): IHandCardValue {
    return {
      id: this.id,
      name: this.name,
      level: this.level,
      type: this.type,
      specialty: this.specialty,
      hp: this.hp,
      cPow: this.cPow,
      tPow: this.tPow,
      xPow: this.xPow,
      xEffect: this.xEffect,
      support: this.support,
      dpb: this.dpb,
      dpr: this.dpr,
    };
  }

  /**
   * Convert to packed format for MessagePack
   */
  toPacked(): {
    i: string;
    n: string;
    l: string;
    t: string;
    s?: string;
    h?: number;
    c?: number;
    tp?: number;
    x?: number;
    xe?: string;
    su?: string;
    db?: number;
    dr?: number;
  } {
    return {
      i: this.id,
      n: this.name,
      l: this.level,
      t: this.type,
      ...(this.specialty && { s: this.specialty }),
      ...(this.hp !== undefined && { h: this.hp }),
      ...(this.cPow !== undefined && { c: this.cPow }),
      ...(this.tPow !== undefined && { tp: this.tPow }),
      ...(this.xPow !== undefined && { x: this.xPow }),
      ...(this.xEffect && { xe: this.xEffect }),
      ...(this.support && { su: this.support }),
      ...(this.dpb !== undefined && { db: this.dpb }),
      ...(this.dpr !== undefined && { dr: this.dpr }),
    };
  }
}
