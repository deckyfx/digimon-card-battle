import Phaser from "phaser";
import { FONTS } from "../loaders/fontAssets";
import { InBattleCard } from "@game/InBattleCard";
import { Card, type ClientCard } from "./Card";
import { CardInfo } from "./CardInfo";
import { TurnIndicator } from "./TurnIndicator";
import { Dialog9Patch, type DialogOption } from "./Dialog9Patch";
import { BattleBoardEvents } from "../utils/EventEmitter";
import {
  CardOwner,
  type CardOwner as CardOwnerType,
  CardPosition,
  type CardPosition as CardPositionType,
  CardDisplayState,
  type CardDisplayState as CardDisplayStateType,
  AttackType,
  type AttackType as AttackTypeType,
  isInHand,
  isInActive,
  isInDP,
  getHandPosition,
  getActivePosition,
  getDPPosition,
} from "@game/types";
import { CardLevel, CardType } from "@src/types";
import type {
  GameData,
  AnimationEvent,
  SelectActiveDigimonData,
} from "./BattleBoardTypes";
import type {
  CardDrawnMessage,
  CardDiscardedMessage,
  MulliganPromptMessage,
  SelectActiveDigimonMessage,
  OpponentSelectingDigimonMessage,
  SetDigimonMessage,
  CardMovedMessage,
  DPCardPlacedMessage,
  TurnSwitchNotificationMessage,
  TurnSwitchMessage,
  DigivolvePhaseCompleteMessage,
  DigimonDigivolvedMessage,
  DigivolveDigimonWaitingMessage,
  SelectDigivolveDigimonPromptMessage,
  SupportCardNotApplicableMessage,
  DigivolveOptionWaitingMessage,
  SupportCardPlacedMessage,
  DigivolveOptionPromptMessage,
  DPSelectionWaitingMessage,
  SelectDPPromptMessage,
} from "@plugins/websocketBattle";
import { UI_ZONES, getZoneKeyForPosition } from "./BattleBoardZones";
import { BattleBoardPlayersCards } from "./BattleBoardPlayersCards";
import { BattleBoardTextBoxes } from "./BattleBoardTextBoxes";
import { BattleBoardNumberBoxes } from "./BattleBoardNumberBoxes";
import { BattleBoardBackground } from "./BattleBoardBackground";
import { BattleBoardActiveAreas } from "./BattleBoardActiveAreas";
import { BattleBoardWinIndicators } from "./BattleBoardWinIndicators";

/**
 * BattleBoard - Main game board container
 * Manages the rendering and layout of the entire battle board with state-based animations
 */
export class BattleBoard extends Phaser.GameObjects.Container {
  // Board dimensions (16:9 aspect ratio)
  private readonly boardWidth = 1280;
  private readonly boardHeight = 720;

  // Background layers wrapper (manages all 5 layers)
  private background?: BattleBoardBackground;

  // Text boxes wrapper (manages all 6 text displays)
  private textBoxes?: BattleBoardTextBoxes;

  // Number boxes wrapper (manages deck and trash counts)
  private numberBoxes?: BattleBoardNumberBoxes;

  // Active areas wrapper (manages DP total, digimon name, X effect, attack values, DP indicators)
  private activeAreas?: BattleBoardActiveAreas;

  // Win indicators wrapper (manages win count display, 3 indicators per player)
  private winIndicators?: BattleBoardWinIndicators;

  // Board state management
  private playerSupportVisible: boolean = false;
  private opponentSupportVisible: boolean = false;

  // Turn indicator
  private turnIndicator?: TurnIndicator;

  // CardInfo reference for showing card details on hover
  private cardInfo?: CardInfo;

  // Client-side card collections (30 cards each player)
  // Wrapper manages both player and opponent cards
  private playersCards: BattleBoardPlayersCards = new BattleBoardPlayersCards();

  // Animation queue system - prevents animations from overlapping
  private animationQueue: AnimationEvent[] = [];
  private isProcessingQueue: boolean = false;

  // Game state - Data (synced with Zustand)
  private infoTop: string = "Battle Arena";
  private infoBottom: string = "Press Ready to Start";

  // Game data from API (relative perspective: me vs opponent)
  private gameData: GameData | null = null;

  constructor(scene: Phaser.Scene, x: number = 0, y: number = 0) {
    super(scene, x, y);

    this.initializeBoard();
    this.setupEventListeners();

    // Add to scene's display list
    scene.add.existing(this as Phaser.GameObjects.GameObject);
  }

  /**
   * Set up EventBus listeners for card interactions
   */
  private setupEventListeners(): void {
    // Listen for card hover events from the EventBus
    BattleBoardEvents.on("card:hovered", (data: { uniqueId: string }) => {
      // Find the card by uniqueId (handles duplicate cards in deck)
      const card = this.playersCards.findCardByUniqueId(data.uniqueId);

      if (card) {
        this.showCardInfoForCard(card);
      } else {
        console.warn(`⚠️ [BattleBoard] Card not found: ${data.uniqueId}`);
      }
    });

    BattleBoardEvents.on("card:unhovered", () => {
      this.hideCardInfo();
    });
  }

  /**
   * Set CardInfo reference for showing card details
   * Called by InBattleScene
   * @param cardInfo - CardInfo object instance
   */
  public setCardInfo(cardInfo: CardInfo): void {
    this.cardInfo = cardInfo;
  }

  /**
   * Set game data (player names, deck names, and initialize decks)
   * Called by InBattleScene
   * @param gameData - Transformed game data with full CardData (not just IDs)
   */
  public setGameData(gameData: GameData): void {
    // Store game data (already has full CardData)
    this.gameData = gameData;

    // Update text boxes if they exist
    if (this.textBoxes) {
      this.textBoxes.me.name.setText(this.gameData.me.name);
      this.textBoxes.me.deckName.setText(`Deck: ${this.gameData.me.deckName}`);
      this.textBoxes.opponent.name.setText(this.gameData.opponent.name);
      this.textBoxes.opponent.deckName.setText(
        `Deck: ${this.gameData.opponent.deckName}`,
      );
    }

    // Deck data will be loaded by BattleGame server-side
    // Client receives deck updates via WebSocket during battle
    if (
      this.gameData.me.cards.cards.length > 0 &&
      this.gameData.opponent.cards.cards.length > 0
    ) {
      // Initialize decks with full CardData
      this.playersCards.initializeCards(
        CardOwner.Me,
        this.gameData.me.cards.cards,
      );
      this.playersCards.initializeCards(
        CardOwner.Opponent,
        this.gameData.opponent.cards.cards,
      );

      // Render card objects on the board
      this.renderPlayerCards();
      this.renderOpponentCards();

      // Update deck count display
      this.updateDeckCountText();
    } else {
      // Initialize empty card collections
      this.playersCards.clear(CardOwner.Me);
      this.playersCards.clear(CardOwner.Opponent);
    }

    // Set initial turn indicator position based on who goes first
    // Get battle start data from registry (contains turn order info)
    const battleStartData = this.scene.registry.get("battleStartData");
    if (battleStartData) {
      // Determine if CardOwner.Me is player1 or player2 by checking IDs
      // gameData structure has me.id and opponent.id
      // battleStartData has player1TurnOrder and player2TurnOrder

      // For now, we can check from the game data which player goes first
      // If player1TurnOrder === TurnOrder.First, then player1 goes first
      // We need to know if CardOwner.Me is player1 or player2

      // Simple approach: check if firstPlayer matches my name
      const myName = this.gameData.me.name;
      const firstPlayer = battleStartData.firstPlayer;

      if (firstPlayer === myName) {
        this.switchTurn(CardOwner.Me);
      } else {
        this.switchTurn(CardOwner.Opponent);
      }
    } else if (this.gameData.me.isTurn) {
      this.switchTurn(CardOwner.Me);
    } else if (this.gameData.opponent.isTurn) {
      this.switchTurn(CardOwner.Opponent);
    }

    // Update turn info with animation
    this.updateTurnInfo();
  }

  /**
   * Show CardInfo for a specific card based on its zone position
   * @param card - ClientCard to display
   */
  private showCardInfoForCard(card: ClientCard): void {
    if (!this.cardInfo) {
      console.warn(`⚠️ [BattleBoard] No cardInfo reference!`);
      return;
    }

    if (!card.cardObject) {
      console.warn(`⚠️ [BattleBoard] No cardObject for ${card.name}!`);
      return;
    }

    // Get the zone key for this card's position
    const zoneKey = getZoneKeyForPosition(card.owner, card.position);

    if (!zoneKey) {
      console.warn(
        `⚠️ [BattleBoard] No zone key found for position: ${card.position}`,
      );
      return;
    }

    const zone = UI_ZONES[zoneKey];
    const cardInfoPosition = zone.cardInfoPosition;

    // Only show if the zone has a valid cardInfoPosition (not "none")
    if (cardInfoPosition === "none") {
      return;
    }

    // Check if card is face up - prevent peeking at face-down cards!
    const isFaceUp = card.cardObject.isFaceUpState();

    if (!isFaceUp) {
      // Face-down card: Show blank data with mystery text for support cards
      const isSupport = card.position === CardPosition.Support;
      const blankCardData = InBattleCard.createBlank(isSupport);
      this.cardInfo.setCardData(blankCardData, cardInfoPosition);
    } else {
      // Face-up card: Show real data
      this.cardInfo.setCardData(card, cardInfoPosition);
    }
  }

  /**
   * Hide CardInfo
   */
  private hideCardInfo(): void {
    if (!this.cardInfo) return;
    this.cardInfo.setDisplayMode("hidden");
  }

  /**
   * Initialize the battle board
   */
  private initializeBoard(): void {
    // Draw background or load board image
    this.createBackground();

    // Create info text displays
    this.createInfoTexts();

    // Create turn indicator
    this.createTurnIndicator();
  }

