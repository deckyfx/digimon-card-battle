/**
 * API client for Digimon Card Battle backend
 */

const API_BASE = "/api";

/**
 * Get image URL - returns local path directly, proxies external URLs
 */
export function getImageUrl(imgSrc: string): string {
  if (!imgSrc) return "";
  // Local images start with /images/ (e.g., /images/cards/001.jpg)
  if (imgSrc.startsWith("/")) {
    return imgSrc;
  }
  // External URLs go through proxy
  return `${API_BASE}/image-proxy?url=${encodeURIComponent(imgSrc)}`;
}

/**
 * Generic fetch wrapper with JSON handling
 */
async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || "Request failed");
  }

  return response.json();
}

// ============ Card Types ============

export interface Card {
  number: string;
  type: "digimon" | "option";
  name: string;
  level: string;
  specialty: string;
  hp: number;
  dpr: number; // Digivolve Point Required
  dpb: number; // Digivolve Point Bonus
  cAttack: string;
  cPow: number;
  tAttack: string;
  tPow: number;
  xAttack: string;
  xPow: number;
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;
  isPartner: boolean;
  imgSrc: string;
}

// ============ Player Types ============

export interface Player {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  winCount: number;
  loseCount: number;
  activeDeckId: string | null;
}

export interface PlayerCard {
  cardId: string;
  numOwned: number;
  winCount: number;
  loseCount: number;
  acquiredDate: string;
  highestHp: number;
  highestC: number;
  highestT: number;
  highestX: number;
}

export interface DeckStatistics {
  totalCards: number;
  digimonCount: number;
  optionCount: number;
  fireCount: number;
  iceCount: number;
  natureCount: number;
  darknessCount: number;
  rareCount: number;
  rCount: number;
  cCount: number;
  uCount: number;
  isValid: boolean;
  isComplete: boolean;
}

export interface PlayerDeck {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  winCount: number;
  loseCount: number;
  cards: string[];
  stats: DeckStatistics;
}

export interface PlayerDetail extends Player {
  cards: PlayerCard[];
  decks: PlayerDeck[];
}

// ============ Partner Types ============

export interface PlayerPartner {
  id: string;
  playerId: string;
  cardId: string;
  slotIndex: number;
  obtainedAt: string;
  updatedAt: string;
  level: number;
  exp: number;
  hp: number;
  dpr: number; // Digivolve Point Required
  dpb: number; // Digivolve Point Bonus
  cPow: number;
  tPow: number;
  xPow: number;
  xEffect: string;
  xEffectSpeed: number;
  support: string;
  supportSpeed: number;
  activeArmorId: string | null;
  // Enriched fields from API
  baseCard?: Card;
  armorCard?: Card | null;
  availableArmors?: string[];
  availableArmorCards?: Card[];
  expToNextLevel?: number;
}

// ============ Card API ============

export const cardsApi = {
  getAll: () => fetchJson<{ cards: Card[]; total: number }>("/cards"),

  getById: (id: string) => fetchJson<Card>(`/cards/${id}`),

  create: (card: Partial<Card>) =>
    fetchJson<Card>("/cards", {
      method: "POST",
      body: JSON.stringify(card),
    }),

  update: (id: string, card: Partial<Card>) =>
    fetchJson<Card>(`/cards/${id}`, {
      method: "PUT",
      body: JSON.stringify(card),
    }),

  delete: (id: string) =>
    fetchJson<{ success: boolean }>(`/cards/${id}`, {
      method: "DELETE",
    }),
};

// ============ Players API ============

