import Phaser from "phaser";
import { FONTS } from "../loaders/fontAssets";
import { type Card as CardDataType, CardData } from "../loaders/cardData";
import { Card } from "./Card";
import { CardInfo } from "./CardInfo";
import { TurnIndicator } from "./TurnIndicator";
import { Dialog9Patch, type DialogOption } from "./Dialog9Patch";
import { BattleBoardEvents } from "../utils/EventEmitter";
import type {
  GameData,
  CardOwner,
  CardPosition,
  ClientCard,
  AnimationEvent,
  CardDrawnData,
  CardDiscardedData,
  MulliganPromptData,
  SelectActiveDigimonData,
} from "./BattleBoardTypes";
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

  // Card Groups for automatic depth management
  private playerDeckGroup?: Phaser.GameObjects.Group;
  private opponentDeckGroup?: Phaser.GameObjects.Group;
  private playerTrashGroup?: Phaser.GameObjects.Group;
  private opponentTrashGroup?: Phaser.GameObjects.Group;
  private playerHandGroup?: Phaser.GameObjects.Group;
  private opponentHandGroup?: Phaser.GameObjects.Group;
  private playerDPGroup?: Phaser.GameObjects.Group;
  private opponentDPGroup?: Phaser.GameObjects.Group;
  private playerActiveGroup?: Phaser.GameObjects.Group;
  private opponentActiveGroup?: Phaser.GameObjects.Group;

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
    BattleBoardEvents.on("card:hovered", (data: { unique_id: string }) => {
      console.log(
        `🖱️ [BattleBoard] Card hovered via EventBus: ${data.unique_id}`,
      );

      // Find the card by unique_id (handles duplicate cards in deck)
      const card = this.playersCards.findCardByUniqueId(data.unique_id);

      if (card) {
        this.showCardInfoForCard(card);
      } else {
        console.warn(`⚠️ [BattleBoard] Card not found: ${data.unique_id}`);
      }
    });

    BattleBoardEvents.on("card:unhovered", () => {
      console.log(`🖱️ [BattleBoard] Card unhovered via EventBus`);
      this.hideCardInfo();
    });

    console.log("✅ [BattleBoard] EventBus listeners registered");
  }

  /**
   * Set CardInfo reference for showing card details
   * Called by InBattleScene
   * @param cardInfo - CardInfo object instance
   */
  public setCardInfo(cardInfo: CardInfo): void {
    this.cardInfo = cardInfo;
    console.log("✅ [BattleBoard] CardInfo connected for card highlighting");
  }

  /**
   * Set game data (player names, deck names, and initialize decks)
   * Called by InBattleScene
   * @param gameData - Transformed game data with full CardData (not just IDs)
   */
  public setGameData(gameData: GameData): void {
    console.log("🎮 [BattleBoard] Setting game data...");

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
    if (this.gameData.me.deck && this.gameData.opponent.deck) {
      console.log(
        `📦 [BattleBoard] Player deck: ${this.gameData.me.deck.length} cards`,
      );
      console.log(
        `📦 [BattleBoard] Opponent deck: ${this.gameData.opponent.deck.length} cards`,
      );

      // Initialize decks with full CardData
      this.playersCards.initializeCards("player", this.gameData.me.deck);
      this.playersCards.initializeCards(
        "opponent",
        this.gameData.opponent.deck,
      );

      // Render card objects on the board
      this.renderPlayerCards();
      this.renderOpponentCards();

      // Update deck count display
      this.updateDeckCountText();
    } else {
      console.log(
        `⏳ [BattleBoard] Deck data not available yet - will be loaded by BattleGame`,
      );
      // Initialize empty card collections
      this.playersCards.clear("player");
      this.playersCards.clear("opponent");
    }

    // Set initial turn indicator position based on who goes first
    // Get battle start data from registry (contains turn order info)
    const battleStartData = this.scene.registry.get("battleStartData");
    if (battleStartData) {
      console.log("🔄 [BattleBoard] Battle start data:", battleStartData);

      // Determine if "me" is player1 or player2 by checking IDs
      // gameData structure has me.id and opponent.id
      // battleStartData has player1TurnOrder and player2TurnOrder

      // For now, we can check from the game data which player goes first
      // If player1TurnOrder === "first", then player1 goes first
      // We need to know if "me" is player1 or player2

      // Simple approach: check if firstPlayer matches my name
      const myName = this.gameData.me.name;
      const opponentName = this.gameData.opponent.name;
      const firstPlayer = battleStartData.firstPlayer;

      if (firstPlayer === myName) {
        console.log("🔄 [BattleBoard] Initial turn: Player (me) - I go first!");
        this.switchTurn("player");
      } else {
        console.log("🔄 [BattleBoard] Initial turn: Opponent - They go first!");
        this.switchTurn("opponent");
      }
    } else if (this.gameData.me.isTurn) {
      console.log(
        "🔄 [BattleBoard] Initial turn: Player (me) - fallback to isTurn",
      );
      this.switchTurn("player");
    } else if (this.gameData.opponent.isTurn) {
      console.log(
        "🔄 [BattleBoard] Initial turn: Opponent - fallback to isTurn",
      );
      this.switchTurn("opponent");
    } else {
      console.log(
        "⚠️ [BattleBoard] No turn information available yet (pre-game)",
      );
    }

    // Update turn info with animation
    this.updateTurnInfo();

    console.log("✅ [BattleBoard] Game data set successfully");
  }

  /**
   * Show CardInfo for a specific card based on its zone position
   * @param card - ClientCard to display
   */
  private showCardInfoForCard(card: ClientCard): void {
    console.log(
      `🔍 [BattleBoard] showCardInfoForCard called for ${card.cardData.name}`,
    );

    if (!this.cardInfo) {
      console.warn(`⚠️ [BattleBoard] No cardInfo reference!`);
      return;
    }

    if (!card.cardObject) {
      console.warn(`⚠️ [BattleBoard] No cardObject for ${card.cardData.name}!`);
      return;
    }

    // Get the zone key for this card's position
    const zoneKey = getZoneKeyForPosition(card.owner, card.position);
    console.log(`📍 [BattleBoard] Zone key for ${card.position}: ${zoneKey}`);

    if (!zoneKey) {
      console.warn(
        `⚠️ [BattleBoard] No zone key found for position: ${card.position}`,
      );
      return;
    }

    const zone = UI_ZONES[zoneKey];
    const cardInfoPosition = zone.cardInfoPosition;
    console.log(`📍 [BattleBoard] Zone cardInfoPosition: ${cardInfoPosition}`);

    // Only show if the zone has a valid cardInfoPosition (not "none")
    if (cardInfoPosition === "none") {
      console.log(
        `⏭️ [BattleBoard] Skipping CardInfo display for zone with position "none"`,
      );
      return;
    }

    // Check if card is face up - prevent peeking at face-down cards!
    const isFaceUp = card.cardObject.isFaceUpState();
    console.log(
      `🔍 [BattleBoard] Card face state: ${isFaceUp ? "face up" : "face down"}`,
    );

    if (!isFaceUp) {
      // Face-down card: Show blank data with mystery text for support cards
      const isSupport = card.position === "support";
      const blankCardData = CardData.createBlank(isSupport);
      console.log(
        `🔒 [BattleBoard] Showing blank CardInfo for face-down card (support: ${isSupport}) at ${cardInfoPosition}`,
      );
      this.cardInfo.setCardData(blankCardData, cardInfoPosition);
    } else {
      // Face-up card: Show real data
      console.log(
        `✨ [BattleBoard] Setting CardInfo card data: ${card.cardData.name} at ${cardInfoPosition}`,
      );
      this.cardInfo.setCardData(card.cardData, cardInfoPosition);
    }

    console.log(
      `📄 [BattleBoard] Showing CardInfo for ${isFaceUp ? card.cardData.name : "hidden card"} at ${cardInfoPosition}`,
    );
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
    console.log("🎮 [BattleBoard] Initializing battle board...");

    // Create card groups for depth management
    this.createCardGroups();

    // Draw background or load board image
    this.createBackground();

    // Create info text displays
    this.createInfoTexts();

    // Create turn indicator
    this.createTurnIndicator();

    console.log("✅ [BattleBoard] Board initialized");
  }

  /**
   * Create Phaser Groups for each card pile
   * Groups automatically manage depth order of cards
   */
  private createCardGroups(): void {
    // Player groups
    this.playerDeckGroup = this.scene.add.group();
    this.playerTrashGroup = this.scene.add.group();
    this.playerHandGroup = this.scene.add.group();
    this.playerDPGroup = this.scene.add.group();
    this.playerActiveGroup = this.scene.add.group();

    // Opponent groups
    this.opponentDeckGroup = this.scene.add.group();
    this.opponentTrashGroup = this.scene.add.group();
    this.opponentHandGroup = this.scene.add.group();
    this.opponentDPGroup = this.scene.add.group();
    this.opponentActiveGroup = this.scene.add.group();

    console.log("✅ [BattleBoard] Card groups created");
  }

  /**
   * Get the appropriate card group based on owner and position
   */
  private getCardGroup(
    owner: CardOwner,
    position: CardPosition,
  ): Phaser.GameObjects.Group | undefined {
    if (position === "deck") {
      return owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
    } else if (position === "trash") {
      return owner === "player"
        ? this.playerTrashGroup
        : this.opponentTrashGroup;
    } else if (position.startsWith("hand-")) {
      return owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
    } else if (position.startsWith("dp-")) {
      return owner === "player" ? this.playerDPGroup : this.opponentDPGroup;
    } else if (position.startsWith("active-")) {
      return owner === "player"
        ? this.playerActiveGroup
        : this.opponentActiveGroup;
    }
    return undefined;
  }

  /**
   * Render cards for a specific owner based on their current positions
   * @param owner - "player" or "opponent"
   */
  private renderCards(owner: CardOwner): void {
    console.log(`🎨 [BattleBoard] Rendering ${owner} cards...`);

    const cards = this.playersCards.getCards(owner);

    // Destroy existing card objects
    cards.forEach((clientCard) => {
      if (clientCard.cardObject) {
        clientCard.cardObject.destroy();
        clientCard.cardObject = undefined;
      }
    });

    // Render cards in REVERSE order (from end to beginning)
    // This makes the first card in array render last and appear on top
    for (let i = cards.length - 1; i >= 0; i--) {
      const clientCard = cards[i]!;
      const pos = this.playersCards.getCardCoordinateByPosition(
        clientCard.position,
        clientCard.owner,
        this.playerSupportVisible,
        this.opponentSupportVisible,
      );

      // Determine display state based on position
      let displayState: "normal" | "stocked" | "pilled" = "normal";
      if (clientCard.position === "deck" || clientCard.position === "trash") {
        displayState = "pilled";
      } else if (clientCard.position.startsWith("dp-")) {
        displayState = "stocked";
      }

      // Determine face up state based on owner and position
      let faceUp: boolean;
      if (owner === "player") {
        // Player cards: face up except deck
        faceUp = clientCard.position !== "deck";
      } else {
        // Opponent cards: face down except trash
        faceUp = clientCard.position === "trash";
      }

      // Create Card object
      const cardObject = new Card(this.scene, pos.x, pos.y, {
        cardData: clientCard.cardData,
        displayState,
        faceUp,
        listenToEventBus: false, // Production mode - no event bus
        unique_id: clientCard.unique_id, // Pass unique_id for CardInfo integration (handles duplicate cards)
        owner: clientCard.owner, // Pass owner for CardInfo integration
        cardPosition: clientCard.position, // Pass position for CardInfo integration
      });

      // Add to container
      this.add(cardObject);

      // Add to appropriate group for depth management
      const group = this.getCardGroup(clientCard.owner, clientCard.position);
      if (group) {
        group.add(cardObject);
      }

      // Store reference
      clientCard.cardObject = cardObject;
    }

    console.log(`✅ [BattleBoard] Rendered ${cards.length} ${owner} cards`);
  }

  /**
   * Render player cards based on their current positions
   */
  private renderPlayerCards(): void {
    this.renderCards("player");
  }

  /**
   * Render opponent cards based on their current positions
   */
  private renderOpponentCards(): void {
    this.renderCards("opponent");
  }

  /**
   * Animate card draw from deck to hand
   * @param data - Card draw data
   */
  private async animateCardDraw(data: CardDrawnData): Promise<void> {
    const { playerId, cardUniqueId, handSlot } = data;

    if (!this.gameData) {
      console.warn("Cannot animate card draw: game data not initialized");
      return;
    }

    // Update phase info
    this.updatePhaseInfo("Drawing Cards");

    // Determine if this is player or opponent based on playerId
    const isPlayer = this.gameData.me.id === playerId;
    const owner: CardOwner = isPlayer ? "player" : "opponent";

    // Convert handSlot (1-4) to CardPosition format (hand-0 to hand-3)
    const targetPosition: CardPosition = `hand-${handSlot - 1}` as CardPosition;

    console.log(
      `🎴 Animating card draw for ${owner}: ${cardUniqueId} to ${targetPosition}`,
    );

    // Use existing drawCardToHandTarget method with cardUniqueId
    this.drawCardToHandTarget(owner, targetPosition, cardUniqueId);

    // Wait for animation to complete (400ms transition)
    return new Promise((resolve) => {
      this.scene.time.delayedCall(450, () => {
        console.log(`✅ Card draw animation complete for ${owner}`);
        resolve();
      });
    });
  }

  /**
   * Animate card discard from hand to trash
   * @param data - Card discard data
   */
  private async animateCardDiscard(data: CardDiscardedData): Promise<void> {
    const { playerId, cardUniqueId, handSlot } = data;

    if (!this.gameData) {
      console.warn("Cannot animate card discard: game data not initialized");
      return;
    }

    // Update phase info
    this.updatePhaseInfo("Discarding Cards");

    // Determine if this is player or opponent based on playerId
    const isPlayer = this.gameData.me.id === playerId;
    const owner: CardOwner = isPlayer ? "player" : "opponent";

    // Convert handSlot (1-4) to CardPosition format (hand-0 to hand-3)
    const sourcePosition: CardPosition = `hand-${handSlot - 1}` as CardPosition;

    console.log(
      `🗑️ Animating card discard for ${owner}: ${cardUniqueId} from ${sourcePosition}`,
    );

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
    const oldPosition = card.position;

    // Get trash pile zone position
    const trashZoneKey =
      owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Use Card's transition() method to handle movement, flip, and state change
    // This automatically handles: flip to face-up, change to pilled state, and move to position
    cardObj.transition(
      { x: targetX, y: targetY },
      "pilled",
      true, // face up
      400, // duration
    );

    // Wait for animation to complete
    return new Promise((resolve) => {
      this.scene.time.delayedCall(450, () => {
        // Update card position after animation
        card.position = "trash";

        // Update visual count text
        this.updateDeckCountText();

        console.log(
          `✅ Card discard animation complete for ${owner}: ${cardUniqueId} (${oldPosition} -> trash)`,
        );
        resolve();
      });
    });
  }

  /**
   * Draw a card from deck to specific hand position
   * Moves top deck card (or specific card by uniqueId) to specified hand slot with animation
   * @param owner - "player" or "opponent"
   * @param target - Target hand position (hand-0, hand-1, hand-2, hand-3)
   * @param cardUniqueId - Optional specific card uniqueId to draw (from server event)
   */
  private drawCardToHandTarget(
    owner: CardOwner,
    target: CardPosition,
    cardUniqueId?: string,
  ): void {
    console.log(`🎯 [BattleBoard] Drawing card for ${owner} to ${target}...`);

    // Get all cards in deck position using helper method
    const deckCards = this.playersCards.getDeckCards(owner);

    if (deckCards.length === 0) {
      console.log(`[BattleBoard] ${owner} deck is empty, cannot draw`);
      return;
    }

    // Check if target hand slot is empty
    const targetHandCard = this.playersCards.getCard(owner, target);
    if (targetHandCard) {
      console.log(
        `[BattleBoard] ${owner} ${target} is already occupied, cannot draw`,
      );
      return;
    }

    // Find the card to draw - either by uniqueId (from server) or top deck card
    let cardToDraw: ClientCard | undefined;
    if (cardUniqueId) {
      // Server-authoritative: find specific card by uniqueId
      console.log(
        `[BattleBoard] Looking for card with uniqueId: ${cardUniqueId}`,
      );
      console.log(`[BattleBoard] ${owner} deck has ${deckCards.length} cards:`);
      deckCards
        .slice(0, 3)
        .forEach((c) => console.log(`  - ${c.cardData.name} (${c.unique_id})`));

      cardToDraw = this.playersCards.getCardByUniqueId(owner, cardUniqueId);
      if (!cardToDraw) {
        console.warn(
          `[BattleBoard] Card ${cardUniqueId} not found in ${owner} deck`,
        );
        return;
      }
      console.log(`[BattleBoard] Found card: ${cardToDraw.cardData.name}`);
    } else {
      // Legacy/local mode: use top deck card
      cardToDraw = deckCards[0];
    }

    const topCard = cardToDraw;

    if (!topCard) {
      console.log(`[BattleBoard] ${owner} deck has no cards`);
      return;
    }

    if (!topCard.cardObject) {
      console.log(`[BattleBoard] ${owner} top deck card has no visual object`);
      return;
    }

    const cardObj = topCard.cardObject;
    console.log(
      `[BattleBoard] ${owner} draws ${topCard.cardData.name} to ${target}`,
    );

    // Remove card from deck group
    const deckGroup =
      owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
    if (deckGroup) {
      deckGroup.remove(cardObj);
    }

    // Get hand slot index
    const handSlotIndex = parseInt(target.split("-")[1]!);

    // Get target hand zone position
    const handZoneKey =
      owner === "player"
        ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
        : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);

    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update card position IMMEDIATELY (before animation)
    topCard.position = target;

    // Update store and visual counts immediately
    const isPlayer = owner === "player";
    if (isPlayer) {
    } else {
    }
    this.updateDeckCountText();

    // Use Card's transition() method to handle flip, state change, and movement
    // This automatically handles: flip to face-up, change to normal state, and move to position
    cardObj.transition(
      { x: targetX, y: targetY },
      "normal", // display state
      true, // face up
      400, // duration
    );

    // Add card to hand group after animation completes
    this.scene.time.delayedCall(450, () => {
      const handGroup =
        owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
      if (handGroup) {
        handGroup.add(cardObj);
      }

      const currentDeckCount = isPlayer
        ? this.playersCards.getDeckCount("player")
        : this.playersCards.getDeckCount("opponent");
      console.log(
        `✅ [BattleBoard] Card moved to ${target}, deck now has ${currentDeckCount} cards`,
      );
    });
  }

  /**
   * Move a card from a specific source position to DP pile
   * Moves card to DP pile with animation
   * @param owner - "player" or "opponent"
   * @param source - Source position to move from (e.g., "hand-0", "hand-1", etc.)
   */
  private moveToDPCard(owner: CardOwner, source: CardPosition): void {
    console.log(
      `🎴 [BattleBoard] Moving ${owner} card from ${source} to DP...`,
    );

    // Find card at source position using helper method
    const card = this.playersCards.getCard(owner, source);

    if (!card) {
      console.log(`[BattleBoard] No card at ${owner} ${source}, ignoring`);
      return;
    }

    if (!card.cardObject) {
      console.log(
        `[BattleBoard] Card at ${owner} ${source} has no visual object`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${card.cardData.name} from ${source} to DP`,
    );

    const cardObj = card.cardObject;

    // Count current DP cards and assign next sequential slot (dp-0 through dp-7, max 8 cards)
    // This pushes to end of array, so last card renders on top
    const dpCount = this.playersCards.getDPCount(owner);

    if (dpCount >= 8) {
      console.log(
        `[BattleBoard] ${owner} DP pile is full (8 cards max), cannot move`,
      );
      return;
    }

    const nextDPSlot = `dp-${dpCount}` as CardPosition;

    // Get DP pile position using getCardPosition (includes support visibility offset)
    const targetPos = this.playersCards.getCardCoordinateByPosition(
      nextDPSlot,
      owner,
      this.playerSupportVisible,
      this.opponentSupportVisible,
    );

    // Set depth for animation
    cardObj.setDepth(1000);
    this.bringToTop(cardObj);

    // Update card position IMMEDIATELY (before animation)
    const oldPosition = card.position;
    card.position = nextDPSlot;

    // Update visual count text immediately
    this.updateDeckCountText();

    // Update DP display (total DP and indicators) - START ANIMATION NOW
    this.updateDPDisplay();

    // Use Card's transition() method - handles state change and movement
    // DP cards stay in their current face state (no flip)
    cardObj.transition(
      { x: targetPos.x, y: targetPos.y },
      "stocked", // Change to stocked state
      undefined, // Keep current face state
      400, // duration
    );

    // Wait for animation to complete, then refresh depths
    this.scene.time.delayedCall(450, () => {
      // Refresh all DP card depths to ensure correct stacking order
      this.refreshDPCardDepths(owner);

      console.log(
        `✅ [BattleBoard] Card moved from ${oldPosition} to ${nextDPSlot}`,
      );
    });
  }

  /**
   * Move the top card from DP pile to trash
   * Moves card to trash pile with animation, counts down DP, counts up trash, turns off indicator
   * @param owner - "player" or "opponent"
   */
  private moveDPToTrash(owner: CardOwner): void {
    console.log(`🗑️ [BattleBoard] Moving ${owner} DP card to trash...`);

    // Find the top card in DP pile (highest index: dp-7, dp-6, ..., dp-0)
    let topDPCard: ClientCard | null = null;
    for (let i = 7; i >= 0; i--) {
      const dpPos = `dp-${i}` as CardPosition;
      const card = this.playersCards.getCard(owner, dpPos);
      if (card) {
        topDPCard = card;
        break;
      }
    }

    if (!topDPCard) {
      console.log(`[BattleBoard] ${owner} DP pile is empty, cannot move`);
      return;
    }

    if (!topDPCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} DP has no visual object`);
      return;
    }

    console.log(
      `[BattleBoard] Moving ${topDPCard.cardData.name} from DP to trash`,
    );

    const cardObj = topDPCard.cardObject;
    const oldPosition = topDPCard.position;

    // Remove card from DP group
    const dpGroup =
      owner === "player" ? this.playerDPGroup : this.opponentDPGroup;
    if (dpGroup) {
      dpGroup.remove(cardObj);
    }

    // Get trash pile zone position
    const trashZoneKey =
      owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position IMMEDIATELY
    topDPCard.position = "trash";

    // Update visual counts and DP display immediately - START ANIMATION NOW
    this.updateDeckCountText();
    this.updateDPDisplay();

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles flip, state change, and movement
    // Trash cards are always face up and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      "pilled", // Trash cards use pilled state
      true, // Trash cards are face up
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Add card to trash group
      const trashGroup =
        owner === "player" ? this.playerTrashGroup : this.opponentTrashGroup;
      if (trashGroup) {
        trashGroup.add(cardObj);
      }

      // Refresh remaining DP card depths to ensure correct stacking order
      this.refreshDPCardDepths(owner);

      console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to trash`);
    });
  }

  /**
   * Move the top card from trash to deck
   * Moves card to deck pile with animation, counts down trash, counts up deck
   * @param owner - "player" or "opponent"
   */
  private moveTrashToDeck(owner: CardOwner): void {
    console.log(`📦 [BattleBoard] Moving ${owner} trash card to deck...`);

    // Find FIRST card in trash position (visually on top, since first rendered last = top)
    const trashCards = this.playersCards.getTrashCards(owner);
    const trashCard = trashCards[0];

    if (!trashCard) {
      console.log(`[BattleBoard] ${owner} trash is empty, cannot move`);
      return;
    }

    if (!trashCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} trash has no visual object`);
      return;
    }

    console.log(
      `[BattleBoard] Moving ${trashCard.cardData.name} from trash to deck`,
    );

    const cardObj = trashCard.cardObject;
    const oldPosition = trashCard.position;

    // Get deck pile zone position
    const deckZoneKey =
      owner === "player" ? "PLAYER_DECK_PILE" : "OPPONENT_DECK_PILE";
    const deckZone = UI_ZONES[deckZoneKey];
    const targetX = deckZone.x + deckZone.width / 2;
    const targetY = deckZone.y + deckZone.height / 2;

    // Update position immediately
    trashCard.position = "deck";

    // Update visual counts immediately
    this.updateDeckCountText();

    // Set a high depth for the animation to ensure it's on top
    cardObj.setDepth(200);

    // Use Card's transition() method - handles flip, state change, and movement
    // Deck cards are face down and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      "pilled", // Deck cards use pilled state
      false, // Deck cards are face down
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Animation complete - set normal depth
      cardObj.setDepth(50);

      console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to deck`);
    });
  }

  /**
   * Move the top card from deck to trash
   * Moves card to trash pile with animation, counts down deck, counts up trash
   * @param owner - "player" or "opponent"
   */
  private moveDeckToTrash(owner: CardOwner): void {
    console.log(`🗑️ [BattleBoard] Moving ${owner} deck card to trash...`);

    // Find FIRST card in deck position (visually on top, since first rendered last = top)
    const deckCards = this.playersCards.getDeckCards(owner);
    const deckCard = deckCards[0];

    if (!deckCard) {
      console.log(`[BattleBoard] ${owner} deck is empty, cannot move`);
      return;
    }

    if (!deckCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} deck has no visual object`);
      return;
    }

    console.log(
      `[BattleBoard] Moving ${deckCard.cardData.name} from deck to trash`,
    );

    const cardObj = deckCard.cardObject;
    const oldPosition = deckCard.position;

    // Remove card from deck group
    const deckGroup =
      owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
    if (deckGroup) {
      deckGroup.remove(cardObj);
    }

    // Get trash pile zone position
    const trashZoneKey =
      owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position immediately
    deckCard.position = "trash";

    // Update visual counts immediately
    this.updateDeckCountText();

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles flip, state change, and movement
    // Trash cards are face up and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      "pilled", // Trash cards use pilled state
      true, // Trash cards are face up
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Add card to trash group
      const trashGroup =
        owner === "player" ? this.playerTrashGroup : this.opponentTrashGroup;
      if (trashGroup) {
        trashGroup.add(cardObj);
      }

      console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to trash`);
    });
  }

  /**
   * Move the top DP card to hand (cycle on click)
   * Finds first empty hand slot and moves the top DP card there
   * @param owner - "player" or "opponent"
   */
  private moveDPToHand(owner: CardOwner): void {
    console.log(`🎴 [BattleBoard] Moving ${owner} DP card to hand...`);

    // Find the top card in DP pile (highest index: dp-7, dp-6, ..., dp-0)
    let topDPCard: ClientCard | null = null;
    for (let i = 7; i >= 0; i--) {
      const dpPos = `dp-${i}` as CardPosition;
      const card = this.playersCards.getCard(owner, dpPos);
      if (card) {
        topDPCard = card;
        break;
      }
    }

    if (!topDPCard) {
      console.log(`[BattleBoard] ${owner} DP pile is empty, cannot move`);
      return;
    }

    // Find first empty hand slot
    let emptyHandSlot: CardPosition | null = null;
    for (let i = 0; i < 7; i++) {
      const handPos = `hand-${i}` as CardPosition;
      if (!this.playersCards.getCard(owner, handPos)) {
        emptyHandSlot = handPos;
        break;
      }
    }

    if (!emptyHandSlot) {
      console.log(`[BattleBoard] ${owner} hand is full, cannot move`);
      return;
    }

    if (!topDPCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} DP has no visual object`);
      return;
    }

    // Double-check that the target hand slot is actually empty
    const targetHandCard = this.playersCards.getCard(owner, emptyHandSlot);
    if (targetHandCard) {
      console.log(
        `[BattleBoard] ${owner} ${emptyHandSlot} is already occupied, cannot move`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${topDPCard.cardData.name} from DP to ${emptyHandSlot}`,
    );

    const cardObj = topDPCard.cardObject;
    const oldPosition = topDPCard.position;
    const handSlotIndex = parseInt(emptyHandSlot.split("-")[1]!);

    // Remove card from DP group
    const dpGroup =
      owner === "player" ? this.playerDPGroup : this.opponentDPGroup;
    if (dpGroup) {
      dpGroup.remove(cardObj);
    }

    // Get target hand zone position
    const handZoneKey =
      owner === "player"
        ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
        : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);
    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update position immediately
    topDPCard.position = emptyHandSlot;

    // Update visual displays
    this.updateDeckCountText();
    this.updateDPDisplay();

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles state change and movement
    // Hand cards use normal state and keep their current face state
    cardObj.transition(
      { x: targetX, y: targetY },
      "normal", // Hand cards use normal state
      undefined, // Keep current face state
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Add card to hand group
      const handGroup =
        owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
      if (handGroup) {
        handGroup.add(cardObj);
      }

      // Refresh remaining DP card depths
      this.refreshDPCardDepths(owner);

      console.log(
        `✅ [BattleBoard] Card moved from ${oldPosition} to ${emptyHandSlot}`,
      );
    });
  }

  /**
   * Move a card from hand to support position
   * Only works if support is visible for that owner
   * @param owner - "player" or "opponent"
   * @param source - Hand position (e.g., "hand-0")
   */
  private moveHandToSupport(owner: CardOwner, source: CardPosition): void {
    console.log(
      `🎴 [BattleBoard] Moving ${owner} card from ${source} to support...`,
    );

    // Check if support is visible
    const supportVisible =
      owner === "player"
        ? this.playerSupportVisible
        : this.opponentSupportVisible;
    if (!supportVisible) {
      console.log(`[BattleBoard] ${owner} support is not visible, cannot move`);
      return;
    }

    // Find card at source position
    const card = this.playersCards.getCard(owner, source);

    if (!card) {
      console.log(`[BattleBoard] No card at ${owner} ${source}, ignoring`);
      return;
    }

    if (!card.cardObject) {
      console.log(
        `[BattleBoard] Card at ${owner} ${source} has no visual object`,
      );
      return;
    }

    // Check if support slot is already occupied
    const supportCard = this.playersCards.getSupportCard(owner);
    if (supportCard) {
      console.log(
        `[BattleBoard] ${owner} support slot is already occupied, cannot move`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${card.cardData.name} from ${source} to support`,
    );

    const cardObj = card.cardObject;
    const oldPosition = card.position;

    // Remove card from hand group
    const handGroup =
      owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
    if (handGroup) {
      handGroup.remove(cardObj);
    }

    // Get support zone position
    const supportZoneKey =
      owner === "player" ? "PLAYER_SUPPORT_SLOT" : "OPPONENT_SUPPORT_SLOT";
    const supportZone = UI_ZONES[supportZoneKey];
    const targetX = supportZone.x + supportZone.width / 2;
    const targetY = supportZone.y + supportZone.height / 2;

    // Update position immediately
    card.position = "support";

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles movement
    // Support cards stay in normal state and keep their current face state
    cardObj.transition(
      { x: targetX, y: targetY },
      "normal", // Support cards use normal state
      undefined, // Keep current face state
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to support`);
    });
  }

  /**
   * Move the top deck card to support position
   * Only works if support is visible for that owner
   * @param owner - "player" or "opponent"
   */
  private moveDeckToSupport(owner: CardOwner): void {
    console.log(`📦 [BattleBoard] Moving ${owner} deck card to support...`);

    // Check if support is visible
    const supportVisible =
      owner === "player"
        ? this.playerSupportVisible
        : this.opponentSupportVisible;
    if (!supportVisible) {
      console.log(`[BattleBoard] ${owner} support is not visible, cannot move`);
      return;
    }

    // Find FIRST card in deck position (visually on top)
    const deckCards = this.playersCards.getDeckCards(owner);
    const deckCard = deckCards[0];

    if (!deckCard) {
      console.log(`[BattleBoard] ${owner} deck is empty, cannot move`);
      return;
    }

    if (!deckCard.cardObject) {
      console.log(`[BattleBoard] Card at ${owner} deck has no visual object`);
      return;
    }

    // Check if support slot is already occupied
    const supportCard = this.playersCards.getSupportCard(owner);
    if (supportCard) {
      console.log(
        `[BattleBoard] ${owner} support slot is already occupied, cannot move`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${deckCard.cardData.name} from deck to support`,
    );

    const cardObj = deckCard.cardObject;
    const oldPosition = deckCard.position;

    // Remove card from deck group
    const deckGroup =
      owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
    if (deckGroup) {
      deckGroup.remove(cardObj);
    }

    // Get support zone position
    const supportZoneKey =
      owner === "player" ? "PLAYER_SUPPORT_SLOT" : "OPPONENT_SUPPORT_SLOT";
    const supportZone = UI_ZONES[supportZoneKey];
    const targetX = supportZone.x + supportZone.width / 2;
    const targetY = supportZone.y + supportZone.height / 2;

    // Update position immediately
    deckCard.position = "support";

    // Update visual counts
    this.updateDeckCountText();

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles state change and movement
    // Support cards use normal state and keep their current face state (no flip)
    cardObj.transition(
      { x: targetX, y: targetY },
      "normal", // Support cards use normal state
      undefined, // Keep current face state (no flip)
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to support`);
    });
  }

  /**
   * Move the support card to trash
   * @param owner - "player" or "opponent"
   */
  private moveSupportToTrash(owner: CardOwner): void {
    console.log(`🗑️ [BattleBoard] Moving ${owner} support card to trash...`);

    // Find card in support position
    const supportCard = this.playersCards.getSupportCard(owner);

    if (!supportCard) {
      console.log(`[BattleBoard] ${owner} support is empty, cannot move`);
      return;
    }

    if (!supportCard.cardObject) {
      console.log(
        `[BattleBoard] Card at ${owner} support has no visual object`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${supportCard.cardData.name} from support to trash`,
    );

    const cardObj = supportCard.cardObject;
    const oldPosition = supportCard.position;

    // Get trash pile zone position
    const trashZoneKey =
      owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position immediately
    supportCard.position = "trash";

    // Update visual counts
    this.updateDeckCountText();

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles flip, state change, and movement
    // Trash cards are face up and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      "pilled", // Trash cards use pilled state
      true, // Trash cards are face up
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Add card to trash group
      const trashGroup =
        owner === "player" ? this.playerTrashGroup : this.opponentTrashGroup;
      if (trashGroup) {
        trashGroup.add(cardObj);
      }

      console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to trash`);
    });
  }

  /**
   * Move the support card to hand (cycle on click)
   * Finds first empty hand slot and moves the support card there
   * @param owner - "player" or "opponent"
   */
  private moveSupportToHand(owner: CardOwner): void {
    console.log(`🎴 [BattleBoard] Moving ${owner} support card to hand...`);

    // Find card in support position
    const supportCard = this.playersCards.getSupportCard(owner);

    if (!supportCard) {
      console.log(`[BattleBoard] ${owner} support is empty, cannot move`);
      return;
    }

    // Find first empty hand slot
    let emptyHandSlot: CardPosition | null = null;
    for (let i = 0; i < 7; i++) {
      const handPos = `hand-${i}` as CardPosition;
      if (!this.playersCards.getCard(owner, handPos)) {
        emptyHandSlot = handPos;
        break;
      }
    }

    if (!emptyHandSlot) {
      console.log(`[BattleBoard] ${owner} hand is full, cannot move`);
      return;
    }

    if (!supportCard.cardObject) {
      console.log(
        `[BattleBoard] Card at ${owner} support has no visual object`,
      );
      return;
    }

    // Double-check that the target hand slot is actually empty
    const targetHandCard = this.playersCards.getCard(owner, emptyHandSlot);
    if (targetHandCard) {
      console.log(
        `[BattleBoard] ${owner} ${emptyHandSlot} is already occupied, cannot move`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${supportCard.cardData.name} from support to ${emptyHandSlot}`,
    );

    const cardObj = supportCard.cardObject;
    const oldPosition = supportCard.position;
    const handSlotIndex = parseInt(emptyHandSlot.split("-")[1]!);

    // Get target hand zone position
    const handZoneKey =
      owner === "player"
        ? (`PLAYER_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES)
        : (`OPPONENT_HAND_${handSlotIndex + 1}` as keyof typeof UI_ZONES);
    const handZone = UI_ZONES[handZoneKey];
    const targetX = handZone.x + handZone.width / 2;
    const targetY = handZone.y + handZone.height / 2;

    // Update position immediately
    supportCard.position = emptyHandSlot;

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles state change and movement
    // Hand cards use normal state and keep their current face state
    cardObj.transition(
      { x: targetX, y: targetY },
      "normal", // Hand cards use normal state
      undefined, // Keep current face state
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Add card to hand group
      const handGroup =
        owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
      if (handGroup) {
        handGroup.add(cardObj);
      }

      console.log(
        `✅ [BattleBoard] Card moved from ${oldPosition} to ${emptyHandSlot}`,
      );
    });
  }

  /**
   * Move the support card to deck
   * @param owner - "player" or "opponent"
   */
  private moveSupportToDeck(owner: CardOwner): void {
    console.log(`📦 [BattleBoard] Moving ${owner} support card to deck...`);

    // Find card in support position
    const supportCard = this.playersCards.getSupportCard(owner);

    if (!supportCard) {
      console.log(`[BattleBoard] ${owner} support is empty, cannot move`);
      return;
    }

    if (!supportCard.cardObject) {
      console.log(
        `[BattleBoard] Card at ${owner} support has no visual object`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${supportCard.cardData.name} from support to deck`,
    );

    const cardObj = supportCard.cardObject;
    const oldPosition = supportCard.position;

    // Get deck pile zone position
    const deckZoneKey =
      owner === "player" ? "PLAYER_DECK_PILE" : "OPPONENT_DECK_PILE";
    const deckZone = UI_ZONES[deckZoneKey];
    const targetX = deckZone.x + deckZone.width / 2;
    const targetY = deckZone.y + deckZone.height / 2;

    // Update position immediately
    supportCard.position = "deck";

    // Update visual counts
    this.updateDeckCountText();

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles flip, state change, and movement
    // Deck cards are face down and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      "pilled", // Deck cards use pilled state
      false, // Deck cards are face down
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Add card to deck group
      const deckGroup =
        owner === "player" ? this.playerDeckGroup : this.opponentDeckGroup;
      if (deckGroup) {
        deckGroup.add(cardObj);
      }

      console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to deck`);
    });
  }

  /**
   * Move a card from hand to active slot
   * Active slots can hold up to 3 cards (active-0, active-1, active-2)
   * Cards stack horizontally with visual offset
   * @param owner - "player" or "opponent"
   * @param source - Source hand position (hand-0 through hand-3)
   */
  private moveHandToActive(owner: CardOwner, source: CardPosition): void {
    console.log(`🎴 [BattleBoard] Moving ${owner} hand card to active...`);

    // Find card at source hand position
    const handCard = this.playersCards.getCard(owner, source);

    if (!handCard) {
      console.log(`[BattleBoard] ${owner} ${source} is empty, cannot move`);
      return;
    }

    if (!handCard.cardObject) {
      console.log(
        `[BattleBoard] Card at ${owner} ${source} has no visual object`,
      );
      return;
    }

    // Find first available active slot (active-0, active-1, active-2)
    const activePositions: CardPosition[] = [
      "active-0",
      "active-1",
      "active-2",
    ];
    const emptyActiveSlot = activePositions.find((pos) => {
      return !this.playersCards.getCard(owner, pos);
    });

    if (!emptyActiveSlot) {
      console.log(
        `[BattleBoard] ${owner} active slots are full (3/3), cannot move`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${handCard.cardData.name} from ${source} to ${emptyActiveSlot}`,
    );

    const cardObj = handCard.cardObject;
    const oldPosition = handCard.position;

    // Remove card from hand group
    const handGroup =
      owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
    if (handGroup) {
      handGroup.remove(cardObj);
    }

    // Calculate stack offset for multiple active cards
    const activeCards = this.playersCards.getActiveCards(owner);

    // Get active card zone position (handles support slide offset and vertical centering)
    const activeArea =
      owner === "player" ? this.activeAreas!.me : this.activeAreas!.opponent;
    const activeZone = activeArea.getActiveCardZone(activeCards.length);

    const newPos = {
      x: activeZone.x, // Base zone x + stack offset
      y: activeZone.y, // Zone already includes vertical centering
    };

    // Update position immediately
    handCard.position = emptyActiveSlot;

    // Update active digimon info display immediately (text updates before animation)
    this.updateActiveDigimonInfo(owner);

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles movement
    // (transition() will automatically kill any existing tweens)
    // Active cards stay in normal state and keep their current face state
    cardObj.transition(
      { x: newPos.x, y: newPos.y },
      "normal", // Active cards use normal state
      undefined, // Keep current face state
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Add card to active group
      const activeGroup =
        owner === "player" ? this.playerActiveGroup : this.opponentActiveGroup;
      if (activeGroup) {
        activeGroup.add(cardObj);
      }

      console.log(
        `✅ [BattleBoard] Card moved from ${oldPosition} to ${emptyActiveSlot}`,
      );
    });
  }

  /**
   * Move active card back to hand
   * Removes card from active slot and places it back in specified hand position
   * Updates card state and groups
   * @param owner - "player" or "opponent"
   * @param activePosition - Source active position (active-0, active-1, or active-2)
   * @param handPosition - Target hand position (hand-0 through hand-3)
   */
  private moveActiveToHand(
    owner: CardOwner,
    activePosition: CardPosition,
    handPosition: CardPosition,
  ): void {
    console.log(`🔄 [BattleBoard] Moving ${owner} active card back to hand...`);

    // Find card at source active position
    const activeCard = this.playersCards.getCard(owner, activePosition);

    if (!activeCard) {
      console.log(
        `[BattleBoard] ${owner} ${activePosition} is empty, cannot move`,
      );
      return;
    }

    if (!activeCard.cardObject) {
      console.log(
        `[BattleBoard] Card at ${owner} ${activePosition} has no visual object`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${activeCard.cardData.name} from ${activePosition} to ${handPosition}`,
    );

    const cardObj = activeCard.cardObject;
    const oldPosition = activeCard.position;

    // Remove card from active group
    const activeGroup =
      owner === "player" ? this.playerActiveGroup : this.opponentActiveGroup;
    if (activeGroup) {
      activeGroup.remove(cardObj);
    }

    // Get hand zone position (center-based)
    const newPos = this.playersCards.getCardCoordinateByPosition(
      handPosition,
      owner,
      this.playerSupportVisible,
      this.opponentSupportVisible,
    );

    // Update position immediately
    activeCard.position = handPosition;

    // Hide HP before moving (card is no longer in active position)
    cardObj.setDisplayHP(false);

    // Update active digimon info display immediately (text updates before animation)
    this.updateActiveDigimonInfo(owner);

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles movement
    // (transition() will automatically kill any existing tweens)
    // Hand cards stay in normal state and keep their current face state
    cardObj.transition(
      { x: newPos.x, y: newPos.y },
      "normal", // Hand cards use normal state
      undefined, // Keep current face state
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Add card to hand group
      const handGroup =
        owner === "player" ? this.playerHandGroup : this.opponentHandGroup;
      if (handGroup) {
        handGroup.add(cardObj);
      }

      console.log(
        `✅ [BattleBoard] Card moved from ${oldPosition} to ${handPosition}`,
      );
    });
  }

  /**
   * Move the top active card to trash
   * Removes cards from top of stack (active-2, then active-1, then active-0)
   * Flips to face up if face down before moving to trash
   * @param owner - "player" or "opponent"
   */
  private moveActiveToTrash(owner: CardOwner): void {
    console.log(`🗑️ [BattleBoard] Moving ${owner} active card to trash...`);

    // Find top active card (check from highest to lowest: active-2 → active-1 → active-0)
    let topActiveCard: ClientCard | null = null;
    for (const pos of ["active-2", "active-1", "active-0"] as CardPosition[]) {
      const card = this.playersCards.getCard(owner, pos);
      if (card) {
        topActiveCard = card;
        break; // Found the top card
      }
    }

    if (!topActiveCard) {
      console.log(`[BattleBoard] ${owner} active slots are empty, cannot move`);
      return;
    }

    if (!topActiveCard.cardObject) {
      console.log(
        `[BattleBoard] Card at ${owner} ${topActiveCard.position} has no visual object`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Moving ${topActiveCard.cardData.name} from ${topActiveCard.position} to trash`,
    );

    const cardObj = topActiveCard.cardObject;
    const oldPosition = topActiveCard.position;

    // Remove card from active group
    const activeGroup =
      owner === "player" ? this.playerActiveGroup : this.opponentActiveGroup;
    if (activeGroup) {
      activeGroup.remove(cardObj);
    }

    // Get trash pile zone position
    const trashZoneKey =
      owner === "player" ? "PLAYER_TRASH_PILE" : "OPPONENT_TRASH_PILE";
    const trashZone = UI_ZONES[trashZoneKey];
    const targetX = trashZone.x + trashZone.width / 2;
    const targetY = trashZone.y + trashZone.height / 2;

    // Update position immediately
    topActiveCard.position = "trash";

    // Update visual counts
    this.updateDeckCountText();

    // Update active digimon info display immediately (text updates before animation)
    this.updateActiveDigimonInfo(owner);

    // Bring card to top during animation
    this.bringToTop(cardObj);

    // Use Card's transition() method - handles flip, state change, and movement
    // Trash cards are face up and in pilled state
    cardObj.transition(
      { x: targetX, y: targetY },
      "pilled", // Trash cards use pilled state
      true, // Trash cards are face up
      400, // duration
    );

    // Wait for animation to complete
    this.scene.time.delayedCall(450, () => {
      // Add card to trash group
      const trashGroup =
        owner === "player" ? this.playerTrashGroup : this.opponentTrashGroup;
      if (trashGroup) {
        trashGroup.add(cardObj);
      }

      console.log(`✅ [BattleBoard] Card moved from ${oldPosition} to trash`);
    });
  }

  /**
   * Flip the support card (toggle between face up and face down)
   * Only works if there is a card in the support slot
   * @param owner - "player" or "opponent"
   */
  private flipSupport(owner: CardOwner): void {
    console.log(`🔄 [BattleBoard] Flipping ${owner} support card...`);

    // Find card in support position
    const supportCard = this.playersCards.getSupportCard(owner);

    if (!supportCard) {
      console.log(`[BattleBoard] ${owner} support is empty, cannot flip`);
      return;
    }

    if (!supportCard.cardObject) {
      console.log(
        `[BattleBoard] Card at ${owner} support has no visual object`,
      );
      return;
    }

    console.log(
      `[BattleBoard] Flipping ${supportCard.cardData.name} in support slot`,
    );

    const cardObj = supportCard.cardObject;

    // Flip the card
    cardObj.flip();

    console.log(`✅ [BattleBoard] Support card flipped`);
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
    console.log("📝 [BattleBoard] Creating info text displays...");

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

    console.log("✅ [BattleBoard] Active areas and win indicators created");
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

    console.log(`🎯 [BattleBoard] Turn updated: ${turnText}`);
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

    console.log(`📋 [BattleBoard] Phase updated: ${phase}`);
  }

  /**
   * Update active digimon name and X effect based on top active card
   * Shows info from active-2 → active-1 → active-0 (top card priority)
   * Also manages HP display: only topmost card shows HP
   */
  private updateActiveDigimonInfo(owner: CardOwner): void {
    // Find top active card (check from highest to lowest: active-2 → active-1 → active-0)
    let topActiveCard: ClientCard | null = null;
    for (const pos of ["active-2", "active-1", "active-0"] as CardPosition[]) {
      const card = this.playersCards.getCard(owner, pos);
      if (card) {
        topActiveCard = card;
        break; // Found the top card
      }
    }

    // Turn off HP display for ALL active cards first
    for (const pos of ["active-2", "active-1", "active-0"] as CardPosition[]) {
      const card = this.playersCards.getCard(owner, pos);
      if (card && card.cardObject) {
        card.cardObject.setDisplayHP(false);
      }
    }

    // Get active area wrapper
    const activeArea =
      owner === "player" ? this.activeAreas?.me : this.activeAreas?.opponent;

    if (topActiveCard && activeArea) {
      // Update with top card's data (all caps)
      activeArea.digimonName.setText(
        (topActiveCard.cardData.name || "").toUpperCase(),
      );
      activeArea.xEffect.setText(
        (topActiveCard.cardData.xEffect || "").toUpperCase(),
      );

      // Update attack powers with animation
      this.setAttackPower(owner, "C", topActiveCard.cardData.cPow);
      this.setAttackPower(owner, "T", topActiveCard.cardData.tPow);
      this.setAttackPower(owner, "X", topActiveCard.cardData.xPow);

      // Show HP for topmost active card only
      if (topActiveCard.cardObject) {
        // Enable display first (makes it visible), then set HP (animates counting)
        console.log(
          `🔍 [BattleBoard] Setting HP for ${topActiveCard.cardData.name}:`,
          `cardData.hp=${topActiveCard.cardData.hp}`,
          `Card._HP=${topActiveCard.cardObject.getHP()}`,
        );
        topActiveCard.cardObject.setDisplayHP(true);
        topActiveCard.cardObject.setHP(topActiveCard.cardData.hp);
        console.log(
          `✅ [BattleBoard] HP display enabled for top ${owner} active card: ${topActiveCard.cardData.name} (HP: ${topActiveCard.cardData.hp})`,
        );
      }
    } else if (activeArea) {
      // No active cards, clear text and reset attack powers
      activeArea.digimonName.setText("");
      activeArea.xEffect.setText("");

      this.setAttackPower(owner, "C", 0);
      this.setAttackPower(owner, "T", 0);
      this.setAttackPower(owner, "X", 0);
    }
  }

  /**
   * Set attack power with animated counting
   * @param owner - "player" or "opponent"
   * @param type - "C", "T", or "X" attack type
   * @param value - New attack power value
   */
  private setAttackPower(
    owner: CardOwner,
    type: "C" | "T" | "X",
    value: number,
  ): void {
    const activeArea =
      owner === "player" ? this.activeAreas?.me : this.activeAreas?.opponent;
    if (!activeArea) return;

    // Update with animation (500ms duration to match original behavior)
    if (type === "C") {
      activeArea.attackC.updateValue(value, 500);
    } else if (type === "T") {
      activeArea.attackT.updateValue(value, 500);
    } else {
      activeArea.attackX.updateValue(value, 500);
    }
  }

  get<K extends keyof this>(key: K): this[K] {
    return this[key];
  }

  /**
   * Set HP for top active card (for debug/testing)
   * @param owner - "player" or "opponent"
   * @param hp - New HP value
   */
  private setActiveHP(owner: CardOwner, hp: number): void {
    // Find top active card (check from highest to lowest: active-2 → active-1 → active-0)
    let topActiveCard: ClientCard | null = null;
    for (const pos of ["active-2", "active-1", "active-0"] as CardPosition[]) {
      const card = this.playersCards.getCard(owner, pos);
      if (card) {
        topActiveCard = card;
        break; // Found the top card
      }
    }

    if (topActiveCard && topActiveCard.cardObject) {
      topActiveCard.cardObject.setHP(hp);
      console.log(
        `✅ [BattleBoard] HP updated for top ${owner} active card: ${topActiveCard.cardData.name} (HP: ${hp})`,
      );
    } else {
      console.log(
        `⚠️ [BattleBoard] No active card found for ${owner}, cannot update HP`,
      );
    }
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
    this.numberBoxes.me.deck.updateValue(
      this.playersCards.getDeckCount("player"),
    );
    this.numberBoxes.me.trash.updateValue(
      this.playersCards.getTrashCount("player"),
    );
    this.numberBoxes.opponent.deck.updateValue(
      this.playersCards.getDeckCount("opponent"),
    );
    this.numberBoxes.opponent.trash.updateValue(
      this.playersCards.getTrashCount("opponent"),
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
    // Get DP cards sorted by slot number (descending) using helper method
    const dpCards = this.playersCards.getDPCardsSorted(owner);

    // Set depths sequentially (higher slot = lower depth = behind, lower slot = higher depth = on top)
    dpCards.forEach((card, index) => {
      if (card.cardObject) {
        card.cardObject.setDepth(50 + index);
      }
    });
  }

  /**
   * Update DP display (total DP points and indicators)
   * Calculates total DP from cards in DP pile (sum of dpb property)
   * Lights up indicators based on number of cards in DP pile (max 8)
   * Animates the DP number counting up or down
   */
  private updateDPDisplay(): void {
    // Calculate player total DP using helper method
    const playerTotalDP = this.playersCards.getDPTotal("player");
    const playerCardCount = this.playersCards.getDPCount("player");

    // Update player DP total and indicators using activeAreas wrapper
    if (this.activeAreas?.me) {
      this.activeAreas.me.dpTotal.updateValue(playerTotalDP, 300);
      this.activeAreas.me.updateDPIndicators(playerCardCount);
    }

    // Calculate opponent total DP using helper method
    const opponentTotalDP = this.playersCards.getDPTotal("opponent");
    const opponentCardCount = this.playersCards.getDPCount("opponent");

    // Update opponent DP total and indicators using activeAreas wrapper
    if (this.activeAreas?.opponent) {
      this.activeAreas.opponent.dpTotal.updateValue(opponentTotalDP, 300);
      this.activeAreas.opponent.updateDPIndicators(opponentCardCount);
    }

    console.log(
      `📊 [BattleBoard] DP updated - Player: ${playerTotalDP} (${playerCardCount} cards), Opponent: ${opponentTotalDP} (${opponentCardCount} cards)`,
    );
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
   * @param owner - "player" or "opponent"
   * @param visible - Whether support should be visible
   * @param duration - Animation duration in ms (default: 400)
   */
  public setSupportVisible(
    owner: CardOwner,
    visible: boolean,
    duration: number = 400,
  ): void {
    const currentVisible =
      owner === "player"
        ? this.playerSupportVisible
        : this.opponentSupportVisible;

    if (currentVisible === visible) {
      return;
    }

    console.log(
      `🎬 [BattleBoard] ${owner} support: ${currentVisible} → ${visible}`,
    );

    // Update visibility state
    if (owner === "player") {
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
   * @deprecated Use setSupportVisible("player", visible, duration) instead
   */
  public setPlayerSupportVisible(
    visible: boolean,
    duration: number = 400,
  ): void {
    this.setSupportVisible("player", visible, duration);
  }

  /**
   * @deprecated Use setSupportVisible("opponent", visible, duration) instead
   */
  public setOpponentSupportVisible(
    visible: boolean,
    duration: number = 400,
  ): void {
    this.setSupportVisible("opponent", visible, duration);
  }

  /**
   * Reposition all cards for a specific owner to match updated zone positions
   * Used when support visibility changes and zones shift
   * @param owner - "player" or "opponent"
   * @param duration - Animation duration in ms (default: 400)
   */
  private repositionViewsDueToSupport(
    owner: CardOwner,
    duration: number = 400,
  ): void {
    console.log(
      `🔄 [BattleBoard] Repositioning ${owner} cards and UI elements for zone shift...`,
    );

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
        position.startsWith("active-") ||
        position.startsWith("dp-") ||
        position === "support";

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
      owner === "player" ? this.activeAreas?.me : this.activeAreas?.opponent;
    const visible =
      owner === "player"
        ? this.playerSupportVisible
        : this.opponentSupportVisible;

    if (activeArea) {
      activeArea.setSupportVisible(visible, duration);
    }

    console.log(
      `✅ [BattleBoard] Repositioned ${cards.length} ${owner} cards and UI elements`,
    );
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

    console.log("🔄 [BattleBoard] Turn indicator created at player position");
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
      this.gameData.me.isTurn = turn === "player";
      this.gameData.opponent.isTurn = turn === "opponent";

      // Update turn info text with animation
      this.updateTurnInfo();
    }

    // Get target zone based on turn
    const targetZone =
      turn === "player"
        ? UI_ZONES.PLAYER_TURN_INDICATOR
        : UI_ZONES.OPPONENT_TURN_INDICATOR;

    const targetY = targetZone.y + targetZone.height / 2;

    // Move indicator to new position with tween
    this.turnIndicator.moveTo(targetY, 500);

    console.log(`🔄 [BattleBoard] Turn switched to: ${turn}`);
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
   * @param playerId - Player who drew the card
   * @param cardUniqueId - Unique ID of the card instance
   * @param handSlot - Hand slot number (1-4)
   */
  public queueCardDraw(
    playerId: string,
    cardUniqueId: string,
    handSlot: number,
  ): void {
    const event: AnimationEvent = {
      type: "card_drawn",
      data: { playerId, cardUniqueId, handSlot } as CardDrawnData,
    };
    this.animationQueue.push(event);
    console.log(
      `📋 Queued card_drawn animation (queue size: ${this.animationQueue.length})`,
    );
  }

  /**
   * Queue a card discard animation
   * @param playerId - Player who discarded the card
   * @param cardUniqueId - Unique ID of the card instance
   * @param handSlot - Hand slot number (1-4)
   */
  public queueCardDiscard(
    playerId: string,
    cardUniqueId: string,
    handSlot: number,
  ): void {
    const event: AnimationEvent = {
      type: "card_discarded",
      data: { playerId, cardUniqueId, handSlot } as CardDiscardedData,
    };
    this.animationQueue.push(event);
    console.log(
      `📋 Queued card_discarded animation (queue size: ${this.animationQueue.length})`,
    );
  }

  /**
   * Queue a mulligan prompt
   * @param question - Question text
   * @param buttons - Button labels (e.g., ["Redraw", "Keep"])
   */
  public queueMulliganPrompt(question: string, buttons: string[]): void {
    const event: AnimationEvent = {
      type: "mulligan_prompt",
      data: { question, buttons } as MulliganPromptData,
    };
    this.animationQueue.push(event);
    console.log(
      `📋 Queued mulligan_prompt (queue size: ${this.animationQueue.length})`,
    );
  }

  /**
   * Queue select active digimon prompt
   * @param selectableHandSlots - Array of selectable hand slot numbers (1-4)
   */
  public queueSelectActiveDigimon(selectableHandSlots: number[]): void {
    const event: AnimationEvent = {
      type: "select_active_digimon",
      data: { selectableHandSlots } as SelectActiveDigimonData,
    };
    this.animationQueue.push(event);
    console.log(
      `📋 Queued select_active_digimon (queue size: ${this.animationQueue.length})`,
    );
  }

  /**
   * Handle select active digimon from queue (after animations complete)
   * Adds 500ms delay to ensure tweens are fully finished and transform matrix settled
   * @param data - Select active digimon data
   */
  private async handleSelectActiveDigimonQueued(
    data: SelectActiveDigimonData,
  ): Promise<void> {
    console.log(
      `🎯 Processing queued select_active_digimon: ${data.selectableHandSlots}`,
    );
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

    console.log(`🎬 Processing animation: ${event.type}`);

    try {
      switch (event.type) {
        case "card_drawn":
          await this.animateCardDraw(event.data as CardDrawnData);
          break;

        case "card_played":
          // TODO: Implement card play animation
          console.log("TODO: Implement card_played animation");
          break;

        case "card_attacked":
          // TODO: Implement card attack animation
          console.log("TODO: Implement card_attacked animation");
          break;

        case "card_damaged":
          // TODO: Implement card damage animation
          console.log("TODO: Implement card_damaged animation");
          break;

        case "card_destroyed":
          // TODO: Implement card destroy animation
          console.log("TODO: Implement card_destroyed animation");
          break;

        case "card_discarded":
          await this.animateCardDiscard(event.data as CardDiscardedData);
          break;

        case "mulligan_prompt":
          await this.showMulliganPrompt(event.data as MulliganPromptData);
          break;

        case "select_active_digimon":
          await this.handleSelectActiveDigimonQueued(
            event.data as SelectActiveDigimonData,
          );
          break;

        default:
          console.warn(`Unknown animation type: ${(event as any).type}`);
      }
    } catch (error) {
      console.error(`Error processing animation ${event.type}:`, error);
    } finally {
      this.isProcessingQueue = false;
      console.log(
        `✅ Animation complete (${this.animationQueue.length} remaining)`,
      );
    }
  }

  /**
   * Show mulligan prompt with buttons
   * @param data - Mulligan prompt data
   */
  private async showMulliganPrompt(data: MulliganPromptData): Promise<void> {
    const { question, buttons } = data;

    // Update phase info
    this.updatePhaseInfo("Mulligan");

    console.log(`❓ Showing mulligan prompt: ${question}`);
    console.log(`   Buttons: ${buttons.join(", ")}`);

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
          console.log(`📤 User clicked button: ${buttonText} -> ${choice}`);
          console.log(`📤 BattleWS state:`, {
            socketId: battleWS.socketId,
            playerId: battleWS.playerId,
            roomId: battleWS.roomId,
            isConnected: battleWS.isConnectionActive(),
          });

          try {
            battleWS.sendMulliganResponse(choice);
            console.log(`✅ Mulligan response sent successfully`);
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
        this.scene.scale.height / 2, // Center Y
        [question], // Text lines
        dialogOptions, // Buttons
        {
          fontSize: "24px",
          fontFamily: FONTS.UI,
          color: "#ffffff",
        },
        30, // Padding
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
    console.log(
      `🎯 [BattleBoard] Select Active Digimon - selectable slots:`,
      selectableHandSlots,
    );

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
      const handPosition: CardPosition = `hand-${handIndex}` as CardPosition;

      // Get the card at this position
      const card = this.playersCards.getCard("player", handPosition);
      if (!card || !card.cardObject) {
        console.warn(`[BattleBoard] No card found at ${handPosition}`);
        return;
      }

      console.log(
        `   Card at ${handPosition}: ${card.cardData.name} (level: ${card.cardData.level})`,
      );

      // Determine badge type based on card level
      let badgeType: "ok" | "half" | "quarter";
      if (card.cardData.level === "R" || card.cardData.isPartner) {
        badgeType = "ok"; // Rookie or Partner - no penalty
      } else if (card.cardData.level === "C") {
        badgeType = "half"; // Champion - 50% penalty
      } else if (card.cardData.level === "U") {
        badgeType = "quarter"; // Ultimate - 25% penalty
      } else {
        // Armor (A) - treat as Rookie (no penalty)
        badgeType = "ok";
      }

      console.log(`   Setting ${badgeType} badge on ${card.cardData.name}`);

      // Show badge
      card.cardObject.setBadge(badgeType);

      // Add click handler - Card is already interactive via its internal interactiveRect
      const clickHandler = () => {
        console.log(
          `🖱️ [BattleBoard] Player clicked ${card.cardData.name} at slot ${handSlot}`,
        );

        // Clear all badges and remove click handlers
        selectableHandSlots.forEach((slot) => {
          const idx = slot - 1;
          const pos: CardPosition = `hand-${idx}` as CardPosition;
          const c = this.playersCards.getCard("player", pos);
          if (c?.cardObject) {
            c.cardObject.setBadge(null);
            c.cardObject.off("pointerdown");
          }
        });

        // Send selection to server
        battleWS.sendActiveDigimonSelection(handSlot);
        console.log(`📤 Sent active digimon selection: slot ${handSlot}`);
      };

      // Card already has interactive setup, just add listener
      card.cardObject.once("pointerdown", clickHandler);
    });
  }

  /**
   * Handle opponent selecting their active Digimon
   * Shows status message but does NOT make cards clickable
   *
   * @param opponentName - Name of the opponent who is selecting
   */
  public handleOpponentSelectingDigimon(opponentName: string): void {
    console.log(
      `👀 [BattleBoard] ${opponentName} is selecting their active Digimon`,
    );

    // Update phase info to show opponent is selecting
    this.updatePhaseInfo(`${opponentName} Selecting`);
  }

  /**
   * Handle Set Digimon signal from server
   * Animates moving card from hand to active and shows confirmation dialog
   * Server sends penalized card data - client just displays it
   *
   * @param data - Set digimon message data with penalized stats from server
   */
  public async handleSetDigimon(data: {
    handPosition: number;
    cardUniqueId: string;
    cardData: import("@db/schema").MasterCard & { uniqueId: string };
    penaltyFlag: "half" | "quarter" | null;
  }): Promise<void> {
    console.log(
      `📋 [BattleBoard] Set Digimon: ${data.cardData.name} from hand slot ${data.handPosition}`,
    );
    console.log(`   Penalty: ${data.penaltyFlag || "none"}`);
    console.log(
      `   Server cardData HP: ${data.cardData.hp}, DPR: ${data.cardData.dpr}, DPB: ${data.cardData.dpb}`,
    );

    // Get the card from hand position
    const handIndex = data.handPosition - 1; // Convert 1-indexed to 0-indexed
    const handPosition: CardPosition = `hand-${handIndex}` as CardPosition;
    const card = this.playersCards.getCard("player", handPosition);

    if (!card || !card.cardObject) {
      console.error(
        `❌ Card or card object not found in hand position ${data.handPosition}`,
      );
      return;
    }

    // Update card data with server's calculated values (includes penalties if any)
    // Note: Server calculates penalties, client just displays
    card.cardData = {
      ...data.cardData,
      isDigimon: data.cardData.type !== "option",
      isOption: data.cardData.type === "option",
    };

    console.log(
      `🔍 [BattleBoard] After updating card.cardData: HP=${card.cardData.hp}`,
    );

    // Update Card object's internal data (including _HP for display)
    card.cardObject.setCardData(card.cardData);

    console.log(
      `🔍 [BattleBoard] After setCardData: Card._HP=${card.cardObject.getHP()}`,
    );

    // Move card from hand to active using existing method
    // This will automatically:
    // - Find first available active slot
    // - Update position
    // - Call updateActiveDigimonInfo() which handles HP display
    // - Use transition() for smooth animation
    this.moveHandToActive("player", handPosition);

    // Show confirmation dialog after 1s delay to let animation and HP counting complete
    this.scene.time.delayedCall(1000, () => {
      const battleWS = this.scene.registry.get("battleWS");

      const dialogOptions: DialogOption[] = [
        {
          text: "Yes",
          callback: () => {
            console.log(
              `✅ Player confirmed - keeping ${data.cardData.name} as active`,
            );
            // Send confirmation to server
            battleWS.sendPreparationResponse(true);
          },
        },
        {
          text: "No",
          callback: () => {
            console.log(
              `🔄 Player declined - moving ${data.cardData.name} back to hand`,
            );

            // Find which active slot the card ended up in
            const activePositions: CardPosition[] = [
              "active-0",
              "active-1",
              "active-2",
            ];
            const currentActivePosition = activePositions.find(
              (pos) => this.playersCards.getCard("player", pos) === card,
            );

            if (currentActivePosition) {
              // Move card back to hand using existing method
              // This will automatically:
              // - Update position
              // - Call updateActiveDigimonInfo() which clears HP display
              // - Use transition() for smooth animation
              this.moveActiveToHand(
                "player",
                currentActivePosition,
                handPosition,
              );
            } else {
              console.error(`❌ Could not find card in active slots`);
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
        this.scene.scale.height / 2, // Center Y
        ["End Preparation phase?"], // Text lines
        dialogOptions, // Buttons
        {
          fontSize: "24px",
          fontFamily: FONTS.UI,
          color: "#ffffff",
        },
        30, // Padding
        undefined, // No onDismiss callback (buttons handle resolution)
        false, // Don't allow click to dismiss (must choose an option)
        0, // No auto-dismiss (must choose an option)
      );

      dialog.show();
    });
  }

  /**
   * Handle opponent card movement notification
   * Called when server notifies us that opponent moved a card
   * @param data - Card movement data from server
   */
  public handleOpponentCardMoved(data: {
    playerId: string;
    cardUniqueId: string;
    fromPosition: string;
    toPosition: string;
  }): void {
    console.log(
      `🔄 [BattleBoard] Opponent card moved: ${data.cardUniqueId} from ${data.fromPosition} to ${data.toPosition}`,
    );

    const owner: CardOwner = "opponent";

    // Parse positions
    const from = data.fromPosition as CardPosition;
    const to = data.toPosition as CardPosition;

    // Determine movement type and execute appropriate animation
    if (from.startsWith("hand-") && to.startsWith("active-")) {
      // Hand → Active
      console.log(`   ▶️ Opponent moving card from hand to active`);
      this.moveHandToActive(owner, from);
    } else if (from.startsWith("active-") && to.startsWith("hand-")) {
      // Active → Hand (canceled)
      console.log(`   ◀️ Opponent moving card back to hand (canceled)`);
      this.moveActiveToHand(owner, from, to);
    } else {
      console.warn(`   ⚠️ Unknown card movement: ${from} → ${to}`);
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
