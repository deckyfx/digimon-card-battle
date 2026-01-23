import Phaser from "phaser";
import type { BattleWebSocket } from "./BattleWebSocket";
import { SHOW_FPS_COUNTER } from "./config";
import { FPSCounter } from "./objects/FPSCounter";
import { BattleBoard, type GameDataFromAPI, type GameData } from "./objects/BattleBoard";
import { CardInfo } from "./objects/CardInfo";
import { cardData, type Card } from "./loaders/cardData";
import type { PlayerPartnerWithDetails } from "@dbstore/PlayerPartnerStore";

/**
 * Apply partner stat corrections and effect overrides to a card
 *
 * Stat Corrections (additions to base stats):
 * - hpCorrection, circlePowerCorrection, trianglePowerCorrection
 * - crossPowerCorrection, dpBonusCorrection
 *
 * Effect Overrides (replacements for base effects):
 * - crossEffectOverride, crossEffectSpeedOverride
 * - supportEffectOverride, supportEffectSpeedOverride
 *
 * Note: partner.calculatedStats already has both corrections and overrides applied
 * by PlayerPartnerStore.calculateStats()
 *
 * @param cardId - Card ID to check
 * @param partners - Player's partners with calculated stats
 * @returns Card with corrections/overrides applied, or base card if not a partner
 */
function applyPartnerCorrections(
  cardId: string,
  partners: PlayerPartnerWithDetails[]
): Card | undefined {
  const baseCard = cardData.getCard(cardId);
  if (!baseCard) {
    return undefined;
  }

  // Check if this card ID matches any partner
  for (const partner of partners) {
    // Check if this is the partner's base card
    if (partner.cardId === cardId) {
      // Apply calculated stats (includes corrections + overrides)
      return {
        ...baseCard,
        hp: partner.calculatedStats.hp,             // Base + correction
        dpr: partner.calculatedStats.dpr,           // Base only (never corrected)
        dpb: partner.calculatedStats.dpb,           // Base + correction
        cPow: partner.calculatedStats.cPow,         // Base + correction
        tPow: partner.calculatedStats.tPow,         // Base + correction
        xPow: partner.calculatedStats.xPow,         // Base + correction
        xEffect: partner.calculatedStats.xEffect,   // Override ?? Base
        xEffectSpeed: partner.calculatedStats.xEffectSpeed,     // Override ?? Base
        support: partner.calculatedStats.support,   // Override ?? Base
        supportSpeed: partner.calculatedStats.supportSpeed,     // Override ?? Base
      };
    }

    // Check if this is the partner's active armor card
    if (partner.activeArmor && partner.activeArmor === cardId) {
      // Apply calculated stats (includes corrections + overrides)
      return {
        ...baseCard,
        hp: partner.calculatedStats.hp,             // Base + correction
        dpr: partner.calculatedStats.dpr,           // Base only (never corrected)
        dpb: partner.calculatedStats.dpb,           // Base + correction
        cPow: partner.calculatedStats.cPow,         // Base + correction
        tPow: partner.calculatedStats.tPow,         // Base + correction
        xPow: partner.calculatedStats.xPow,         // Base + correction
        xEffect: partner.calculatedStats.xEffect,   // Override ?? Base
        xEffectSpeed: partner.calculatedStats.xEffectSpeed,     // Override ?? Base
        support: partner.calculatedStats.support,   // Override ?? Base
        supportSpeed: partner.calculatedStats.supportSpeed,     // Override ?? Base
      };
    }
  }

  // Not a partner, return base card
  return baseCard;
}

/**
 * Transform deck card IDs to full CardData with partner corrections applied
 */
function transformDeckWithPartnerCorrections(
  deckCardIds: string[],
  partners: PlayerPartnerWithDetails[]
): Card[] {
  return deckCardIds
    .map((cardId) => applyPartnerCorrections(cardId, partners))
    .filter((card): card is Card => card !== undefined);
}

/**
 * InBattleScene
 * Main battle gameplay: card plays, attacks, turns
 */
export class InBattleScene extends Phaser.Scene {
  private fpsCounter?: FPSCounter;
  private battleWS: BattleWebSocket | null = null;
  private battleBoard?: BattleBoard;
  private cardInfo?: CardInfo;

  constructor() {
    super({ key: "InBattleScene" });
  }

  init(data: { battleWS: BattleWebSocket }) {
    // Receive WebSocket from PreBattleScene
    this.battleWS = data.battleWS;
    console.log("InBattleScene: Received BattleWebSocket from PreBattleScene");
  }

