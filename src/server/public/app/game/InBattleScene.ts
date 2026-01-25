import Phaser from "phaser";
import type { BattleWebSocket } from "./BattleWebSocket";
import { SHOW_FPS_COUNTER } from "./config";
import { FPSCounter } from "./objects/FPSCounter";
import { BattleBoard } from "./objects/BattleBoard";
import type { GameDataFromAPI, GameData } from "./objects/BattleBoardTypes";
import { CardInfo } from "./objects/CardInfo";
import { cardData } from "./loaders/cardDataLoader";
import type { PlayerPartnerWithDetails } from "@dbstore/PlayerPartnerStore";
import type { InBattleCardInterface } from "@game/types";
import type { InBattleCardType } from "@game/InBattleCard";
import { InBattleCard } from "@game/InBattleCard";
import { PlayerCards } from "@game/PlayerCards";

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
): InBattleCardType | undefined {
  const baseCard = cardData.getCard(cardNumber);
  if (!baseCard) {
    console.warn(`[InBattleScene] Card not found in cardData: ${cardNumber}`);
    return undefined;
  }

  // Check if this card ID matches any partner
  for (const partner of partners) {
    // Check if this is the partner's base card
    if (partner.cardId === cardNumber) {
      // Create new InBattleCard with partner-corrected stats
      const correctedCard = new InBattleCard({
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
      });
      return correctedCard;
    }

    // Check if this is the partner's active armor card
    if (partner.activeArmor && partner.activeArmor === cardNumber) {
      // Create new InBattleCard with partner-corrected stats
      const correctedCard = new InBattleCard({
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
      });
      return correctedCard;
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
): InBattleCardType[] {
  return deckCardIds
    .map((cardId) => resolveCardData(cardId, partners))
    .filter((card): card is InBattleCardType => card !== undefined);
}

/**
 * Apply partner corrections to InBattleCard while preserving uniqueId
 *
 * @param inBattleCard - Card with uniqueId from server
 * @param partners - Player's partners with calculated stats
 * @returns Card with partner corrections applied and uniqueId preserved
 */
function applyPartnerCorrectionsToInBattleCard(
  inBattleCard: InBattleCardInterface,
  partners: PlayerPartnerWithDetails[],
): InBattleCardType {
  // Apply partner corrections using the base card data
  const correctedCard = resolveCardData(inBattleCard.number, partners);

  if (!correctedCard) {
    // If card not found, create from interface
    console.warn(
      `[InBattleScene] Could not apply corrections to card: ${inBattleCard.number}`,
    );
    return new InBattleCard(inBattleCard);
  }

  // Create new card with corrected stats and original uniqueId, position, owner
  const finalCard = new InBattleCard(
    correctedCard,
    inBattleCard.uniqueId,
    inBattleCard.position,
    inBattleCard.owner,
  );
  return finalCard;
}

/**
 * Transform InBattleCard deck to deck with partner corrections applied
 * Preserves uniqueId on each card
 */
function transformInBattleDeckWithCorrections(
  inBattleDeck: InBattleCardInterface[],
  partners: PlayerPartnerWithDetails[],
): InBattleCardType[] {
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
            data.player1Cards,
            data.player2Id,
            data.player2Cards,
          );
        },
        onInBattleWaiting: (message) => {
          // Waiting for opponent
        },
        onCardDrawn: (data) => {
          // Pass to BattleBoard for animation
          this.battleBoard?.queueCardDraw(data);
        },
        onMulliganPrompt: (data) => {
          // Pass to BattleBoard to queue prompt after draw animations
          this.battleBoard?.queueMulliganPrompt(data);
        },
        onCardDiscarded: (data) => {
          // Pass to BattleBoard for discard animation
          this.battleBoard?.queueCardDiscard(data);
        },
        onSelectActiveDigimon: (data) => {
          // Queue to BattleBoard to show badge selection after animations complete
          this.battleBoard?.queueSelectActiveDigimon(data);
        },
        onOpponentSelectingDigimon: (data) => {
          // Update BattleBoard to show opponent is selecting
          this.battleBoard?.handleOpponentSelectingDigimon(data);
        },
        onSetDigimon: (data) => {
          // Pass to BattleBoard to animate card movement and show confirmation dialog
          this.battleBoard?.handleSetDigimon(data);
        },
        onCardMoved: (data) => {
          // Queue opponent card movement through animation system
          this.battleBoard?.queueOpponentCardMove(data);
        },
        // Digivolve Phase handlers
        onSelectDPPrompt: (data) => {
          this.battleBoard?.handleSelectDPPrompt(data);
        },
        onDPSelectionWaiting: (data) => {
          this.battleBoard?.handleDPSelectionWaiting(data);
        },
        onDPCardPlaced: (data) => {
          this.battleBoard?.queueDPCardPlaced(data);
        },
        onDigivolveOptionPrompt: (data) => {
          this.battleBoard?.handleDigivolveOptionPrompt(data);
        },
        onDigivolveOptionWaiting: (data) => {
          this.battleBoard?.handleDigivolveOptionWaiting(data);
        },
        onSupportCardPlaced: (data) => {
          this.battleBoard?.handleSupportCardPlaced(data);
        },
        onSupportCardNotApplicable: (data) => {
          this.battleBoard?.handleSupportCardNotApplicable(data);
        },
        onSelectDigivolveDigimonPrompt: (data) => {
          this.battleBoard?.handleSelectDigivolveDigimonPrompt(data);
        },
        onDigivolveDigimonWaiting: (data) => {
          this.battleBoard?.handleDigivolveDigimonWaiting(data);
        },
        onDigimonDigivolved: (data) => {
          this.battleBoard?.handleDigimonDigivolved(data);
        },
        onDigivolvePhaseComplete: (data) => {
          this.battleBoard?.handleDigivolvePhaseComplete(data);
        },
        onTurnSwitchNotification: (data) => {
          this.battleBoard?.queueTurnSwitchNotification(data);
        },
        onTurnSwitch: (data) => {
          this.battleBoard?.handleTurnSwitch(data);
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
            cards: new PlayerCards(),
          },
          opponent: {
            ...gameDataFromAPI.opponent,
            cards: new PlayerCards(),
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
    // Transform card IDs to full InBattleCard objects with partner corrections applied
    const myDeck = transformDeckWithPartnerCorrections(
      playerDeckCardIds,
      gameDataFromAPI.me.partners,
    ).map((card, index) => {
      const newCard = new InBattleCard(card, `temp_me_${index}`, "deck", "me");
      return newCard;
    });

    const opponentDeck = transformDeckWithPartnerCorrections(
      opponentDeckCardIds,
      gameDataFromAPI.opponent.partners,
    ).map((card, index) => {
      const newCard = new InBattleCard(
        card,
        `temp_opp_${index}`,
        "deck",
        "opponent",
      );
      return newCard;
    });

    // Create PlayerCards instances
    const myCards = new PlayerCards();
    myCards.cards = myDeck;

    const opponentCards = new PlayerCards();
    opponentCards.cards = opponentDeck;

    const transformedGameData: GameData = {
      roomId: gameDataFromAPI.roomId,
      me: {
        ...gameDataFromAPI.me,
        cards: myCards,
      },
      opponent: {
        ...gameDataFromAPI.opponent,
        cards: opponentCards,
      },
    };

    this.battleBoard!.setGameData(transformedGameData);
  }

  handleServerMessage(message: any) {
    switch (message.type) {
      case "game_state_init":
        this.handleGameStateInit(
          message.player1Id,
          message.player1Cards,
          message.player2Id,
          message.player2Cards,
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
   * Receives shuffled decks as plain objects from WebSocket and converts to class instances
   *
   * @param player1Id - Player 1's ID
   * @param player1Cards - Player 1's shuffled cards (plain objects from WebSocket)
   * @param player2Id - Player 2's ID
   * @param player2Cards - Player 2's shuffled cards (plain objects from WebSocket)
   */
  handleGameStateInit(
    player1Id: string,
    player1Cards: any[],
    player2Id: string,
    player2Cards: any[],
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
    const myDeckPlain = iAmPlayer1 ? player1Cards : player2Cards;
    const opponentDeckPlain = iAmPlayer1 ? player2Cards : player1Cards;
    const myPartners = gameDataFromAPI.me.partners;
    const opponentPartners = gameDataFromAPI.opponent.partners;

    // Convert plain objects from WebSocket to InBattleCard instances
    // Set correct owner based on which player's deck it is
    const myDeck: InBattleCardInterface[] = myDeckPlain.map((plainCard) => ({
      ...plainCard,
      uniqueId: plainCard.uniqueId,
      position: plainCard.position,
      owner: "me", // Always "me" for my cards
      isDigimon: plainCard.isDigimon,
      isOption: plainCard.isOption,
    }));

    const opponentDeck: InBattleCardInterface[] = opponentDeckPlain.map(
      (plainCard) => ({
        ...plainCard,
        uniqueId: plainCard.uniqueId,
        position: plainCard.position,
        owner: "opponent", // Always "opponent" for opponent's cards
        isDigimon: plainCard.isDigimon,
        isOption: plainCard.isOption,
      }),
    );

    // Apply partner corrections to both decks (preserve uniqueId, position, owner)
    const myCorrectedDeck = transformInBattleDeckWithCorrections(
      myDeck,
      myPartners,
    );
    const opponentCorrectedDeck = transformInBattleDeckWithCorrections(
      opponentDeck,
      opponentPartners,
    );

    // Create PlayerCards instances
    const myCards = new PlayerCards();
    myCards.cards = myCorrectedDeck;

    const opponentCards = new PlayerCards();
    opponentCards.cards = opponentCorrectedDeck;

    // Create game data with corrected decks
    const gameData: GameData = {
      roomId: gameDataFromAPI.roomId,
      me: {
        ...gameDataFromAPI.me,
        cards: myCards,
      },
      opponent: {
        ...gameDataFromAPI.opponent,
        cards: opponentCards,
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
    this.fpsCounter?.updateFPS();

    // Update BattleBoard
    this.battleBoard?.updateBoard();

    // Game loop - runs every frame
    // TODO: Update animations, check input, etc.
  }

  shutdown() {
    // Don't close WebSocket - pass it to next scene
  }
}
