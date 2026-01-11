import { create } from "zustand";

/**
 * BattleBoard State Interface
 * Stores game state data (card IDs, counts, strings)
 * Phaser Card objects are managed separately in BattleBoard class
 */
interface BattleBoardState {
  // Info area displays (6 text zones)
  infoTop: string;
  infoBottom: string;
  opponentInfo1: string;
  opponentInfo2: string;
  playerInfo1: string;
  playerInfo2: string;

  // Player state
  playerIsTurn: boolean;
  playerName: string;
  playerDeckName: string;
  playerDeckCount: number; // Number of cards in deck
  playerTrashCount: number; // Number of cards in trash
  playerDPCount: number; // Current DP count (0-8)
  playerDeck: string[]; // Array of card IDs in deck
  playerTrash: string[]; // Array of card IDs in trash
  playerDP: string[]; // Array of card IDs in DP pile
  playerHands: Record<number, string | null>; // Hand positions (0-3) -> card ID or null
  playerActives: string[]; // Stack of card IDs in active area
  playerTopDP: string | null; // Card ID of top DP pile card
  playerTopTrash: string | null; // Card ID of top trash card

  // Opponent state
  opponentIsTurn: boolean;
  opponentName: string;
  opponentDeckName: string;
  opponentDeckCount: number;
  opponentTrashCount: number;
  opponentDPCount: number;
  opponentDeck: string[];
  opponentTrash: string[];
  opponentDP: string[];
  opponentHands: Record<number, string | null>;
  opponentActives: string[];
  opponentTopDP: string | null;
  opponentTopTrash: string | null;

  // Win indicators (0-3 for each player)
  playerWinCount: number;
  opponentWinCount: number;

  // Support visibility
  playerSupportVisible: boolean;
  opponentSupportVisible: boolean;

  // Debug zone visualization
  zonesVisible: boolean;

  // Actions
  setInfoTop: (info: string) => void;
  setInfoBottom: (info: string) => void;
  setOpponentInfo1: (info: string) => void;
  setOpponentInfo2: (info: string) => void;
  setPlayerInfo1: (info: string) => void;
  setPlayerInfo2: (info: string) => void;

  // Player actions
  setPlayerTurn: (isTurn: boolean) => void;
  setPlayerName: (name: string) => void;
  setPlayerDeckName: (deckName: string) => void;
  setPlayerDeckCount: (count: number) => void;
  setPlayerTrashCount: (count: number) => void;
  setPlayerDPCount: (count: number) => void;
  setPlayerHand: (index: number, cardId: string | null) => void;
  setPlayerActives: (cardIds: string[]) => void;
  setPlayerTopDP: (cardId: string | null) => void;
  setPlayerTopTrash: (cardId: string | null) => void;
  setPlayerWinCount: (count: number) => void;

  // Opponent actions
  setOpponentTurn: (isTurn: boolean) => void;
  setOpponentName: (name: string) => void;
  setOpponentDeckName: (deckName: string) => void;
  setOpponentDeckCount: (count: number) => void;
  setOpponentTrashCount: (count: number) => void;
  setOpponentDPCount: (count: number) => void;
  setOpponentHand: (index: number, cardId: string | null) => void;
  setOpponentActives: (cardIds: string[]) => void;
  setOpponentTopDP: (cardId: string | null) => void;
  setOpponentTopTrash: (cardId: string | null) => void;
  setOpponentWinCount: (count: number) => void;

  // Support visibility actions
  setPlayerSupportVisible: (visible: boolean) => void;
  setOpponentSupportVisible: (visible: boolean) => void;

  // Debug zone visibility
  setZonesVisible: (visible: boolean) => void;

  // Reset state
  reset: () => void;
}