  create() {
    console.log("InBattleScene: Starting main battle...");

    // Fade in from black
    this.cameras.main.fadeIn(500, 0, 0, 0);

    // Create CardInfo for card details display
    this.cardInfo = new CardInfo(this, CardInfo.TOP_POSITION.x, CardInfo.TOP_POSITION.y);

    // Create BattleBoard
    this.battleBoard = new BattleBoard(this, 0, 0);

    // Connect CardInfo to BattleBoard for card hover details
    this.battleBoard.setCardInfo(this.cardInfo);

    // Get game data from registry and transform it for BattleBoard
    const gameDataFromAPI = this.registry.get("gameData") as GameDataFromAPI | undefined;
    if (gameDataFromAPI) {
      console.log("InBattleScene: Transforming game data (card IDs -> full CardData with partner corrections)");

      // Transform card IDs to full CardData objects with partner corrections applied
      const transformedGameData: GameData = {
        roomId: gameDataFromAPI.roomId,
        me: {
          ...gameDataFromAPI.me,
          deck: transformDeckWithPartnerCorrections(
            gameDataFromAPI.me.deck,
            gameDataFromAPI.me.partners
          ),
        },
        opponent: {
          ...gameDataFromAPI.opponent,
          deck: transformDeckWithPartnerCorrections(
            gameDataFromAPI.opponent.deck,
            gameDataFromAPI.opponent.partners
          ),
        },
      };

      console.log("InBattleScene: Setting transformed game data on BattleBoard");
      console.log(`   Player deck: ${transformedGameData.me.deck.length} cards`);
      console.log(`   Opponent deck: ${transformedGameData.opponent.deck.length} cards`);

      // Log partner corrections applied
      const playerPartnerIds = gameDataFromAPI.me.partners.map(p => p.cardId);
      const playerPartnerCount = transformedGameData.me.deck.filter(card =>
        playerPartnerIds.includes(card.number)
      ).length;
      console.log(`   Player partners with corrections: ${playerPartnerCount}`);

      const opponentPartnerIds = gameDataFromAPI.opponent.partners.map(p => p.cardId);
      const opponentPartnerCount = transformedGameData.opponent.deck.filter(card =>
        opponentPartnerIds.includes(card.number)
      ).length;
      console.log(`   Opponent partners with corrections: ${opponentPartnerCount}`);

      this.battleBoard.setGameData(transformedGameData);
    } else {
      console.warn("InBattleScene: No game data found in registry");
    }

    // Add FPS counter if enabled
    if (SHOW_FPS_COUNTER) {
      this.fpsCounter = new FPSCounter(this);
    }

    console.log("InBattleScene: Battle UI initialized");

    // TODO: Setup WebSocket message handlers for in-battle events
    // The BattleWebSocket class will need methods to update handlers dynamically
    // or we need to handle in-battle messages through the existing handlers
  }


  handleServerMessage(message: any) {
    console.log("InBattleScene received:", message);

    switch (message.type) {
      case "turn_start":
        console.log("🎮 Turn started");
        // TODO: Update UI, enable/disable actions
        break;

      case "card_played":
        console.log("🃏 Card played");
        // TODO: Animate card play
        break;

      case "attack":
        console.log("⚔️ Attack");
        // TODO: Animate attack
        break;

      case "damage":
        console.log("💥 Damage dealt");
        // TODO: Update HP, animate damage
        break;

      case "battle_end":
        console.log("🏁 Battle ended");
        // Transition to PostBattleScene
        this.time.delayedCall(2000, () => {
          this.transitionToPostBattle(message.data);
        });
        break;

      case "error":
        console.error("❌ Server error:", message.message);
        break;
    }
  }

  transitionToPostBattle(battleResult: any) {
    console.log("InBattleScene: Transitioning to PostBattleScene...");

    // Transfer WebSocket and battle result to next scene
    this.scene.start("PostBattleScene", {
      battleWS: this.battleWS,
      result: battleResult,
    });
  }

  override update() {
    // Update FPS counter
    if (this.fpsCounter) {
      this.fpsCounter.updateFPS();
    }

    // Update BattleBoard
    if (this.battleBoard) {
      this.battleBoard.updateBoard();
    }

    // Game loop - runs every frame
    // TODO: Update animations, check input, etc.
  }

  shutdown() {
    // Don't close WebSocket - pass it to next scene
    console.log("InBattleScene: Shutting down...");
  }
}