  /**
   * Render cards for a specific owner based on their current positions
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private renderCards(owner: CardOwner): void {
    const cards = this.playersCards.getCards(owner);

    // Destroy existing card objects
    cards.forEach((clientCard) => {
      if (clientCard.cardObject) {
        clientCard.cardObject.destroy();
        clientCard.cardObject = undefined;
      }
    });

    // Render cards in FORWARD order (from beginning to end)
    // This makes the last card in array render last and appear on top
    for (let i = 0; i < cards.length; i++) {
      const clientCard = cards[i]!;
      const pos = this.playersCards.getCardCoordinateByPosition(
        clientCard.position,
        clientCard.owner,
        this.playerSupportVisible,
        this.opponentSupportVisible,
      );

      // Determine display state based on position
      let displayState: CardDisplayStateType = CardDisplayState.Normal;
      if (
        clientCard.position === CardPosition.Deck ||
        clientCard.position === CardPosition.Trash
      ) {
        displayState = CardDisplayState.Pilled;
      } else if (isInDP(clientCard.position)) {
        displayState = CardDisplayState.Stocked;
      }

      // Determine face up state based on owner and position
      let faceUp: boolean;
      if (owner === CardOwner.Me) {
        // Player cards: face up except deck
        faceUp = clientCard.position !== CardPosition.Deck;
      } else {
        // Opponent cards: face down except trash
        faceUp = clientCard.position === CardPosition.Trash;
      }

      // Create Card object
      const cardObject = new Card(this.scene, pos.x, pos.y, {
        cardData: clientCard,
        displayState,
        faceUp,
        listenToEventBus: false, // Production mode - no event bus
        unique_id: clientCard.uniqueId, // Pass uniqueId for CardInfo integration (handles duplicate cards)
        owner: clientCard.owner, // Pass owner for CardInfo integration
        cardPosition: clientCard.position, // Pass position for CardInfo integration
      });

      // Set depth using systematic depth mapping
      const depth = this.getCardDepth(clientCard.position, owner);
      cardObject.setDepth(depth);

      // Add to container
      this.add(cardObject);

      // Store reference
      clientCard.cardObject = cardObject;
    }
  }

  /**
   * Render player cards based on their current positions
   */
  private renderPlayerCards(): void {
    this.renderCards(CardOwner.Me);
  }

  /**
   * Render opponent cards based on their current positions
   */
  private renderOpponentCards(): void {
    this.renderCards(CardOwner.Opponent);
  }

  /**
   * Animate card draw from deck to hand
   * @param data - Card draw data
   */
  private async animateCardDraw(data: CardDrawnMessage): Promise<void> {
    const { playerId, cardUniqueId, handSlot } = data;

    if (!this.gameData) {
      console.warn("Cannot animate card draw: game data not initialized");
      return;
    }

    // Update phase info
    this.updatePhaseInfo("Drawing Cards");

    // Determine if this is player or opponent based on playerId
    const isPlayer = this.gameData.me.id === playerId;
    const owner: CardOwner = isPlayer ? CardOwner.Me : CardOwner.Opponent;

    // Convert handSlot (1-4) to CardPosition format (hand-0 to hand-3)
    const targetPosition = getHandPosition(handSlot - 1);

    // Use existing drawCardToHandTarget method with cardUniqueId
    this.drawCardToHandTarget(owner, targetPosition, cardUniqueId);

    // Wait for animation to complete (400ms transition)
    return new Promise((resolve) => {
      this.scene.time.delayedCall(450, () => {
        resolve();
      });
    });
  }

  /**
   * Animate card discard from hand to trash
   * @param data - Card discard data
   */
  private async animateCardDiscard(data: CardDiscardedMessage): Promise<void> {
    const { playerId, cardUniqueId, handSlot } = data;

    if (!this.gameData) {
      console.warn("Cannot animate card discard: game data not initialized");
      return;
    }

    // Update phase info
    this.updatePhaseInfo("Discarding Cards");

    // Determine if this is player or opponent based on playerId
    const isPlayer = this.gameData.me.id === playerId;
    const owner: CardOwner = isPlayer ? CardOwner.Me : CardOwner.Opponent;

    // Convert handSlot (1-4) to CardPosition format (hand-0 to hand-3)
    const sourcePosition = getHandPosition(handSlot - 1);

    const card = this.playersCards.getCard(owner, sourcePosition);

    if (!card) {
      console.warn(`⚠️ No card at ${owner} ${sourcePosition}, ignoring`);
      return;
    }

    if (!card.cardObject) {
      console.warn(
        `⚠️ Card at ${owner} ${sourcePosition} has no visual object`,
      );
      return;
    }

    const cardObj = card.cardObject;

    // Update position immediately (before animation)
    card.position = CardPosition.Trash;

    // Get trash pile zone position
    const trashZoneKey =
      owner === CardOwner.Me ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update card depth and rendering order
    const trashCards = this.playersCards.getTrashCards(owner);
    this.updateCardDepth(cardObj, CardPosition.Trash, owner, trashCards.length);

    // Update visual count text immediately
    this.updateDeckCountText();

    // Use Card's transition() method to handle movement, flip, and state change
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Pilled,
      true, // face up
      400, // duration
    );