export const playersApi = {
  getAll: () => fetchJson<{ players: Player[] }>("/players"),

  getById: (id: string) => fetchJson<PlayerDetail>(`/players/${id}`),

  create: (data: { name: string; partnerCardIds?: string[] }) =>
    fetchJson<Player>("/players", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    fetchJson<{ success: boolean }>(`/players/${id}`, {
      method: "DELETE",
    }),

  setActiveDeck: (playerId: string, deckId: string | null) =>
    fetchJson<Player>(`/players/${playerId}/active-deck`, {
      method: "PUT",
      body: JSON.stringify({ deckId }),
    }),
};

// ============ Decks API ============

export const decksApi = {
  getByPlayer: (playerId: string) =>
    fetchJson<{ decks: PlayerDeck[] }>(`/decks/player/${playerId}`),

  getById: (id: string) => fetchJson<PlayerDeck>(`/decks/${id}`),

  create: (data: { playerId: string; name: string; cards?: string[] }) =>
    fetchJson<PlayerDeck>("/decks", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  update: (id: string, data: { name?: string; cards?: string[] }) =>
    fetchJson<PlayerDeck>(`/decks/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  rename: (id: string, name: string) =>
    fetchJson<PlayerDeck>(`/decks/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),

  delete: (id: string) =>
    fetchJson<{ success: boolean }>(`/decks/${id}`, {
      method: "DELETE",
    }),

  validate: (deckId: string, cardId: string) =>
    fetchJson<{
      cardId: string;
      canAdd: boolean;
      errors: string[];
      currentInDeck: number;
      owned: number;
      maxAllowed: number;
    }>(`/decks/${deckId}/validate`, {
      method: "POST",
      body: JSON.stringify({ cardId }),
    }),
};

// ============ Player Cards API (for debug obtain) ============

export const playerCardsApi = {
  obtain: (playerId: string, cardId: string, quantity: number = 1) =>
    fetchJson<{ success: boolean }>(`/players/${playerId}/cards`, {
      method: "POST",
      body: JSON.stringify({ cardId, quantity }),
    }),
};

// ============ Partners API ============

export const partnersApi = {
  getByPlayer: (playerId: string) =>
    fetchJson<{ partners: PlayerPartner[] }>(`/partners/player/${playerId}`),

  getById: (id: string) => fetchJson<PlayerPartner>(`/partners/${id}`),

  register: (data: { playerId: string; cardId: string; slotIndex: number }) =>
    fetchJson<PlayerPartner>("/partners", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  setArmor: (id: string, activeArmorId: string | null) =>
    fetchJson<PlayerPartner>(`/partners/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ activeArmorId }),
    }),

  addExp: (id: string, amount: number) =>
    fetchJson<PlayerPartner & { levelsGained: number }>(`/partners/${id}/exp`, {
      method: "POST",
      body: JSON.stringify({ amount }),
    }),

  remove: (id: string) =>
    fetchJson<{ message: string; id: string }>(`/partners/${id}`, {
      method: "DELETE",
    }),

  getAvailable: (playerId: string) =>
    fetchJson<{ partners: Card[] }>(`/partners/available/${playerId}`),
};

// ============ Lobby Types ============

export interface LobbyPlayer {
  id: string;
  name: string;
  activeDeckId?: string | null;
}

export interface Lobby {
  id: string;
  name: string;
  status: "waiting" | "in_battle" | "finished";
  hostReady: boolean;
  guestReady: boolean;
  battleId: string | null;
  createdAt: string;
  updatedAt?: string;
  host: LobbyPlayer;
  guest: LobbyPlayer | null;
}

export interface LobbyListItem {
  id: string;
  name: string;
  status: string;
  hostReady: boolean;
  guestReady: boolean;
  createdAt: string;
  host: { id: string; name: string };
  guest: { id: string; name: string } | null;
}

export interface PeekDeckCard {
  number: string;
  name: string;
  type: string;
  level?: string;
  specialty?: string;
  imgSrc?: string;
}

export interface PeekDeck {
  id: string;
  name: string;
  cards: PeekDeckCard[];
}

// ============ Lobbies API ============

export const lobbiesApi = {
  getAll: () => fetchJson<{ lobbies: LobbyListItem[] }>("/lobbies"),

  getById: (id: string) => fetchJson<Lobby>(`/lobbies/${id}`),

  create: (data: { hostPlayerId: string; name: string }) =>
    fetchJson<Lobby>("/lobbies", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  join: (lobbyId: string, playerId: string) =>
    fetchJson<Lobby>(`/lobbies/${lobbyId}/join`, {
      method: "POST",
      body: JSON.stringify({ playerId }),
    }),

  leave: (lobbyId: string, playerId: string) =>
    fetchJson<Lobby | { message: string }>(`/lobbies/${lobbyId}/leave`, {
      method: "POST",
      body: JSON.stringify({ playerId }),
    }),

  setReady: (lobbyId: string, playerId: string, ready: boolean) =>
    fetchJson<Lobby>(`/lobbies/${lobbyId}/ready`, {
      method: "POST",
      body: JSON.stringify({ playerId, ready }),
    }),

  delete: (lobbyId: string, playerId: string) =>
    fetchJson<{ message: string }>(`/lobbies/${lobbyId}`, {
      method: "DELETE",
      body: JSON.stringify({ playerId }),
    }),

  forceLeave: (playerId: string) =>
    fetchJson<{ message: string; cleaned: number }>(`/lobbies/force-leave`, {
      method: "POST",
      body: JSON.stringify({ playerId }),
    }),
};
