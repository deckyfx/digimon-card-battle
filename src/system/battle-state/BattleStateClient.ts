/**
 * BattleStateClient - Client-side battle state management
 *
 * Deserializes MessagePack-encoded battle state from server.
 * Provides read-only access to battle data for UI rendering.
 */
import { decode } from "@msgpack/msgpack";
import type {
  IBattleState,
  IPlayerBattleState,
  IBattleStatePackedFormat,
  IPlayerStatePackedFormat,
  IActiveDigimonValue,
  ISupportCardValue,
  IHandCardValue,
} from "./interfaces";
import type { Specialty } from "../types";

/**
 * Client-side player battle state (read-only)
 */
export class PlayerBattleStateClient implements IPlayerBattleState {
  readonly name: string;
  readonly deckName: string;
  readonly phase: string | null;
  readonly winCount: number;

  // Active Digimon state (display data)
  readonly activeDigimon: IActiveDigimonValue;

  // Support card state (display data)
  readonly supportCard: ISupportCardValue;

  // DP state
  readonly dpTotal: number;
  readonly dpCount: number;
  readonly dpTopCardId: string | null;

  // Deck state
  readonly deckCount: number;

  // Trash state
  readonly trashCount: number;
  readonly trashTopCardId: string | null;

  // Turn state
  readonly isTurn: boolean;
  readonly isIdle: boolean;

  // Hand cards (slot number -> card data)
  readonly handCards: Record<number, IHandCardValue>;

  constructor(data: IPlayerBattleState) {
    this.name = data.name;
    this.deckName = data.deckName;
    this.phase = data.phase;
    this.winCount = data.winCount;
    this.activeDigimon = data.activeDigimon;
    this.supportCard = data.supportCard;
    this.dpTotal = data.dpTotal;
    this.dpCount = data.dpCount;
    this.dpTopCardId = data.dpTopCardId;
    this.deckCount = data.deckCount;
    this.trashCount = data.trashCount;
    this.trashTopCardId = data.trashTopCardId;
    this.isTurn = data.isTurn;
    this.isIdle = data.isIdle;
    this.handCards = data.handCards;
  }

  /**
   * Unpack MessagePack-encoded player state
   */
  static fromPacked(packed: IPlayerStatePackedFormat): PlayerBattleStateClient {
    // Unpack hand cards from packed format
    const handCards: Record<number, IHandCardValue> = {};

    // Check if hand cards exist before unpacking
    // MessagePack may encode empty objects as arrays
    if (packed.hc) {
      // If hc is an array (empty object from MessagePack), convert to empty object
      const hcData = Array.isArray(packed.hc) ? {} : packed.hc;

      if (typeof hcData === 'object') {
        for (const [slot, card] of Object.entries(hcData)) {
          handCards[Number(slot)] = {
            id: card.i,
            name: card.n,
            level: card.l,
            type: card.t,
            ...(card.s && { specialty: card.s }),
            ...(card.h !== undefined && { hp: card.h }),
            ...(card.c !== undefined && { cPow: card.c }),
            ...(card.tp !== undefined && { tPow: card.tp }),
            ...(card.x !== undefined && { xPow: card.x }),
            ...(card.xe && { xEffect: card.xe }),
            ...(card.su && { support: card.su }),
            ...(card.db !== undefined && { dpb: card.db }),
            ...(card.dr !== undefined && { dpr: card.dr }),
          };
        }
      }
    }

    return new PlayerBattleStateClient({
      name: packed.n,
      deckName: packed.dn,
      phase: packed.ph,
      winCount: packed.wc,
      activeDigimon: {
        name: packed.an,
        level: packed.al,
        cardId: packed.aid,
        hp: packed.ahp,
        cPower: packed.acp,
        cAttack: packed.aca,
        tPower: packed.atp,
        tAttack: packed.ata,
        xPower: packed.axp,
        xAttack: packed.axa,
        xEffect: packed.axe,
        xEffectScript: packed.axes,
        xEffectSpeed: packed.axespd,
        xEffectIsJamming: packed.axej,
        xEffectChangesAttack: packed.axeca,
        attack: packed.aa,
        specialty: packed.as,
        penalty: packed.ap,
        baseCPower: packed.abcp,
        baseTPower: packed.abtp,
        baseXPower: packed.abxp,
        baseHp: packed.abhp,
        baseSpecialty: packed.abs,
        countering: packed.acnt,
        reviving: packed.arv,
        firstAttack: packed.afa,
        crashing: packed.acr,
        absorbing: packed.aab,
        jamming: packed.ajm,
      },
      supportCard: {
        cardId: packed.sid,
        cardName: packed.sn,
        effect: packed.se,
        effectScript: packed.ses,
        effectSpeed: packed.sespd,
        effectIsJamming: packed.sej,
        effectChangesAttack: packed.seca,
        voided: packed.sv,
        faceDown: packed.sfd,
      },
      dpTotal: packed.dpt,
      dpCount: packed.dpc,
      dpTopCardId: packed.dpid,
      deckCount: packed.dc,
      trashCount: packed.tc,
      trashTopCardId: packed.tid,
      isTurn: packed.it,
      isIdle: packed.ii,
      handCards,
    });
  }
}

/**
 * Client-side battle state (read-only)
 */
export class BattleStateClient implements IBattleState {
  readonly p1: PlayerBattleStateClient;
  readonly p2: PlayerBattleStateClient;

  constructor(p1: PlayerBattleStateClient, p2: PlayerBattleStateClient) {
    this.p1 = p1;
    this.p2 = p2;
  }

  /**
   * Deserialize MessagePack-encoded battle state
   * @param base64Data - Base64-encoded MessagePack data from server
   */
  static deserialize(base64Data: string): BattleStateClient {
    try {
      // Decode base64 to binary (cross-platform: Node.js and browser)
      let binary: Uint8Array;

      if (typeof Buffer !== 'undefined') {
        // Node.js/Bun environment
        binary = Buffer.from(base64Data, 'base64');
      } else {
        // Browser environment - use atob()
        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        binary = bytes;
      }

      // Decode MessagePack
      const packed = decode(binary) as IBattleStatePackedFormat;

      // Validate packed data structure
      if (!packed || typeof packed !== 'object') {
        throw new Error('Invalid packed data: not an object');
      }

      if (!packed.p1 || !packed.p2) {
        throw new Error('Invalid packed data: missing player data');
      }

      // Unpack both player states
      const p1 = PlayerBattleStateClient.fromPacked(packed.p1);
      const p2 = PlayerBattleStateClient.fromPacked(packed.p2);

      return new BattleStateClient(p1, p2);
    } catch (error) {
      console.error('Failed to deserialize battle state:', error instanceof Error ? error.message : String(error));
      throw new Error(`Failed to deserialize battle state: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get player state by player ID
   */
  getPlayer(playerId: "p1" | "p2"): PlayerBattleStateClient {
    return playerId === "p1" ? this.p1 : this.p2;
  }
}
