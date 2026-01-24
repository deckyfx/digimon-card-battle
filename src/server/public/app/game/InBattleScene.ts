import Phaser from "phaser";
import type { BattleWebSocket } from "./BattleWebSocket";
import { SHOW_FPS_COUNTER } from "./config";
import { FPSCounter } from "./objects/FPSCounter";
import { BattleBoard } from "./objects/BattleBoard";
import type { GameDataFromAPI, GameData } from "./objects/BattleBoardTypes";
import { CardInfo } from "./objects/CardInfo";
import { cardData, type Card } from "./loaders/cardData";
import type { PlayerPartnerWithDetails } from "@dbstore/PlayerPartnerStore";
import type { InBattleCard } from "@src/server/game/types";

/**
 * Resolve card data with partner corrections applied
 *
 * This is the main function for getting card data during battle.
 * If the card is a partner (or partner's armor), it applies stat corrections
 * and effect overrides from calculatedStats.
 *
 * @param cardNumber - Card ID/number to resolve
 * @param partners - Player's partners with calculated stats
 * @returns Full CardData with partner corrections applied, or base card if not a partner
 */
export function resolveCardData(
  cardNumber: string,
  partners: PlayerPartnerWithDetails[],
): Card | undefined {
  const baseCard = cardData.getCard(cardNumber);
  if (!baseCard) {
    console.warn(`[InBattleScene] Card not found in cardData: ${cardNumber}`);
    return undefined;
  }

  // Check if this card ID matches any partner
  for (const partner of partners) {
    // Check if this is the partner's base card
    if (partner.cardId === cardNumber) {
      // Apply calculated stats (includes corrections + overrides)
      return {
        ...baseCard,
        hp: partner.calculatedStats.hp, // Base + correction
        dpr: partner.calculatedStats.dpr, // Base only (never corrected)
        dpb: partner.calculatedStats.dpb, // Base + correction
        cPow: partner.calculatedStats.cPow, // Base + correction
        tPow: partner.calculatedStats.tPow, // Base + correction
        xPow: partner.calculatedStats.xPow, // Base + correction
        xEffect: partner.calculatedStats.xEffect, // Override ?? Base
        xEffectSpeed: partner.calculatedStats.xEffectSpeed, // Override ?? Base
        support: partner.calculatedStats.support, // Override ?? Base
        supportSpeed: partner.calculatedStats.supportSpeed, // Override ?? Base
      };
    }

    // Check if this is the partner's active armor card
    if (partner.activeArmor && partner.activeArmor === cardNumber) {
      // Apply calculated stats (includes corrections + overrides)
      return {
        ...baseCard,
        hp: partner.calculatedStats.hp, // Base + correction
        dpr: partner.calculatedStats.dpr, // Base only (never corrected)
        dpb: partner.calculatedStats.dpb, // Base + correction
        cPow: partner.calculatedStats.cPow, // Base + correction
        tPow: partner.calculatedStats.tPow, // Base + correction
        xPow: partner.calculatedStats.xPow, // Base + correction
        xEffect: partner.calculatedStats.xEffect, // Override ?? Base
        xEffectSpeed: partner.calculatedStats.xEffectSpeed, // Override ?? Base
        support: partner.calculatedStats.support, // Override ?? Base
        supportSpeed: partner.calculatedStats.supportSpeed, // Override ?? Base
      };
    }
  }

  // Not a partner, return base card
  return baseCard;
}

/**
 * Transform deck card IDs to full CardData with partner corrections applied
 * Uses resolveCardData() for each card in the deck
 */
function transformDeckWithPartnerCorrections(
  deckCardIds: string[],
  partners: PlayerPartnerWithDetails[],
): Card[] {
  return deckCardIds
    .map((cardId) => resolveCardData(cardId, partners))
    .filter((card): card is Card => card !== undefined);
}

/**
 * Apply partner corrections to InBattleCard while preserving uniqueId
 *
 * @param inBattleCard - Card with uniqueId from server
 * @param partners - Player's partners with calculated stats
 * @returns Card with partner corrections applied and uniqueId preserved
 */
function applyPartnerCorrectionsToInBattleCard(
  inBattleCard: InBattleCard,
  partners: PlayerPartnerWithDetails[],
): Card & { uniqueId: string } {
  // Apply partner corrections using the base card data
  const correctedCard = resolveCardData(inBattleCard.number, partners);

  if (!correctedCard) {
    // If card not found, return original
    console.warn(
      `[InBattleScene] Could not apply corrections to card: ${inBattleCard.number}`,
    );
    return inBattleCard as Card & { uniqueId: string };
  }

  // Return corrected card with uniqueId preserved
  return {
    ...correctedCard,
    uniqueId: inBattleCard.uniqueId,
  };
}