const initialState = {
  infoTop: "Battle Arena",
  infoBottom: "Press Ready to Start",
  opponentInfo1: "Opponent",
  opponentInfo2: "Deck: Unknown",
  playerInfo1: "Player",
  playerInfo2: "Deck: Starter Deck",

  playerIsTurn: false,
  playerName: "Player",
  playerDeckName: "",
  playerDeckCount: 30,
  playerTrashCount: 0,
  playerDPCount: 0,
  playerDeck: [],
  playerTrash: [],
  playerDP: [],
  playerHands: { 0: null, 1: null, 2: null, 3: null },
  playerActives: [],
  playerTopDP: null,
  playerTopTrash: null,
  playerWinCount: 0,

  opponentIsTurn: false,
  opponentName: "Opponent",
  opponentDeckName: "",
  opponentDeckCount: 30,
  opponentTrashCount: 0,
  opponentDPCount: 0,
  opponentDeck: [],
  opponentTrash: [],
  opponentDP: [],
  opponentHands: { 0: null, 1: null, 2: null, 3: null },
  opponentActives: [],
  opponentTopDP: null,
  opponentTopTrash: null,
  opponentWinCount: 0,

  playerSupportVisible: false,
  opponentSupportVisible: false,

  zonesVisible: true, // Debug zones visible by default during development
};

export const useBattleBoardStore = create<BattleBoardState>((set) => ({
  ...initialState,

  // Info actions
  setInfoTop: (info) => set({ infoTop: info }),
  setInfoBottom: (info) => set({ infoBottom: info }),
  setOpponentInfo1: (info) => set({ opponentInfo1: info }),
  setOpponentInfo2: (info) => set({ opponentInfo2: info }),
  setPlayerInfo1: (info) => set({ playerInfo1: info }),
  setPlayerInfo2: (info) => set({ playerInfo2: info }),

  // Player actions
  setPlayerTurn: (isTurn) => set({ playerIsTurn: isTurn }),
  setPlayerName: (name) => set({ playerName: name }),
  setPlayerDeckName: (deckName) => set({ playerDeckName: deckName }),
  setPlayerDeckCount: (count) => set({ playerDeckCount: count }),
  setPlayerTrashCount: (count) => set({ playerTrashCount: count }),
  setPlayerDPCount: (count) => set({ playerDPCount: count }),
  setPlayerHand: (index, cardId) =>
    set((state) => ({
      playerHands: { ...state.playerHands, [index]: cardId },
    })),
  setPlayerActives: (cardIds) => set({ playerActives: cardIds }),
  setPlayerTopDP: (cardId) => set({ playerTopDP: cardId }),
  setPlayerTopTrash: (cardId) => set({ playerTopTrash: cardId }),
  setPlayerWinCount: (count) => set({ playerWinCount: count }),

  // Opponent actions
  setOpponentTurn: (isTurn) => set({ opponentIsTurn: isTurn }),
  setOpponentName: (name) => set({ opponentName: name }),
  setOpponentDeckName: (deckName) => set({ opponentDeckName: deckName }),
  setOpponentDeckCount: (count) => set({ opponentDeckCount: count }),
  setOpponentTrashCount: (count) => set({ opponentTrashCount: count }),
  setOpponentDPCount: (count) => set({ opponentDPCount: count }),
  setOpponentHand: (index, cardId) =>
    set((state) => ({
      opponentHands: { ...state.opponentHands, [index]: cardId },
    })),
  setOpponentActives: (cardIds) => set({ opponentActives: cardIds }),
  setOpponentTopDP: (cardId) => set({ opponentTopDP: cardId }),
  setOpponentTopTrash: (cardId) => set({ opponentTopTrash: cardId }),
  setOpponentWinCount: (count) => set({ opponentWinCount: count }),

  // Support visibility actions
  setPlayerSupportVisible: (visible) => set({ playerSupportVisible: visible }),
  setOpponentSupportVisible: (visible) => set({ opponentSupportVisible: visible }),

  // Debug zone visibility
  setZonesVisible: (visible) => set({ zonesVisible: visible }),

  // Reset
  reset: () => set(initialState),
}));