    // Wait for animation to complete
    return new Promise((resolve) => {
      this.scene.time.delayedCall(450, () => {
        resolve();
      });
    });
  }

  /**
   * Draw a card from deck to specific hand position
   * Moves top deck card (or specific card by uniqueId) to specified hand slot with animation
   * @param owner - CardOwner.Me or CardOwner.Opponent
   * @param target - Target hand position (hand-0, hand-1, hand-2, hand-3)
   * @param cardUniqueId - Optional specific card uniqueId to draw (from server event)
   */
  private drawCardToHandTarget(
    owner: CardOwner,
    target: CardPosition,
    cardUniqueId?: string,
  ): void {
    // Get all cards in deck position using helper method
    const deckCards = this.playersCards.getDeckCards(owner);

    if (deckCards.length === 0) {
      return;
    }

    // Check if target hand slot is empty
    const targetHandCard = this.playersCards.getCard(owner, target);
    if (targetHandCard) {
      return;
    }

    // Find the card to draw - either by uniqueId (from server) or top deck card
    let cardToDraw: ClientCard | undefined;
    if (cardUniqueId) {
      // Server-authoritative: find specific card by uniqueId
      cardToDraw = this.playersCards.getCardByUniqueId(owner, cardUniqueId);
      if (!cardToDraw) {
        console.warn(
          `[BattleBoard] Card ${cardUniqueId} not found in ${owner} deck`,
        );
        return;
      }
    } else {
      // Legacy/local mode: use top deck card (last in array = on top)
      cardToDraw = deckCards[deckCards.length - 1];
    }

    const topCard = cardToDraw;

    if (!topCard) {
      return;
    }

    if (!topCard.cardObject) {
      return;
    }

    const cardObj = topCard.cardObject;

    // Get hand slot index
    const handSlotIndex = parseInt(target.split("-")[1]!);

    // Get target hand zone position
    const handZoneKey =
      owner === CardOwner.Me
        ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
        : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);

    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update card position IMMEDIATELY (before animation)
    topCard.position = target;

    // Update card depth and rendering order
    this.updateCardDepth(cardObj, target, owner);

    // Update store and visual counts immediately
    this.updateDeckCountText();

    // Use Card's transition() method to handle flip, state change, and movement
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Normal, // display state
      true, // face up
      400, // duration
    );
  }

  /**
   * Move a card from a specific source position to DP pile
   * Moves card to DP pile with animation
   * @param owner - CardOwner.Me or CardOwner.Opponent
   * @param source - Source position to move from
   */
  private moveToDPCard(owner: CardOwner, source: CardPosition): void {
    console.log(
      `[DP] moveToDPCard called - owner: ${owner}, source: ${source}`,
    );

    // Find card at source position using helper method
    const card = this.playersCards.getCard(owner, source);

    if (!card) {
      console.log(`[DP] No card found at ${source}`);
      return;
    }

    if (!card.cardObject) {
      console.log(`[DP] Card at ${source} has no cardObject`);
      return;
    }

    const cardObj = card.cardObject;

    // Count current DP cards and assign next sequential slot (dp-0 through dp-7, max 8 cards)
    // This pushes to end of array, so last card renders on top
    const dpCount = this.playersCards.getDPCount(owner);
    console.log(`[DP] Current DP count: ${dpCount}`);

    if (dpCount >= 8) {
      console.log(`[DP] DP pile full (max 8 cards)`);
      return;
    }

    const nextDPSlot = getDPPosition(dpCount);

    // Get DP pile position using getCardPosition (includes support visibility offset)
    const targetPos = this.playersCards.getCardCoordinateByPosition(
      nextDPSlot,
      owner,
      this.playerSupportVisible,
      this.opponentSupportVisible,
    );

    // Update card position IMMEDIATELY (before animation)
    card.position = nextDPSlot;
    console.log(`[DP] Moving card from ${source} to ${nextDPSlot}`);

    // Update card depth and rendering order
    this.updateCardDepth(cardObj, nextDPSlot, owner);

    // Update visual count text immediately
    this.updateDeckCountText();

    // Update DP display (total DP and indicators) - START ANIMATION NOW
    this.updateDPDisplay();

    // Use Card's transition() method - handles state change and movement
    console.log(`[DP] Starting animation to (${targetPos.x}, ${targetPos.y})`);
    cardObj.transition(
      { x: targetPos.x, y: targetPos.y },
      CardDisplayState.Stocked, // Change to stocked state
      undefined, // Keep current face state
      400, // duration
    );
    console.log(`[DP] Animation started`);

    // Wait for animation to complete, then refresh depths
    this.scene.time.delayedCall(450, () => {
      console.log(`[DP] Animation complete, refreshing depths`);
      // Refresh all DP card depths to ensure correct stacking order
      this.refreshDPCardDepths(owner);
    });
  }

  /**
   * Move the top card from DP pile to trash
   * Moves card to trash pile with animation, counts down DP, counts up trash, turns off indicator
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private moveDPToTrash(owner: CardOwner): void {
    // Find the top card in DP pile (highest index: dp-7, dp-6, ..., dp-0)
    let topDPCard: ClientCard | null = null;
    for (let i = 7; i >= 0; i--) {
      const dpPos = getDPPosition(i);
      const card = this.playersCards.getCard(owner, dpPos);
      if (card) {
        topDPCard = card;
        break;
      }
    }

    if (!topDPCard) {
      return;
    }

    if (!topDPCard.cardObject) {
      return;
    }

    const cardObj = topDPCard.cardObject;

    // Get trash pile zone position
    const trashZoneKey =
      owner === CardOwner.Me ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position IMMEDIATELY
    topDPCard.position = CardPosition.Trash;

    // Update card depth and rendering order
    const trashCards = this.playersCards.getTrashCards(owner);
    this.updateCardDepth(cardObj, CardPosition.Trash, owner, trashCards.length);

    // Update visual counts and DP display immediately
    this.updateDeckCountText();
    this.updateDPDisplay();

    // Use Card's transition() method - handles flip, state change, and movement
    // Trash cards are always face up and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Pilled, // Trash cards use pilled state
      true, // Trash cards are face up
      400, // duration
    );
  }

  /**
   * Move the top card from trash to deck
   * Moves card to deck pile with animation, counts down trash, counts up deck
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private moveTrashToDeck(owner: CardOwner): void {
    // Find top card in trash position (last in array = on top)
    const trashCards = this.playersCards.getTrashCards(owner);
    const trashCard = trashCards[trashCards.length - 1];

    if (!trashCard) {
      return;
    }

    if (!trashCard.cardObject) {
      return;
    }

    const cardObj = trashCard.cardObject;

    // Get deck pile zone position
    const deckZoneKey =
      owner === CardOwner.Me ? "PLAYER_DECK_PILE" : "OPPONENT_DECK_PILE";
    const deckZone = UI_ZONES[deckZoneKey];
    const targetX = deckZone.x + deckZone.width / 2;
    const targetY = deckZone.y + deckZone.height / 2;

    // Update position immediately
    trashCard.position = CardPosition.Deck;

    // Update card depth and rendering order
    const deckCards = this.playersCards.getDeckCards(owner);
    this.updateCardDepth(cardObj, CardPosition.Deck, owner, deckCards.length);

    // Update visual counts immediately
    this.updateDeckCountText();

    // Use Card's transition() method - handles flip, state change, and movement
    // Deck cards are face down and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Pilled, // Deck cards use pilled state
      false, // Deck cards are face down
      400, // duration
    );
  }

  /**
   * Move the top card from deck to trash
   * Moves card to trash pile with animation, counts down deck, counts up trash
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private moveDeckToTrash(owner: CardOwner): void {
    // Find top card in deck position (last in array = on top)
    const deckCards = this.playersCards.getDeckCards(owner);
    const deckCard = deckCards[deckCards.length - 1];

    if (!deckCard) {
      return;
    }

    if (!deckCard.cardObject) {
      return;
    }

    const cardObj = deckCard.cardObject;

    // Get trash pile zone position
    const trashZoneKey =
      owner === CardOwner.Me ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position immediately
    deckCard.position = CardPosition.Trash;

    // Update card depth and rendering order
    const trashCards = this.playersCards.getTrashCards(owner);
    this.updateCardDepth(cardObj, CardPosition.Trash, owner, trashCards.length);

    // Update visual counts immediately
    this.updateDeckCountText();

    // Use Card's transition() method - handles flip, state change, and movement
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Pilled, // Trash cards use pilled state
      true, // Trash cards are face up
      400, // duration
    );
  }

  /**
   * Move the top DP card to hand (cycle on click)
   * Finds first empty hand slot and moves the top DP card there
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private moveDPToHand(owner: CardOwner): void {
    // Find the top card in DP pile (highest index: dp-7, dp-6, ..., dp-0)
    let topDPCard: ClientCard | null = null;
    for (let i = 7; i >= 0; i--) {
      const dpPos = getDPPosition(i);
      const card = this.playersCards.getCard(owner, dpPos);
      if (card) {
        topDPCard = card;
        break;
      }
    }

    if (!topDPCard) {
      return;
    }

    // Find first empty hand slot
    let emptyHandSlot: CardPosition | null = null;
    for (let i = 0; i < 7; i++) {
      const handPos = getHandPosition(i);
      if (!this.playersCards.getCard(owner, handPos)) {
        emptyHandSlot = handPos;
        break;
      }
    }

    if (!emptyHandSlot) {
      return;
    }

    if (!topDPCard.cardObject) {
      return;
    }

    // Double-check that the target hand slot is actually empty
    const targetHandCard = this.playersCards.getCard(owner, emptyHandSlot);
    if (targetHandCard) {
      return;
    }

    const cardObj = topDPCard.cardObject;
    const handSlotIndex = parseInt(emptyHandSlot.split("-")[1]!);

    // Get target hand zone position
    const handZoneKey =
      owner === CardOwner.Me
        ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
        : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);
    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update position immediately
    topDPCard.position = emptyHandSlot;

    // Update card depth and rendering order
    this.updateCardDepth(cardObj, emptyHandSlot, owner);

    // Update visual displays
    this.updateDeckCountText();
    this.updateDPDisplay();

    // Use Card's transition() method - handles state change and movement
    // Hand cards use normal state and keep their current face state
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Normal, // Hand cards use normal state
      undefined, // Keep current face state
      400, // duration
    );
  }

  /**
   * Move a card from hand to support position
   * Only works if support is visible for that owner
   * @param owner - CardOwner.Me or CardOwner.Opponent
   * @param source - Hand position
   */
  private moveHandToSupport(owner: CardOwner, source: CardPosition): void {
    // Check if support is visible
    const supportVisible =
      owner === CardOwner.Me
        ? this.playerSupportVisible
        : this.opponentSupportVisible;
    if (!supportVisible) {
      return;
    }

    // Find card at source position
    const card = this.playersCards.getCard(owner, source);

    if (!card) {
      return;
    }

    if (!card.cardObject) {
      return;
    }

    // Check if support slot is already occupied
    const supportCard = this.playersCards.getSupportCard(owner);
    if (supportCard) {
      return;
    }

    const cardObj = card.cardObject;

    // Get support zone position
    const supportZoneKey =
      owner === CardOwner.Me ? "PLAYER_SUPPORT_SLOT" : "OPPONENT_SUPPORT_SLOT";
    const supportZone = UI_ZONES[supportZoneKey];
    const targetX = supportZone.x + supportZone.width / 2;
    const targetY = supportZone.y + supportZone.height / 2;

    // Update position immediately
    card.position = CardPosition.Support;

    // Update card depth and rendering order
    this.updateCardDepth(cardObj, CardPosition.Support, owner);

    // Use Card's transition() method - handles movement
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Normal, // Support cards use normal state
      undefined, // Keep current face state
      400, // duration
    );
  }

  /**
   * Move the top deck card to support position
   * Only works if support is visible for that owner
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private moveDeckToSupport(owner: CardOwner): void {
    // Check if support is visible
    const supportVisible =
      owner === CardOwner.Me
        ? this.playerSupportVisible
        : this.opponentSupportVisible;
    if (!supportVisible) {
      return;
    }

    // Find top card in deck position (last in array = on top)
    const deckCards = this.playersCards.getDeckCards(owner);
    const deckCard = deckCards[deckCards.length - 1];

    if (!deckCard) {
      return;
    }

    if (!deckCard.cardObject) {
      return;
    }

    // Check if support slot is already occupied
    const supportCard = this.playersCards.getSupportCard(owner);
    if (supportCard) {
      return;
    }

    const cardObj = deckCard.cardObject;

    // Get support zone position
    const supportZoneKey =
      owner === CardOwner.Me ? "PLAYER_SUPPORT_SLOT" : "OPPONENT_SUPPORT_SLOT";
    const supportZone = UI_ZONES[supportZoneKey];
    const targetX = supportZone.x + supportZone.width / 2;
    const targetY = supportZone.y + supportZone.height / 2;

    // Update position immediately
    deckCard.position = CardPosition.Support;

    // Update card depth and rendering order
    this.updateCardDepth(cardObj, CardPosition.Support, owner);

    // Update visual counts
    this.updateDeckCountText();

    // Use Card's transition() method - handles state change and movement
    // Support cards use normal state and keep their current face state (no flip)
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Normal, // Support cards use normal state
      undefined, // Keep current face state (no flip)
      400, // duration
    );
  }

  /**
   * Move the support card to trash
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private moveSupportToTrash(owner: CardOwner): void {
    // Find card in support position
    const supportCard = this.playersCards.getSupportCard(owner);

    if (!supportCard) {
      return;
    }

    if (!supportCard.cardObject) {
      return;
    }

    const cardObj = supportCard.cardObject;

    // Get trash pile zone position
    const trashZoneKey =
      owner === CardOwner.Me ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position immediately
    supportCard.position = CardPosition.Trash;

    // Update card depth and rendering order
    const trashCards = this.playersCards.getTrashCards(owner);
    this.updateCardDepth(cardObj, CardPosition.Trash, owner, trashCards.length);

    // Update visual counts
    this.updateDeckCountText();

    // Use Card's transition() method - handles flip, state change, and movement
    // Trash cards are face up and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Pilled, // Trash cards use pilled state
      true, // Trash cards are face up
      400, // duration
    );
  }

  /**
   * Move the support card to hand (cycle on click)
   * Finds first empty hand slot and moves the support card there
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private moveSupportToHand(owner: CardOwner): void {
    // Find card in support position
    const supportCard = this.playersCards.getSupportCard(owner);

    if (!supportCard) {
      return;
    }

    // Find first empty hand slot
    let emptyHandSlot: CardPosition | null = null;
    for (let i = 0; i < 7; i++) {
      const handPos = getHandPosition(i);
      if (!this.playersCards.getCard(owner, handPos)) {
        emptyHandSlot = handPos;
        break;
      }
    }

    if (!emptyHandSlot) {
      return;
    }

    if (!supportCard.cardObject) {
      return;
    }

    // Double-check that the target hand slot is actually empty
    const targetHandCard = this.playersCards.getCard(owner, emptyHandSlot);
    if (targetHandCard) {
      return;
    }

    const cardObj = supportCard.cardObject;
    const handSlotIndex = parseInt(emptyHandSlot.split("-")[1]!);

    // Get target hand zone position
    const handZoneKey =
      owner === CardOwner.Me
        ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
        : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);
    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update position immediately
    supportCard.position = emptyHandSlot;

    // Update card depth and rendering order
    this.updateCardDepth(cardObj, emptyHandSlot, owner);

    // Use Card's transition() method - handles state change and movement
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Normal, // Hand cards use normal state
      undefined, // Keep current face state
      400, // duration
    );
  }

  /**
   * Move the support card to deck
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private moveSupportToDeck(owner: CardOwner): void {
    // Find card in support position
    const supportCard = this.playersCards.getSupportCard(owner);

    if (!supportCard) {
      return;
    }

    if (!supportCard.cardObject) {
      return;
    }

    const cardObj = supportCard.cardObject;

    // Get deck pile zone position
    const deckZoneKey =
      owner === CardOwner.Me ? "PLAYER_DECK_PILE" : "OPPONENT_DECK_PILE";
    const deckZone = UI_ZONES[deckZoneKey];
    const targetX = deckZone.x + deckZone.width / 2;
    const targetY = deckZone.y + deckZone.height / 2;

    // Update position immediately
    supportCard.position = CardPosition.Deck;

    // Update card depth and rendering order
    const deckCards = this.playersCards.getDeckCards(owner);
    this.updateCardDepth(cardObj, CardPosition.Deck, owner, deckCards.length);

    // Update visual counts
    this.updateDeckCountText();

    // Use Card's transition() method - handles flip, state change, and movement
    // Deck cards are face down and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Pilled, // Deck cards use pilled state
      false, // Deck cards are face down
      400, // duration
    );
  }

  /**
   * Move a card from hand to active slot
   * Active slots can hold up to 3 cards (active-0, active-1, active-2)
   * Cards stack horizontally with visual offset
   * @param owner - CardOwner.Me or CardOwner.Opponent
   * @param source - Source hand position (hand-0 through hand-3)
   */
  private moveHandToActive(owner: CardOwner, source: CardPosition): void {
    // Find card at source hand position
    const handCard = this.playersCards.getCard(owner, source);

    if (!handCard) {
      return;
    }

    if (!handCard.cardObject) {
      return;
    }

    // Find first available active slot (active-0, active-1, active-2)
    const activePositions: CardPosition[] = [
      CardPosition.Active0,
      CardPosition.Active1,
      CardPosition.Active2,
    ];
    const emptyActiveSlot = activePositions.find((pos) => {
      return !this.playersCards.getCard(owner, pos);
    });

    if (!emptyActiveSlot) {
      return;
    }

    const cardObj = handCard.cardObject;

    // Calculate stack offset for multiple active cards
    const activeCards = this.playersCards.getActiveCards(owner);

    // Get active card zone position (handles support slide offset and vertical centering)
    const activeArea =
      owner === CardOwner.Me
        ? this.activeAreas!.me
        : this.activeAreas!.opponent;
    const activeZone = activeArea.getActiveCardZone(activeCards.length);

    const newPos = {
      x: activeZone.x, // Base zone x + stack offset
      y: activeZone.y, // Zone already includes vertical centering
    };

    // Update position immediately
    handCard.position = emptyActiveSlot;

    // Update card depth and rendering order
    this.updateCardDepth(cardObj, emptyActiveSlot, owner);

    // Update active digimon info display immediately (text updates before animation)
    this.updateActiveDigimonInfo(owner);

    // Use Card's transition() method - handles movement
    // (transition() will automatically kill any existing tweens)
    // Active cards stay in normal state and keep their current face state
    cardObj.transition(
      { x: newPos.x, y: newPos.y },
      CardDisplayState.Normal, // Active cards use normal state
      undefined, // Keep current face state
      400, // duration
    );
  }

  /**
   * Move active card back to hand
   * Removes card from active slot and places it back in specified hand position
   * Updates card state and groups
   * @param owner - CardOwner.Me or CardOwner.Opponent
   * @param activePosition - Source active position (active-0, active-1, or active-2)
   * @param handPosition - Target hand position (hand-0 through hand-3)
   */
  private moveActiveToHand(
    owner: CardOwner,
    activePosition: CardPosition,
    handPosition: CardPosition,
  ): void {
    // Find card at source active position
    const activeCard = this.playersCards.getCard(owner, activePosition);

    if (!activeCard) {
      return;
    }

    if (!activeCard.cardObject) {
      return;
    }

    const cardObj = activeCard.cardObject;

    // Get hand zone position (center-based)
    const newPos = this.playersCards.getCardCoordinateByPosition(
      handPosition,
      owner,
      this.playerSupportVisible,
      this.opponentSupportVisible,
    );

    // Update position immediately
    activeCard.position = handPosition;

    // Update card depth and rendering order
    this.updateCardDepth(cardObj, handPosition, owner);

    // Hide HP before moving (card is no longer in active position)
    cardObj.setDisplayHP(false);

    // Update active digimon info display immediately (text updates before animation)
    this.updateActiveDigimonInfo(owner);

    // Use Card's transition() method - handles movement
    // (transition() will automatically kill any existing tweens)
    // Hand cards stay in normal state and keep their current face state
    cardObj.transition(
      { x: newPos.x, y: newPos.y },
      CardDisplayState.Normal, // Hand cards use normal state
      undefined, // Keep current face state
      400, // duration
    );
  }

  /**
   * Move the top active card to trash
   * Removes cards from top of stack (active-2, then active-1, then active-0)
   * Flips to face up if face down before moving to trash
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private moveActiveToTrash(owner: CardOwner): void {
    // Find top active card (check from highest to lowest: active-2 → active-1 → active-0)
    let topActiveCard: ClientCard | null = null;
    for (const pos of [
      CardPosition.Active2,
      CardPosition.Active1,
      CardPosition.Active0,
    ] as CardPositionType[]) {
      const card = this.playersCards.getCard(owner, pos);
      if (card) {
        topActiveCard = card;
        break; // Found the top card
      }
    }

    if (!topActiveCard) {
      return;
    }

    if (!topActiveCard.cardObject) {
      return;
    }

    const cardObj = topActiveCard.cardObject;

    // Get trash pile zone position
    const trashZoneKey =
      owner === CardOwner.Me ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position immediately
    topActiveCard.position = CardPosition.Trash;

    // Update card depth and rendering order
    const trashCards = this.playersCards.getTrashCards(owner);
    this.updateCardDepth(cardObj, CardPosition.Trash, owner, trashCards.length);

    // Update visual counts
    this.updateDeckCountText();

    // Update active digimon info display immediately (text updates before animation)
    this.updateActiveDigimonInfo(owner);

    // Use Card's transition() method - handles flip, state change, and movement
    // Trash cards are face up and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      CardDisplayState.Pilled, // Trash cards use pilled state
      true, // Trash cards are face up
      400, // duration
    );
  }

  /**
   * Flip the support card (toggle between face up and face down)
   * Only works if there is a card in the support slot
   * @param owner - CardOwner.Me or CardOwner.Opponent
   */
  private flipSupport(owner: CardOwner): void {
    // Find card in support position
    const supportCard = this.playersCards.getSupportCard(owner);

    if (!supportCard) {
      return;
    }

    if (!supportCard.cardObject) {
      return;
    }

    const cardObj = supportCard.cardObject;

    // Flip the card
    cardObj.flip();
  }

  /**
   * Create board background with layered rendering (5 layers)
   */
  private createBackground(): void {
    this.background = new BattleBoardBackground(this.scene, this);
  }

  /**
   * Create info text displays for the 6 text zones
   */
  private createInfoTexts(): void {
    // Create all text boxes using wrapper class (6 text boxes with hard-coded configs)
    this.textBoxes = new BattleBoardTextBoxes(this.scene, this);

    // Set initial values for info areas
    this.textBoxes.infoTop.setText(this.infoTop);
    this.textBoxes.infoBottom.setText(this.infoBottom);

    // Create deck and trash count number boxes using wrapper class (4 number boxes with hard-coded configs)
    // Both player decks have warning colors enabled (yellow <= 10, red at 0)
    this.numberBoxes = new BattleBoardNumberBoxes(this.scene, this);

    // Create active areas wrapper (manages DP total, digimon name, X effect, attack values, DP indicators)
    this.activeAreas = new BattleBoardActiveAreas(this.scene, this);

    // Create win indicators wrapper (manages win count display, 3 indicators per player)
    this.winIndicators = new BattleBoardWinIndicators(this.scene, this);
  }

  /**
   * Update turn information in the top info box with animation
   * Shows whose turn it is: "{Player Name}'s Turn"
   */
  public updateTurnInfo(): void {
    if (!this.gameData || !this.textBoxes) {
      return;
    }

    const currentPlayer = this.gameData.me.isTurn
      ? this.gameData.me.name
      : this.gameData.opponent.name;

    const turnText = `${currentPlayer}'s Turn`;
    this.infoTop = turnText;
    this.textBoxes.infoTop.setTextAnimated(turnText);
  }

  /**
   * Update phase information in the bottom info box with animation
   * Shows current game phase: "Drawing Cards", "Mulligan", etc.
   * @param phase - Current game phase
   */
  public updatePhaseInfo(phase: string): void {
    if (!this.textBoxes) {
      return;
    }

    this.infoBottom = phase;
    this.textBoxes.infoBottom.setTextAnimated(phase);
  }

  /**
   * Update active digimon name and X effect based on top active card
   * Shows info from active-2 → active-1 → active-0 (top card priority)
   * Also manages HP display: only topmost card shows HP
   */
  private updateActiveDigimonInfo(owner: CardOwner): void {
    // Find top active card (check from highest to lowest: active-2 → active-1 → active-0)
    let topActiveCard: ClientCard | null = null;
    for (const pos of [
      CardPosition.Active2,
      CardPosition.Active1,
      CardPosition.Active0,
    ] as CardPositionType[]) {
      const card = this.playersCards.getCard(owner, pos);
      if (!card) {
        continue;
      }
      topActiveCard = card;
      break; // Found the top card
    }

    // Turn off HP display for ALL active cards first
    for (const pos of [
      CardPosition.Active2,
      CardPosition.Active1,
      CardPosition.Active0,
    ] as CardPositionType[]) {
      const card = this.playersCards.getCard(owner, pos);
      if (!card || !card.cardObject) {
        continue;
      }
      card.cardObject.setDisplayHP(false);
    }

    // Get active area wrapper
    const activeArea =
      owner === CardOwner.Me
        ? this.activeAreas?.me
        : this.activeAreas?.opponent;

    if (topActiveCard && activeArea) {
      // Update with top card's data (all caps)
      activeArea.digimonName.setText((topActiveCard.name || "").toUpperCase());
      activeArea.xEffect.setText((topActiveCard.xEffect || "").toUpperCase());

      // Update attack powers with animation
      this.setAttackPower(owner, AttackType.CIRCLE, topActiveCard.cPow);
      this.setAttackPower(owner, AttackType.TRIANGLE, topActiveCard.tPow);
      this.setAttackPower(owner, AttackType.CROSS, topActiveCard.xPow);

      // Show HP for topmost active card only
      if (topActiveCard.cardObject) {
        // Enable display first (makes it visible), then set HP (animates counting)
        topActiveCard.cardObject.setDisplayHP(true);
        topActiveCard.cardObject.setHP(topActiveCard.hp);
      }
    } else if (activeArea) {
      // No active cards, clear text and reset attack powers
      activeArea.digimonName.setText("");
      activeArea.xEffect.setText("");

      this.setAttackPower(owner, AttackType.CIRCLE, 0);
      this.setAttackPower(owner, AttackType.TRIANGLE, 0);
      this.setAttackPower(owner, AttackType.CROSS, 0);
    }
  }

  /**
   * Set attack power with animated counting
   * @param owner - CardOwner.Me or CardOwner.Opponent
   * @param type - Attack type (CIRCLE, TRIANGLE, or CROSS)
   * @param value - New attack power value
   */
  private setAttackPower(
    owner: CardOwner,
    type: AttackType,
    value: number,
  ): void {
    const activeArea =
      owner === CardOwner.Me
        ? this.activeAreas?.me
        : this.activeAreas?.opponent;
    if (!activeArea) return;

    // Update with animation (500ms duration to match original behavior)
    switch (type) {
      case AttackType.CIRCLE:
        activeArea.attackC.updateValue(value, 500);
        break;
      case AttackType.TRIANGLE:
        activeArea.attackT.updateValue(value, 500);
        break;
      case AttackType.CROSS:
        activeArea.attackX.updateValue(value, 500);
        break;
      default:
        throw new Error(`Invalid AttackType: ${type satisfies never}`);
    }
  }

  get<K extends keyof this>(key: K): this[K] {
    return this[key];
  }

  /**
   * Set HP for top active card (for debug/testing)
   * @param owner - CardOwner.Me or CardOwner.Opponent
   * @param hp - New HP value
   */
  private setActiveHP(owner: CardOwner, hp: number): void {
    // Find top active card (check from highest to lowest: active-2 → active-1 → active-0)
    let topActiveCard: ClientCard | null = null;
    for (const pos of [
      CardPosition.Active2,
      CardPosition.Active1,
      CardPosition.Active0,
    ] as CardPositionType[]) {
      const card = this.playersCards.getCard(owner, pos);
      if (card) {
        topActiveCard = card;
        break; // Found the top card
      }
    }

    if (topActiveCard && topActiveCard.cardObject) {
      topActiveCard.cardObject.setHP(hp);
    }
  }

  /**
   * Calculate depth for a card based on its position
   * Uses systematic depth mapping to ensure correct stacking
   *
   * Depth Ranges:
   * - deck: 1000 + index*10 (1000, 1010, 1020...)
   * - hand: 2000 + slot*10 (2000, 2010, 2020, 2030)
   * - trash: 3000 + order*10 (3000, 3010, 3020...)
   * - dp: 2000 + slot*10 (2000, 2010, ..., 2070)
   * - active: 2000 + slot*10 (2000, 2010, 2020)
   * - support: 2000
   *
   * @param position - Card position
   * @param owner - Card owner
   * @param orderInPile - Order within pile (for trash/deck) or null to auto-calculate
   * @returns Depth value
   */
  private getCardDepth(
    position: CardPosition,
    owner: CardOwner,
    orderInPile?: number,
  ): number {
    switch (position) {
      case CardPosition.Deck: {
        // Deck: 1000 + order*10
        const deckCards = this.playersCards.getDeckCards(owner);
        const order = orderInPile ?? deckCards.length;
        return 1000 + order * 10;
      }

      case CardPosition.Trash: {
        // Trash: 3000 + order*10
        const trashCards = this.playersCards.getTrashCards(owner);
        const order = orderInPile ?? trashCards.length;
        return 3000 + order * 10;
      }

      // Hand: 2000 + slot*10
      case CardPosition.Hand0:
        return 2000;
      case CardPosition.Hand1:
        return 2010;
      case CardPosition.Hand2:
        return 2020;
      case CardPosition.Hand3:
        return 2030;

      // Active: 2000 + slot*10
      case CardPosition.Active0:
        return 2000;
      case CardPosition.Active1:
        return 2010;
      case CardPosition.Active2:
        return 2020;

      // DP: 2000 + slot*10
      case CardPosition.Dp0:
        return 2000;
      case CardPosition.Dp1:
        return 2010;
      case CardPosition.Dp2:
        return 2020;
      case CardPosition.Dp3:
        return 2030;
      case CardPosition.Dp4:
        return 2040;
      case CardPosition.Dp5:
        return 2050;
      case CardPosition.Dp6:
        return 2060;
      case CardPosition.Dp7:
        return 2070;

      // Support: 2000
      case CardPosition.Support:
        return 2000;

      default:
        throw new Error(`Invalid CardPosition: ${position satisfies never}`);
    }
  }

  /**
   * Update card depth and rendering order in container
   * Removes card from container, sets depth, and re-adds to ensure proper rendering order
   * This is required for Phaser 3 Containers where depth alone doesn't update rendering order
   *
   * @param cardObj - Card game object to update
   * @param position - Target card position
   * @param owner - Card owner
   * @param orderInPile - Order within pile (for trash/deck) or undefined to auto-calculate
   */
  private updateCardDepth(
    cardObj: Card,
    position: CardPosition,
    owner: CardOwner,
    orderInPile?: number,
  ): void {
    const depth = this.getCardDepth(position, owner, orderInPile);
    this.remove(cardObj);
    cardObj.setDepth(depth);
    this.add(cardObj);
  }

  /**
   * Update deck and trash count text with color coding
   * Deck Color: >10 white, <10 yellow, 0 red
   * Trash Color: white
   */
  private updateDeckCountText(): void {
    if (!this.numberBoxes) return;

    // Update deck and trash counts with animated counting
    // Warning colors automatically applied for deck counts (yellow <= 10, red at 0)
    // Trash counts use faster animation (100ms) for snappier feedback
    this.numberBoxes.me.deck.updateValue(
      this.playersCards.getDeckCount(CardOwner.Me),
    );
    this.numberBoxes.me.trash.updateValue(
      this.playersCards.getTrashCount(CardOwner.Me),
      100, // Faster animation for trash counter
    );
    this.numberBoxes.opponent.deck.updateValue(
      this.playersCards.getDeckCount(CardOwner.Opponent),
    );
    this.numberBoxes.opponent.trash.updateValue(
      this.playersCards.getTrashCount(CardOwner.Opponent),
      100, // Faster animation for trash counter
    );
  }

  /**
   * Set player win count and update indicators
   * @param winCount - Number of wins (0-3)
   */
  public setPlayerWinCount(winCount: number): void {
    if (this.winIndicators) {
      this.winIndicators.updatePlayerWins(winCount);
    }
  }

  /**
   * Set opponent win count and update indicators
   * @param winCount - Number of wins (0-3)
   */
  public setOpponentWinCount(winCount: number): void {
    if (this.winIndicators) {
      this.winIndicators.updateOpponentWins(winCount);
    }
  }

  /**
   * Refresh DP card depths so they stack correctly
   * With reverse rendering: lower slot number should appear on top
   * Called after any DP pile changes
   */
  private refreshDPCardDepths(owner: CardOwner): void {
    // Get all DP cards and update their depths using systematic mapping
    for (let i = 0; i < 8; i++) {
      const dpPos = getDPPosition(i);
      const card = this.playersCards.getCard(owner, dpPos);
      if (card && card.cardObject) {
        this.updateCardDepth(card.cardObject, dpPos, owner);
      }
    }
  }

  /**
   * Update DP display (total DP points and indicators)
   * Calculates total DP from cards in DP pile (sum of dpb property)
   * Lights up indicators based on number of cards in DP pile (max 8)
   * Animates the DP number counting up or down
   */
  private updateDPDisplay(): void {
    // Calculate player total DP using helper method
    const playerTotalDP = this.playersCards.getDPTotal(CardOwner.Me);
    const playerCardCount = this.playersCards.getDPCount(CardOwner.Me);

    // Update player DP total and indicators using activeAreas wrapper
    if (this.activeAreas?.me) {
      this.activeAreas.me.dpTotal.updateValue(playerTotalDP, 300);
      this.activeAreas.me.updateDPIndicators(playerCardCount);
    }

    // Calculate opponent total DP using helper method
    const opponentTotalDP = this.playersCards.getDPTotal(CardOwner.Opponent);
    const opponentCardCount = this.playersCards.getDPCount(CardOwner.Opponent);

    // Update opponent DP total and indicators using activeAreas wrapper
    if (this.activeAreas?.opponent) {
      this.activeAreas.opponent.dpTotal.updateValue(opponentTotalDP, 300);
      this.activeAreas.opponent.updateDPIndicators(opponentCardCount);
    }
  }

  /**
   * Get board dimensions
   */
  public getDimensions(): { width: number; height: number } {
    return {
      width: this.boardWidth,
      height: this.boardHeight,
    };
  }

  /**
   * Set support visibility for a specific owner
   * Controls background layers and repositions cards
   * @param owner - CardOwner.Me or CardOwner.Opponent
   * @param visible - Whether support should be visible
   * @param duration - Animation duration in ms (default: 400)
   */
  public setSupportVisible(
    owner: CardOwner,
    visible: boolean,
    duration: number = 400,
  ): void {
    const currentVisible =
      owner === CardOwner.Me
        ? this.playerSupportVisible
        : this.opponentSupportVisible;

    if (currentVisible === visible) {
      return;
    }

    // Update visibility state
    if (owner === CardOwner.Me) {
      this.playerSupportVisible = visible;
    } else {
      this.opponentSupportVisible = visible;
    }

    // Update background layers (mask and slide animations)
    if (this.background) {
      this.background.setSupportVisible(owner, visible, duration);
    }

    // Reposition all cards to match new zone positions
    this.repositionViewsDueToSupport(owner, duration);
  }

  /**
   * @deprecated Use setSupportVisible(CardOwner.Me, visible, duration) instead
   */
  public setPlayerSupportVisible(
    visible: boolean,
    duration: number = 400,
  ): void {
    this.setSupportVisible(CardOwner.Me, visible, duration);
  }

  /**
   * @deprecated Use setSupportVisible(CardOwner.Opponent, visible, duration) instead
   */
  public setOpponentSupportVisible(
    visible: boolean,
    duration: number = 400,
  ): void {
    this.setSupportVisible(CardOwner.Opponent, visible, duration);
  }

  /**
   * Reposition all cards for a specific owner to match updated zone positions
   * Used when support visibility changes and zones shift
   * @param owner - CardOwner.Me or CardOwner.Opponent
   * @param duration - Animation duration in ms (default: 400)
   */
  private repositionViewsDueToSupport(
    owner: CardOwner,
    duration: number = 400,
  ): void {
    const cards = this.playersCards.getCards(owner);

    // Reposition cards in affected zones
    cards.forEach((clientCard) => {
      if (!clientCard.cardObject) {
        return; // Skip cards without visual objects
      }

      // Only move cards in DP, active, and support slots (these zones shift when support toggles)
      // Positions: active-0, active-1, active-2, dp-0 through dp-7, support
      const position = clientCard.position;
      const isAffectedPosition =
        isInActive(position) ||
        isInDP(position) ||
        position === CardPosition.Support;

      if (!isAffectedPosition) {
        return;
      }

      // Get new position based on updated zones
      const newPos = this.playersCards.getCardCoordinateByPosition(
        clientCard.position,
        clientCard.owner,
        this.playerSupportVisible,
        this.opponentSupportVisible,
      );

      // Animate card to new position
      this.scene.tweens.add({
        targets: clientCard.cardObject,
        x: newPos.x,
        y: newPos.y,
        duration: duration,
        ease: "Power2",
      });
    });

    // Animate active area UI elements using wrapper (handles all text and indicators)
    const activeArea =
      owner === CardOwner.Me
        ? this.activeAreas?.me
        : this.activeAreas?.opponent;
    const visible =
      owner === CardOwner.Me
        ? this.playerSupportVisible
        : this.opponentSupportVisible;

    if (activeArea) {
      activeArea.setSupportVisible(visible, duration);
    }
  }

  /**
   * Create turn indicator
   * Initializes the turn indicator at the player turn zone
   */
  private createTurnIndicator(): void {
    const playerZone = UI_ZONES.PLAYER_TURN_INDICATOR;
    const centerX = playerZone.x + playerZone.width / 2;
    const centerY = playerZone.y + playerZone.height / 2;

    // Create turn indicator at player position (default)
    this.turnIndicator = new TurnIndicator(this.scene, centerX, centerY);
    this.add(this.turnIndicator);
  }

  /**
   * Switch turn indicator between player and opponent
   * @param turn - Which player's turn it is
   */
  private switchTurn(turn: CardOwner): void {
    if (!this.turnIndicator) {
      console.warn("[BattleBoard] Turn indicator not initialized");
      return;
    }

    // Update game data turn state
    if (this.gameData) {
      this.gameData.me.isTurn = turn === CardOwner.Me;
      this.gameData.opponent.isTurn = turn === CardOwner.Opponent;

      // Update turn info text with animation
      this.updateTurnInfo();
    }

    // Get target zone based on turn
    const targetZone =
      turn === CardOwner.Me
        ? UI_ZONES.PLAYER_TURN_INDICATOR
        : UI_ZONES.OPPONENT_TURN_INDICATOR;

    const targetY = targetZone.y + targetZone.height / 2;

    // Move indicator to new position with tween
    this.turnIndicator.moveTo(targetY, 500);
  }

  /**
   * Update board state
   * Called every frame if needed
   */
  public updateBoard(): void {
    // Process animation queue if not already processing
    if (!this.isProcessingQueue && this.animationQueue.length > 0) {
      this.processNextAnimation();
    }
  }

  // =============================================================================
  // ANIMATION QUEUE SYSTEM
  // =============================================================================

  /**
   * Queue a card draw animation
   * @param data - Card drawn message from WebSocket
   */
  public queueCardDraw(data: CardDrawnMessage): void {
    const event: AnimationEvent = {
      type: "card_drawn",
      data: data,
    };
    this.animationQueue.push(event);
  }

  /**
   * Queue a card discard animation
   * @param data - Card discarded message from WebSocket
   */
  public queueCardDiscard(data: CardDiscardedMessage): void {
    const event: AnimationEvent = {
      type: "card_discarded",
      data: data,
    };
    this.animationQueue.push(event);
  }

  /**
   * Queue a mulligan prompt
   * @param data - Mulligan prompt message from WebSocket
   */
  public queueMulliganPrompt(data: MulliganPromptMessage): void {
    const event: AnimationEvent = {
      type: "mulligan_prompt",
      data: data,
    };
    this.animationQueue.push(event);
  }

  /**
   * Queue select active digimon prompt
   * @param data - Select active digimon message from WebSocket
   */
  public queueSelectActiveDigimon(data: SelectActiveDigimonMessage): void {
    const event: AnimationEvent = {
      type: "select_active_digimon",
      data: data,
    };
    this.animationQueue.push(event);
  }

  /**
   * Queue a DP card placed animation
   */
  public queueDPCardPlaced(data: DPCardPlacedMessage): void {
    const event: AnimationEvent = {
      type: "dp_card_placed",
      data: data,
    };

    this.animationQueue.push(event);
  }

  /**
   * Handle select active digimon from queue (after animations complete)
   * Adds 500ms delay to ensure tweens are fully finished and transform matrix settled
   * @param data - Select active digimon message
   */
  private async handleSelectActiveDigimonQueued(
    data: SelectActiveDigimonMessage,
  ): Promise<void> {
    // Wait 500ms for tweens to fully complete and transform matrix to settle
    await new Promise((resolve) => setTimeout(resolve, 500));
    this.handleSelectActiveDigimon(data.selectableHandSlots);
  }

  /**
   * Process the next animation in the queue
   * Called automatically by updateBoard() when queue is not empty
   */
  private async processNextAnimation(): Promise<void> {
    if (this.animationQueue.length === 0 || this.isProcessingQueue) {
      return;
    }

    this.isProcessingQueue = true;
    const event = this.animationQueue.shift()!;

    const type = event.type;
    try {
      switch (type) {
        case "card_drawn":
          await this.animateCardDraw(event.data);
          break;

        case "card_played":
          // TODO: Implement card play animation
          break;

        case "card_attacked":
          // TODO: Implement card attack animation
          break;

        case "card_damaged":
          // TODO: Implement card damage animation
          break;

        case "card_destroyed":
          // TODO: Implement card destroy animation
          break;

        case "card_discarded":
          await this.animateCardDiscard(event.data);
          break;

        case "mulligan_prompt":
          await this.showMulliganPrompt(event.data);
          break;

        case "select_active_digimon":
          await this.handleSelectActiveDigimonQueued(event.data);
          break;

        case "dp_card_placed":
          await this.handleDPCardPlaced(event.data);
          break;

        case "turn_switch_notification":
          await this.showTurnSwitchNotification(event.data);
          break;

        case "card_moved":
          await this.animateOpponentCardMove(event.data);
          break;

        default:
          console.warn(`Unknown animation type: ${type satisfies never}`);
      }
    } catch (error) {
      console.error(`Error processing animation ${type}:`, error);
    } finally {
      this.isProcessingQueue = false;
    }
  }

  /**
   * Show mulligan prompt with buttons
   * @param data - Mulligan prompt data
   */
  private async showMulliganPrompt(data: MulliganPromptMessage): Promise<void> {
    const { question, buttons } = data;

    // Update phase info
    this.updatePhaseInfo("Mulligan");

    // Get battleWS from scene registry
    const battleWS = this.scene.registry.get("battleWS");
    if (!battleWS) {
      console.error(
        "Cannot show mulligan prompt: battleWS not found in registry",
      );
      return;
    }

    return new Promise((resolve) => {
      // Create dialog options that call battleWS.sendMulliganResponse()
      const dialogOptions: DialogOption[] = buttons.map((buttonText) => ({
        text: buttonText,
        callback: () => {
          // Convert button text to choice ("Redraw" -> "redraw", "Keep" -> "keep")
          const choice = buttonText.toLowerCase() as "keep" | "redraw";

          try {
            battleWS.sendMulliganResponse(choice);
          } catch (error) {
            console.error(`❌ Failed to send mulligan response:`, error);
          }

          resolve();
        },
      }));

      // Display Dialog9Patch with buttons
      const dialog = new Dialog9Patch(
        this.scene,
        this.scene.scale.width / 2, // Center X
        150, // Show on top area
        [question], // Text lines
        dialogOptions, // Buttons
        {
          fontSize: "24px",
          fontFamily: FONTS.UI,
          color: "#ffffff",
        },
        undefined, // No onDismiss callback (buttons handle resolution)
        false, // Don't allow click to dismiss (must choose an option)
        0, // No auto-dismiss (must choose an option)
      );

      dialog.show();
    });
  }

  /**
   * Handle Select Active Digimon phase
   * Shows badges on selectable hand cards and makes them clickable
   *
   * @param selectableHandSlots - Array of selectable hand slots (1-4, 1-indexed)
   */
  public handleSelectActiveDigimon(selectableHandSlots: number[]): void {
    // Update phase info
    this.updatePhaseInfo("Select Digimon");

    // Get battleWS from registry to send selection
    const battleWS = this.scene.registry.get("battleWS");
    if (!battleWS) {
      console.error(
        "Cannot select active digimon: battleWS not found in registry",
      );
      return;
    }

    // Show badges on selectable cards
    selectableHandSlots.forEach((handSlot) => {
      // Convert from 1-indexed (server) to 0-indexed (client)
      const handIndex = handSlot - 1;
      const handPosition = getHandPosition(handIndex);

      // Get the card at this position
      const card = this.playersCards.getCard(CardOwner.Me, handPosition);
      if (!card || !card.cardObject) {
        return;
      }

      // Determine badge type based on card level
      let badgeType: "ok" | "half" | "quarter";
      if (card.level === CardLevel.R || card.isPartner) {
        badgeType = "ok"; // Rookie or Partner - no penalty
      } else if (card.level === CardLevel.C) {
        badgeType = "half"; // Champion - 50% penalty
      } else if (card.level === CardLevel.U) {
        badgeType = "quarter"; // Ultimate - 25% penalty
      } else {
        // Armor (A) - treat as Rookie (no penalty)
        badgeType = "ok";
      }

      // Show badge
      card.cardObject.setBadge(badgeType);

      // Add click handler - Card is already interactive via its internal interactiveRect
      const clickHandler = () => {
        // Clear all badges and remove click handlers
        selectableHandSlots.forEach((slot) => {
          const idx = slot - 1;
          const pos: CardPosition = getHandPosition(idx);
          const c = this.playersCards.getCard(CardOwner.Me, pos);
          if (c?.cardObject) {
            c.cardObject.setBadge(null);
            c.cardObject.off("pointerdown");
          }
        });

        // Send selection to server
        battleWS.sendActiveDigimonSelection(handSlot);
      };

      // Card already has interactive setup, just add listener
      card.cardObject.once("pointerdown", clickHandler);
    });
  }

  /**
   * Handle opponent selecting their active Digimon
   * Shows status message but does NOT make cards clickable
   *
   * @param data - Opponent selecting digimon message from WebSocket
   */
  public handleOpponentSelectingDigimon(
    data: OpponentSelectingDigimonMessage,
  ): void {
    // Update phase info to show opponent is selecting
    this.updatePhaseInfo(`${data.opponentName} Selecting`);
  }

  /**
   * Handle Set Digimon signal from server
   * Animates moving card from hand to active and shows confirmation dialog
   * Server sends penalized card data - client just displays it
   *
   * @param data - Set digimon message from WebSocket
   */
  public async handleSetDigimon(data: SetDigimonMessage): Promise<void> {
    // Get the card from hand position
    const handIndex = data.handPosition - 1; // Convert 1-indexed to 0-indexed
    const handPosition = getHandPosition(handIndex);
    const card = this.playersCards.getCard(CardOwner.Me, handPosition);

    if (!card || !card.cardObject) {
      console.error(
        `❌ Card or card object not found in hand position ${data.handPosition}`,
      );
      return;
    }

    // Update card data with server's calculated values (includes penalties if any)
    // Note: Server calculates penalties, client just displays
    // Card position is still in hand - server sends signal before moving
    Object.assign(card, {
      ...data.cardData,
      isDigimon: data.cardData.type !== CardType.Option,
      isOption: data.cardData.type === CardType.Option,
    });

    // Update Card object's internal data (including _HP for display)
    card.cardObject.setCardData(card);

    // Move card from hand to active using existing method
    // This will automatically:
    // - Find first available active slot
    // - Update position
    // - Call updateActiveDigimonInfo() which handles HP display
    // - Use transition() for smooth animation
    this.moveHandToActive(CardOwner.Me, handPosition);

    // Show confirmation dialog after 1s delay to let animation and HP counting complete
    this.scene.time.delayedCall(1000, () => {
      const battleWS = this.scene.registry.get("battleWS");

      const dialogOptions: DialogOption[] = [
        {
          text: "Yes",
          callback: () => {
            // Send confirmation to server
            battleWS.sendPreparationResponse(true);
          },
        },
        {
          text: "No",
          callback: () => {
            // Find which active slot the card ended up in
            const activePositions: CardPositionType[] = [
              CardPosition.Active0,
              CardPosition.Active1,
              CardPosition.Active2,
            ];
            const currentActivePosition = activePositions.find(
              (pos) => this.playersCards.getCard(CardOwner.Me, pos) === card,
            );

            if (currentActivePosition) {
              // Move card back to hand using existing method
              // This will automatically:
              // - Update position
              // - Call updateActiveDigimonInfo() which clears HP display
              // - Use transition() for smooth animation
              this.moveActiveToHand(
                CardOwner.Me,
                currentActivePosition,
                handPosition,
              );
            }

            // Send decline response to server
            // Server will retry phase with fresh (unpenalized) data
            battleWS.sendPreparationResponse(false);
          },
        },
      ];

      // Display Dialog9Patch with buttons
      const dialog = new Dialog9Patch(
        this.scene,
        this.scene.scale.width / 2, // Center X
        150, // Center Y
        ["End Preparation phase?"], // Text lines
        dialogOptions, // Buttons
        {
          fontSize: "24px",
          fontFamily: FONTS.UI,
          color: "#ffffff",
        },
        undefined, // No onDismiss callback (buttons handle resolution)
        false, // Don't allow click to dismiss (must choose an option)
        0, // No auto-dismiss (must choose an option)
      );

      dialog.show();
    });
  }

  /**
   * Animate opponent card movement (queued through animation system)
   * @param data - Card moved message from WebSocket
   */
  private async animateOpponentCardMove(data: CardMovedMessage): Promise<void> {
    const owner: CardOwner = CardOwner.Opponent;

    // Get positions (already typed as CardPosition from schema)
    const from = data.fromPosition;
    const to = data.toPosition;

    console.log(`🎬 Animating opponent card move: ${from} → ${to}`);

    // Determine movement type and execute appropriate animation
    // Wrap in promise to ensure queue waits for animation to complete
    return new Promise<void>((resolve) => {
      if (isInHand(from) && isInActive(to)) {
        // Hand → Active
        this.moveHandToActive(owner, from);
      } else if (isInActive(from) && isInHand(to)) {
        // Active → Hand (canceled)
        this.moveActiveToHand(owner, from, to);
      } else if (isInHand(from) && isInDP(to)) {
        // Hand → DP
        this.moveToDPCard(owner, from);
      } else if (isInHand(from) && to === CardPosition.Support) {
        // Hand → Support (opponent using digivolve option)
        this.moveHandToSupport(owner, from);
        // Show opponent support and animate active area
        this.opponentSupportVisible = true;
        this.activeAreas?.opponent.setSupportVisible(true, 400);
        this.background?.setSupportVisible(CardOwner.Opponent, true, 400);
      } else if (from === CardPosition.Support && to === CardPosition.Trash) {
        // Support → Trash (option not applicable)
        this.moveSupportToTrash(owner);
        // Hide opponent support and animate active area back
        this.opponentSupportVisible = false;
        this.activeAreas?.opponent.setSupportVisible(false, 400);
        this.background?.setSupportVisible(CardOwner.Opponent, false, 400);
      }

      // Wait for animation duration (400ms standard transition)
      this.scene.time.delayedCall(400, () => {
        resolve();
      });
    });
  }

  /**
   * Queue opponent card movement (called from InBattleScene)
   * @param data - Card moved message from WebSocket
   */
  public queueOpponentCardMove(data: CardMovedMessage): void {
    const event: AnimationEvent = {
      type: "card_moved",
      data: data,
    };
    this.animationQueue.push(event);
  }

  // =============================================================================
  // DIGIVOLVE PHASE HANDLERS
  // =============================================================================

  /**
   * Handle Select DP Prompt
   */
  public handleSelectDPPrompt(data: SelectDPPromptMessage): void {
    // Create dialog options
    const dialogOptions: DialogOption[] = [
      {
        text: "Yes",
        callback: () => {
          // Player wants to add DP card - show card selection UI
          this.showDPCardSelection(data);
        },
      },
      {
        text: "Skip",
        callback: () => {
          // Player skips DP selection
          console.log("Player chose to skip DP selection");
          const battleWS = this.scene.registry.get("battleWS");
          battleWS.sendDPSelectionSkip();
        },
      },
    ];

    // Show prompt dialog asking if player wants to add a DP card
    const dialog = new Dialog9Patch(
      this.scene,
      this.scene.scale.width / 2,
      this.scene.scale.height / 2,
      ["Add a DP card?"],
      dialogOptions,
      { fontSize: "24px", fontFamily: FONTS.UI, color: "#ffffff" },
      undefined, // No onDismiss callback
    );

    this.add(dialog);
    dialog.setDepth(10000);
    dialog.show();
  }

  /**
   * Show DP card selection UI
   * Called after player chooses "Yes" from the DP prompt dialog
   */
  private showDPCardSelection(data: SelectDPPromptMessage): void {
    // Update bottom text
    this.textBoxes?.infoBottom.setTextAnimated("Select a DP Card");

    // Show OK badges on selectable hand cards
    data.selectableHandSlots.forEach((slot) => {
      const handIndex = slot - 1; // Convert 1-indexed to 0-indexed
      const handPosition = getHandPosition(handIndex);
      const card = this.playersCards.getCard(CardOwner.Me, handPosition);

      if (!card || !card.cardObject) {
        return;
      }

      // Show OK badge
      card.cardObject.setBadge("ok");

      // Add click handler
      card.cardObject.setInteractive();
      card.cardObject.once("pointerdown", () => {
        // Remove all badges
        this.clearAllSelectionBadges();

        // Immediately move card to DP pile (optimistic update with animation)
        this.moveToDPCard(CardOwner.Me, handPosition);

        // Wait for animation to complete (400ms) before sending to server
        this.scene.time.delayedCall(400, () => {
          const battleWS = this.scene.registry.get("battleWS");
          battleWS.sendDPCardSelection(slot);
        });
      });
    });
  }

  /**
   * Handle DP Selection Waiting (opponent is selecting)
   */
  public handleDPSelectionWaiting(data: DPSelectionWaitingMessage): void {
    this.textBoxes?.infoBottom.setTextAnimated(
      `${data.opponentName} is Selecting a DP Card`,
    );
  }

  /**
   * Handle DP Card Placed
   * Card is already moved optimistically on click, this is just server confirmation
   */
  public async handleDPCardPlaced(_data: DPCardPlacedMessage): Promise<void> {
    // Card already moved optimistically when user clicked
    // Animation already played by moveToDPCard()
    // DP total/count already updated by updateDPDisplay()
    // Nothing to do here - just server confirmation
    console.log("[BattleBoard] DP card placement confirmed by server");
  }

  /**
   * Handle Digivolve Option Prompt
   */
  public handleDigivolveOptionPrompt(data: DigivolveOptionPromptMessage): void {
    // Create dialog options
    const dialogOptions: DialogOption[] = [
      {
        text: "Yes",
        callback: () => {
          // Player wants to use digivolve option - show card selection UI
          this.showDigivolveOptionSelection(data);
        },
      },
      {
        text: "Skip",
        callback: () => {
          // Player skips digivolve option
          console.log("Player chose to skip digivolve option");
          const battleWS = this.scene.registry.get("battleWS");
          battleWS.sendDigivolveOptionSkip();
        },
      },
    ];

    // Show prompt dialog asking if player wants to use a digivolve option
    const dialog = new Dialog9Patch(
      this.scene,
      this.scene.scale.width / 2,
      this.scene.scale.height / 2,
      ["Use a Digivolve Option card?"],
      dialogOptions,
      { fontSize: "24px", fontFamily: FONTS.UI, color: "#ffffff" },
      undefined, // No onDismiss callback
    );

    this.add(dialog);
    dialog.setDepth(10000);
    dialog.show();
  }

  /**
   * Show digivolve option card selection UI
   * Called after player chooses "Yes" from the option prompt dialog
   */
  private showDigivolveOptionSelection(
    data: DigivolveOptionPromptMessage,
  ): void {
    // Update bottom text
    this.textBoxes?.infoBottom.setTextAnimated("Select an Option Card");

    // Toggle support card visibility and animate active area
    this.playerSupportVisible = true;
    this.activeAreas?.me.setSupportVisible(true, 400);
    this.background?.setSupportVisible(CardOwner.Me, true, 400);

    // Show OK badges on selectable hand cards
    data.selectableHandSlots.forEach((slot) => {
      const handIndex = slot - 1;
      const handPosition = getHandPosition(handIndex);
      const card = this.playersCards.getCard(CardOwner.Me, handPosition);

      if (!card || !card.cardObject) {
        return;
      }
      // Show OK badge
      card.cardObject.setBadge("ok");

      // Add click handler
      card.cardObject.setInteractive();
      card.cardObject.once("pointerdown", () => {
        // Remove all badges
        this.clearAllSelectionBadges();

        // Send selection to server
        const battleWS = this.scene.registry.get("battleWS");
        battleWS.sendDigivolveOptionSelection(slot);
      });
    });
  }

  /**
   * Handle Digivolve Option Waiting
   */
  public handleDigivolveOptionWaiting(
    data: DigivolveOptionWaitingMessage,
  ): void {
    this.textBoxes?.infoBottom.setTextAnimated(
      `${data.opponentName} is Selecting an Option Card`,
    );
  }

  /**
   * Handle Support Card Placed
   */
  public async handleSupportCardPlaced(
    data: SupportCardPlacedMessage,
  ): Promise<void> {
    const handIndex = data.handPosition - 1;
    const handPosition = getHandPosition(handIndex);
    const card = this.playersCards.getCard(CardOwner.Me, handPosition);

    if (!card) {
      console.error(`❌ Card not found in hand position ${data.handPosition}`);
      return;
    }

    // Update card data from server
    Object.assign(card, {
      ...data.cardData,
      isDigimon: data.cardData.type !== CardType.Option,
      isOption: data.cardData.type === CardType.Option,
    });

    // Update card position
    card.position = CardPosition.Support;

    // Animate: hand → support
    this.moveHandToSupport(CardOwner.Me, handPosition);
  }

  /**
   * Handle Support Card Not Applicable
   */
  public async handleSupportCardNotApplicable(
    data: SupportCardNotApplicableMessage,
  ): Promise<void> {
    // Show notification (you could display this in a dialog or text box)
    console.log(`⚠️ ${data.reason}`);

    // Animate: support → trash
    this.moveSupportToTrash(CardOwner.Me);

    // Toggle off support visibility and animate active area back
    this.playerSupportVisible = false;
    this.activeAreas?.me.setSupportVisible(false, 400);
    this.background?.setSupportVisible(CardOwner.Me, false, 400);
  }

  /**
   * Handle Select Digivolve Digimon Prompt
   */
  public handleSelectDigivolveDigimonPrompt(
    data: SelectDigivolveDigimonPromptMessage,
  ): void {
    // Create dialog options
    const dialogOptions: DialogOption[] = [
      {
        text: "Yes",
        callback: () => {
          // Player wants to digivolve - show card selection UI
          this.showDigivolveDigimonSelection(data);
        },
      },
      {
        text: "Skip",
        callback: () => {
          // Player skips digivolution
          console.log("Player chose to skip digivolution");
          const battleWS = this.scene.registry.get("battleWS");
          battleWS.sendDigivolveDigimonSkip();
        },
      },
    ];

    // Show prompt dialog asking if player wants to digivolve
    const dialog = new Dialog9Patch(
      this.scene,
      this.scene.scale.width / 2,
      this.scene.scale.height / 2,
      ["Digivolve a Digimon?"],
      dialogOptions,
      { fontSize: "24px", fontFamily: FONTS.UI, color: "#ffffff" },
      undefined, // No onDismiss callback
    );

    this.add(dialog);
    dialog.setDepth(10000);
    dialog.show();
  }

  /**
   * Show digivolve digimon selection UI
   * Called after player chooses "Yes" from the digivolve prompt dialog
   */
  private showDigivolveDigimonSelection(
    data: SelectDigivolveDigimonPromptMessage,
  ): void {
    // Update bottom text
    this.textBoxes?.infoBottom.setTextAnimated("Select Digivolve Digimon");

    // Show OK badges on selectable hand cards
    data.selectableHandSlots.forEach((slot) => {
      const handIndex = slot - 1;
      const handPosition = getHandPosition(handIndex);
      const card = this.playersCards.getCard(CardOwner.Me, handPosition);

      if (!card || !card.cardObject) {
        return;
      }
      // Show OK badge
      card.cardObject.setBadge("ok");

      // Add click handler
      card.cardObject.setInteractive();
      card.cardObject.once("pointerdown", () => {
        // Remove all badges
        this.clearAllSelectionBadges();

        // For now, digivolve onto first eligible active slot
        // TODO: Let user select which active digimon to digivolve
        const activeSlot = data.eligibleActiveSlots[0] || 0;

        // Send selection to server
        const battleWS = this.scene.registry.get("battleWS");
        battleWS.sendDigivolveDigimonSelection(slot, activeSlot);
      });
    });
  }

  /**
   * Handle Digivolve Digimon Waiting
   */
  public handleDigivolveDigimonWaiting(
    data: DigivolveDigimonWaitingMessage,
  ): void {
    this.textBoxes?.infoBottom.setTextAnimated(
      `${data.opponentName} is Digivolving`,
    );
  }

  /**
   * Handle Digimon Digivolved
   */
  public async handleDigimonDigivolved(
    data: DigimonDigivolvedMessage,
  ): Promise<void> {
    const handIndex = data.handPosition - 1;
    const handPosition = getHandPosition(handIndex);
    const card = this.playersCards.getCard(CardOwner.Me, handPosition);

    if (!card) {
      console.error(`❌ Card not found in hand position ${data.handPosition}`);
      return;
    }

    // Update card data from server
    Object.assign(card, {
      ...data.cardData,
      isDigimon: data.cardData.type !== CardType.Option,
      isOption: data.cardData.type === CardType.Option,
    });

    // Find next available active slot for stacking
    const targetActivePosition = getActivePosition(data.activePosition);
    card.position = targetActivePosition;

    // Animate: hand → active (with stacking offset)
    this.moveHandToActive(CardOwner.Me, handPosition);

    // Update active digimon display
    this.updateActiveDigimonInfo(CardOwner.Me);
  }

  /**
   * Handle Digivolve Phase Complete
   */
  public handleDigivolvePhaseComplete(
    _data: DigivolvePhaseCompleteMessage,
  ): void {
    this.textBoxes?.infoBottom.setTextAnimated("Digivolve Phase Complete");
  }

  /**
   * Show turn switch notification dialog (queued through animation system)
   * Returns promise that resolves when dialog is dismissed
   * @param data - Turn switch notification data
   */
  private async showTurnSwitchNotification(
    data: TurnSwitchNotificationMessage,
  ): Promise<void> {
    console.log(`🔄 Turn switch notification: ${data.reason}`);

    // Build message based on whether player is receiving or losing turn
    let message: string;
    if (data.reason === "no_active_digimon") {
      if (data.receivingTurn) {
        // This player is receiving the turn (they have no active digimon)
        message = "You have no active Digimon. You get the turn!";
      } else {
        // This player is losing the turn (opponent has no active digimon)
        message = `${data.opponentName} has no active Digimon. Turn switches to them.`;
      }
    } else {
      message = data.receivingTurn ? "You get the turn!" : "Turn switches.";
    }

    // Return promise that resolves when dialog is dismissed
    return new Promise<void>((resolve) => {
      const dialog = new Dialog9Patch(
        this.scene,
        this.scene.scale.width / 2, // Center X
        this.scene.scale.height / 2, // Center Y
        [message], // Text lines
        undefined, // No button options
        {
          fontSize: "24px",
          fontFamily: FONTS.UI,
          color: "#ffffff",
        },
        () => {
          // Dialog dismissed (auto or click), resolve promise
          console.log("Turn switch notification dismissed");
          resolve();
        },
        true, // dismissOnClick - allow click to dismiss early
        2000, // autoDismiss - auto-dismiss after 2 seconds
      );

      this.add(dialog);
      dialog.setDepth(10000);
      dialog.show();
    });
  }

  /**
   * Queue turn switch notification (called from InBattleScene)
   * @param data - Turn switch notification message
   */
  public queueTurnSwitchNotification(
    data: TurnSwitchNotificationMessage,
  ): void {
    const event: AnimationEvent = {
      type: "turn_switch_notification",
      data: data,
    };
    this.animationQueue.push(event);
  }

  /**
   * Handle Turn Switch
   * Called when turn switches to the other player
   */
  public handleTurnSwitch(data: TurnSwitchMessage): void {
    console.log(`🔄 Turn switched to ${data.newTurnPlayer}`);

    // Update turn indicator position
    if (this.turnIndicator && this.gameData) {
      const isMyTurn = data.newTurnPlayer === this.gameData.me.id;
      this.switchTurn(
        isMyTurn ? CardOwner.Me : (CardOwner.Opponent as CardOwner),
      );
    }

    // TODO: Draw cards animation will start here
  }

  // =============================================================================
  // ANIMATION HELPER METHODS
  // =============================================================================

  /**
   * Helper: Clear all selection badges
   */
  private clearAllSelectionBadges(): void {
    for (let i = 0; i < 4; i++) {
      const handPosition = getHandPosition(i);
      const card = this.playersCards.getCard(CardOwner.Me, handPosition);
      if (!card || !card.cardObject) {
        continue;
      }
      card.cardObject.setBadge(null);
    }
  }

  /**
   * Clean up resources
   */
  public override destroy(fromScene?: boolean): void {
    // Destroy background layers
    if (this.background) this.background.destroy();

    // Destroy info text objects
    if (this.textBoxes) this.textBoxes.destroy();

    // Destroy deck and trash count number boxes
    if (this.numberBoxes) this.numberBoxes.destroy();

    // Destroy active areas wrapper (DP total, digimon name, X effect, attack values, DP indicators)
    if (this.activeAreas) this.activeAreas.destroy();

    // Destroy win indicators wrapper
    if (this.winIndicators) this.winIndicators.destroy();

    // Destroy turn indicator
    if (this.turnIndicator) this.turnIndicator.destroy();

    super.destroy(fromScene);
  }
}