/**
 * Transform InBattleCard deck to Card deck with partner corrections applied
 * Preserves uniqueId on each card
 */
function transformInBattleDeckWithCorrections(
  inBattleDeck: InBattleCard[],
  partners: PlayerPartnerWithDetails[],
): (Card & { uniqueId: string })[] {
  return inBattleDeck.map((card) =>
    applyPartnerCorrectionsToInBattleCard(card, partners),
  );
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

  init(data: { battleWS: BattleWebSocket; battleStartData?: any }) {
    // Receive WebSocket and battle start data from PreBattleScene
    this.battleWS = data.battleWS;

    // Store battleWS in registry so BattleBoard can send messages
    this.registry.set("battleWS", this.battleWS);

    // Store battle start data in registry for BattleBoard to use
    if (data.battleStartData) {
      this.registry.set("battleStartData", data.battleStartData);
    }

    // Register WebSocket message handler for in-battle events IMMEDIATELY
    // This must be done in init() before create()
    if (this.battleWS) {
      this.battleWS.updateHandlers({
        onGameStateInit: (data) => {
          this.handleGameStateInit(
            data.player1Id,
            data.player1Deck,
            data.player2Id,
            data.player2Deck,
          );
        },
        onInBattleWaiting: (message) => {
          // Waiting for opponent
        },
        onCardDrawn: (data) => {
          // Pass to BattleBoard for animation
          if (this.battleBoard) {
            this.battleBoard.queueCardDraw(data.playerId, data.cardUniqueId, data.handSlot);
          }
        },
        onMulliganPrompt: (data) => {
          // Pass to BattleBoard to queue prompt after draw animations
          if (this.battleBoard) {
            this.battleBoard.queueMulliganPrompt(data.question, data.buttons);
          }
        },
        onCardDiscarded: (data) => {
          // Pass to BattleBoard for discard animation
          if (this.battleBoard) {
            this.battleBoard.queueCardDiscard(data.playerId, data.cardUniqueId, data.handSlot);
          }
        },
        onSelectActiveDigimon: (selectableHandSlots) => {
          // Queue to BattleBoard to show badge selection after animations complete
          if (this.battleBoard) {
            this.battleBoard.queueSelectActiveDigimon(selectableHandSlots);
          }
        },
        onOpponentSelectingDigimon: (opponentName) => {
          // Update BattleBoard to show opponent is selecting
          if (this.battleBoard) {
            this.battleBoard.handleOpponentSelectingDigimon(opponentName);
          }
        },
        onSetDigimon: (data) => {
          // Pass to BattleBoard to animate card movement and show confirmation dialog
          if (this.battleBoard) {
            this.battleBoard.handleSetDigimon(data);
          }
        },
        onCardMoved: (data) => {
          // Pass to BattleBoard to animate opponent card movement
          if (this.battleBoard) {
            this.battleBoard.handleOpponentCardMoved(data);
          }
        },
      });
    } else {
      console.warn("⚠️ InBattleScene: No BattleWebSocket available");
    }
  }

  create() {
    // Fade in from black
    this.cameras.main.fadeIn(500, 0, 0, 0);

    // Create CardInfo for card details display
    this.cardInfo = new CardInfo(
      this,
      CardInfo.TOP_POSITION.x,
      CardInfo.TOP_POSITION.y,
    );

    // Create BattleBoard
    this.battleBoard = new BattleBoard(this, 0, 0);

    // Connect CardInfo to BattleBoard for card hover details
    this.battleBoard.setCardInfo(this.cardInfo);

    // Get game data from registry
    const gameDataFromAPI = this.registry.get("gameData") as
      | GameDataFromAPI
      | undefined;
    if (gameDataFromAPI) {
      // Check if deck data is available
      if (gameDataFromAPI.me.deck && gameDataFromAPI.opponent.deck) {
        // Transform and set game data with decks
        this.setGameDataWithDecks(
          gameDataFromAPI,
          gameDataFromAPI.me.deck,
          gameDataFromAPI.opponent.deck,
        );
      } else {
        // Set game data without deck (BattleGame will send deck via WebSocket)
        const gameDataWithoutDeck: GameData = {
          roomId: gameDataFromAPI.roomId,
          me: {
            ...gameDataFromAPI.me,
            deck: [],
          },
          opponent: {
            ...gameDataFromAPI.opponent,
            deck: [],
          },
        };
        this.battleBoard.setGameData(gameDataWithoutDeck);
      }
    } else {
      console.warn("InBattleScene: No game data found in registry");
    }

    // Add FPS counter if enabled
    if (SHOW_FPS_COUNTER) {
      this.fpsCounter = new FPSCounter(this);
    }

    // Send in-battle ready signal to server
    setTimeout(() => {
      this.battleWS?.sendInBattleReady();
    }, 1000);
  }

  /**
   * Transform and set game data with decks
   * Reusable method that can be called during initialization or when deck data arrives via WebSocket
   *
   * @param gameDataFromAPI - Base game data from API
   * @param playerDeckCardIds - Player's deck card IDs
   * @param opponentDeckCardIds - Opponent's deck card IDs
   */
  setGameDataWithDecks(
    gameDataFromAPI: GameDataFromAPI,
    playerDeckCardIds: string[],
    opponentDeckCardIds: string[],
  ): void {
    // Transform card IDs to full CardData objects with partner corrections applied
    // Add temporary uniqueId for backward compatibility (will be replaced by game_state_init)
    const myDeckWithTempIds = transformDeckWithPartnerCorrections(
      playerDeckCardIds,
      gameDataFromAPI.me.partners,
    ).map((card, index) => ({ ...card, uniqueId: `temp_me_${index}` }));

    const opponentDeckWithTempIds = transformDeckWithPartnerCorrections(
      opponentDeckCardIds,
      gameDataFromAPI.opponent.partners,
    ).map((card, index) => ({ ...card, uniqueId: `temp_opp_${index}` }));

    const transformedGameData: GameData = {
      roomId: gameDataFromAPI.roomId,
      me: {
        ...gameDataFromAPI.me,
        deck: myDeckWithTempIds,
      },
      opponent: {
        ...gameDataFromAPI.opponent,
        deck: opponentDeckWithTempIds,
      },
    };

    this.battleBoard!.setGameData(transformedGameData);
  }

  handleServerMessage(message: any) {
    switch (message.type) {
      case "game_state_init":
        this.handleGameStateInit(
          message.player1Id,
          message.player1Deck,
          message.player2Id,
          message.player2Deck,
        );
        break;

      case "turn_start":
        // TODO: Update UI, enable/disable actions
        break;

      case "card_played":
        // TODO: Animate card play
        break;

      case "attack":
        // TODO: Animate attack
        break;

      case "damage":
        // TODO: Update HP, animate damage
        break;

      case "battle_end":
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

  /**
   * Handle game state initialization from server
   * Receives shuffled decks (InBattleCard[]) and applies partner corrections
   *
   * @param player1Id - Player 1's ID
   * @param player1Deck - Player 1's shuffled deck with uniqueId
   * @param player2Id - Player 2's ID
   * @param player2Deck - Player 2's shuffled deck with uniqueId
   */
  handleGameStateInit(
    player1Id: string,
    player1Deck: InBattleCard[],
    player2Id: string,
    player2Deck: InBattleCard[],
  ): void {
    // Get game data from registry
    const gameDataFromAPI = this.registry.get("gameData") as
      | GameDataFromAPI
      | undefined;
    if (!gameDataFromAPI) {
      console.error("InBattleScene: No game data found in registry!");
      return;
    }

    // Determine which player is "me" by comparing IDs
    const iAmPlayer1 = gameDataFromAPI.me.id === player1Id;

    // Assign decks and partners correctly
    const myDeck = iAmPlayer1 ? player1Deck : player2Deck;
    const opponentDeck = iAmPlayer1 ? player2Deck : player1Deck;
    const myPartners = gameDataFromAPI.me.partners;
    const opponentPartners = gameDataFromAPI.opponent.partners;

    // Apply partner corrections to both decks (preserve uniqueId)
    const myCorrectedDeck = transformInBattleDeckWithCorrections(
      myDeck,
      myPartners,
    );
    const opponentCorrectedDeck = transformInBattleDeckWithCorrections(
      opponentDeck,
      opponentPartners,
    );

    // Create game data with corrected decks
    const gameData: GameData = {
      roomId: gameDataFromAPI.roomId,
      me: {
        ...gameDataFromAPI.me,
        deck: myCorrectedDeck,
      },
      opponent: {
        ...gameDataFromAPI.opponent,
        deck: opponentCorrectedDeck,
      },
    };

    // Set game data on BattleBoard
    this.battleBoard!.setGameData(gameData);
  }

  transitionToPostBattle(battleResult: any) {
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
  }
}
