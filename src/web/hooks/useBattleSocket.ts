import { useState, useEffect, useRef, useCallback } from "react";

/**
 * Card in battle with full data (matches server BattleCard)
 */
export interface BattleCard {
  id: string;
  number: string;
  name: string;
  type: "digimon" | "option";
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
  imgSrc: string;
}

/**
 * Player's battle state (matches server PlayerBattleState)
 */
export interface PlayerBattleState {
  playerId: string;
  playerName: string;
  deck: BattleCard[];
  hand: BattleCard[];
  dpPile: BattleCard[];
  trash: BattleCard[];
  activeDigimon: BattleCard[]; // Stack of digimon cards (bottom to top: R -> C -> U), only top card attacks
  support: BattleCard | null;
  supportFaceDown: boolean;
  dpTotal: number;
  setupComplete: boolean;
  selectedAttack: "c" | "t" | "x" | null;
  pendingSupportCard: BattleCard | null;
  pendingSupportSource: "hand" | "deck" | null;
}

/**
 * Game phases
 */
export type GamePhase =
  | "waiting"
  | "starting"
  | "draw"
  | "mulligan"
  | "select_active"
  | "prep_armor"
  | "prep_dp"
  | "prep_digivolve"
  | "confirm_end_prep"
  | "select_attack"
  | "select_support"
  | "confirm_support"
  | "calculating_effect"
  | "battle"
  | "end";

/**
 * Action types that server can request from client
 */
export type ActionType =
  | "confirm_hand"
  | "select_active_digimon"
  | "confirm_armor_digivolve"
  | "select_dp_card"
  | "confirm_digivolve"
  | "confirm_end_preparation"
  | "select_attack"
  | "select_support_card"
  | "confirm_support";

/**
 * Full battle state (matches server BattleStateData)
 */
export interface BattleStateData {
  battleId: string;
  phase: GamePhase;
  currentTurn: 1 | 2;
  turnCount: number;
  player1: PlayerBattleState;
  player2: PlayerBattleState;
  winner: 1 | 2 | null;
  winReason: string | null;
}

/**
 * Action required from server
 */
export interface ActionRequired {
  action: ActionType;
  validCardIds?: string[];
  validCards?: BattleCard[];
  armorCard?: BattleCard;
  message?: string;
  canSkip?: boolean;
  canRedraw?: boolean;
}

/**
 * WebSocket message types from server
 */
interface WSBattleState {
  type: "battle_state";
  state: BattleStateData;
}

interface WSPhaseChange {
  type: "phase_change";
  phase: GamePhase;
  currentTurn: 1 | 2;
}

interface WSDrawCards {
  type: "draw_cards";
  playerId: string;
  cards: BattleCard[];
}

interface WSHandUpdate {
  type: "hand_update";
  playerId: string;
  hand: BattleCard[];
}

interface WSDeckUpdate {
  type: "deck_update";
  playerId: string;
  deckCount: number;
}

interface WSTrashUpdate {
  type: "trash_update";
  playerId: string;
  trash: BattleCard[];
}

interface WSDPUpdate {
  type: "dp_update";
  playerId: string;
  dpTotal: number;
  dpPile: BattleCard[];
}

interface WSDigivolve {
  type: "digivolve";
  playerId: string;
  from: BattleCard;
  to: BattleCard;
}

interface WSActionRequired {
  type: "action_required";
  playerId: string;
  action: ActionType;
  options?: {
    validCardIds?: string[];
    validCards?: BattleCard[];
    armorCard?: BattleCard;
    message?: string;
    canSkip?: boolean;
    canRedraw?: boolean;
  };
}

interface WSBattleEnd {
  type: "battle_end";
  winner: 1 | 2;
  reason: string;
}

interface WSError {
  type: "error";
  message: string;
}

interface WSSupportToTrash {
  type: "support_to_trash";
  player1Card: BattleCard | null;
  player2Card: BattleCard | null;
}

type WSMessage =
  | WSBattleState
  | WSPhaseChange
  | WSDrawCards
  | WSHandUpdate
  | WSDeckUpdate
  | WSTrashUpdate
  | WSDPUpdate
  | WSDigivolve
  | WSSupportToTrash
  | WSActionRequired
  | WSBattleEnd
  | WSError;

/**
 * Hook return type
 */
interface UseBattleSocketReturn {
  battleState: BattleStateData | null;
  myPlayerNumber: 1 | 2 | null;
  connected: boolean;
  error: string | null;
  battleEnd: { winner: 1 | 2; reason: string } | null;
  actionRequired: ActionRequired | null;
  // Actions
  sendMulliganDecision: (keepHand: boolean) => void;
  selectActiveDigimon: (cardId: string) => void;
  sendArmorDigivolveDecision: (accept: boolean) => void;
  selectDPCard: (cardId: string | null) => void;
  sendDigivolveDecision: (cardId: string | null) => void;
  sendEndPreparationDecision: (confirm: boolean) => void;
  selectAttack: (attack: "c" | "t" | "x") => void;
  selectSupportCard: (cardId: string | null, source: "hand" | "deck") => void;
  confirmSupportDecision: (confirm: boolean) => void;
}

/**
 * Custom hook for battle WebSocket connection
 */
export function useBattleSocket(
  battleId: string,
  playerId: string
): UseBattleSocketReturn {
  const [battleState, setBattleState] = useState<BattleStateData | null>(null);
  const [myPlayerNumber, setMyPlayerNumber] = useState<1 | 2 | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [battleEnd, setBattleEnd] = useState<{
    winner: 1 | 2;
    reason: string;
  } | null>(null);
  const [actionRequired, setActionRequired] = useState<ActionRequired | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/battle`);

    ws.onopen = () => {
      console.log("[Battle WS] Connected");
      setConnected(true);
      setError(null);

      // Join the battle
      ws.send(
        JSON.stringify({
          type: "join_battle",
          battleId,
          playerId,
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg: WSMessage = JSON.parse(event.data);
        console.log("[Battle WS] Received:", msg.type, msg);

        switch (msg.type) {
          case "battle_state":
            setBattleState(msg.state);
            // Determine which player number we are
            if (msg.state.player1.playerId === playerId) {
              setMyPlayerNumber(1);
            } else if (msg.state.player2.playerId === playerId) {
              setMyPlayerNumber(2);
            }
            break;

          case "phase_change":
            setBattleState((prev) =>
              prev
                ? { ...prev, phase: msg.phase, currentTurn: msg.currentTurn }
                : prev
            );
            // Clear action required when phase changes
            setActionRequired(null);
            break;

          case "draw_cards":
            // Server telling us about cards drawn
            console.log(`[Battle WS] Player ${msg.playerId} drew ${msg.cards.length} cards`);
            // Update state with new cards for the player who drew
            setBattleState((prev) => {
              if (!prev) return prev;
              if (msg.playerId === prev.player1.playerId) {
                return {
                  ...prev,
                  player1: {
                    ...prev.player1,
                    hand: [...prev.player1.hand, ...msg.cards],
                  },
                };
              } else if (msg.playerId === prev.player2.playerId) {
                return {
                  ...prev,
                  player2: {
                    ...prev.player2,
                    hand: [...prev.player2.hand, ...msg.cards],
                  },
                };
              }
              return prev;
            });
            break;

          case "hand_update":
            // Full hand update
            setBattleState((prev) => {
              if (!prev) return prev;
              if (msg.playerId === prev.player1.playerId) {
                return {
                  ...prev,
                  player1: { ...prev.player1, hand: msg.hand },
                };
              } else if (msg.playerId === prev.player2.playerId) {
                return {
                  ...prev,
                  player2: { ...prev.player2, hand: msg.hand },
                };
              }
              return prev;
            });
            break;

          case "deck_update":
            // Opponent's deck count changed (we don't see their cards)
            console.log(`[Battle WS] Player ${msg.playerId} deck now has ${msg.deckCount} cards`);
            break;

          case "dp_update":
            // DP pile and total updated
            console.log(`[Battle WS] Player ${msg.playerId} DP updated: ${msg.dpTotal}`);
            setBattleState((prev) => {
              if (!prev) return prev;
              if (msg.playerId === prev.player1.playerId) {
                return {
                  ...prev,
                  player1: { ...prev.player1, dpTotal: msg.dpTotal, dpPile: msg.dpPile },
                };
              } else if (msg.playerId === prev.player2.playerId) {
                return {
                  ...prev,
                  player2: { ...prev.player2, dpTotal: msg.dpTotal, dpPile: msg.dpPile },
                };
              }
              return prev;
            });
            break;

          case "digivolve":
            // Digivolve event
            console.log(`[Battle WS] ${msg.from.name} digivolved to ${msg.to.name}`);
            // State update is handled by battle_state broadcast
            break;

          case "support_to_trash":
            // Support cards moved to trash after battle
            console.log(`[Battle WS] Support cards moved to trash`);
            setBattleState((prev) => {
              if (!prev) return prev;

              const updatedPlayer1 = msg.player1Card
                ? {
                    ...prev.player1,
                    support: null,
                    supportFaceDown: false,
                    pendingSupportCard: null,
                    pendingSupportSource: null,
                    trash: [...prev.player1.trash, msg.player1Card],
                  }
                : prev.player1;

              const updatedPlayer2 = msg.player2Card
                ? {
                    ...prev.player2,
                    support: null,
                    supportFaceDown: false,
                    pendingSupportCard: null,
                    pendingSupportSource: null,
                    trash: [...prev.player2.trash, msg.player2Card],
                  }
                : prev.player2;

              if (msg.player1Card) {
                console.log(
                  `[Battle WS] Player 1 support ${msg.player1Card.name} moved to trash (count: ${updatedPlayer1.trash.length})`
                );
              }

              if (msg.player2Card) {
                console.log(
                  `[Battle WS] Player 2 support ${msg.player2Card.name} moved to trash (count: ${updatedPlayer2.trash.length})`
                );
              }

              return {
                ...prev,
                player1: updatedPlayer1,
                player2: updatedPlayer2,
              };
            });
            break;

          case "trash_update":
            // Trash pile updated (e.g., from mulligan)
            console.log(`[Battle WS] Trash update for player ${msg.playerId}`);
            setBattleState((prev) => {
              if (!prev) return prev;

              if (msg.playerId === prev.player1.playerId) {
                console.log(`[Battle WS] Player 1 trash updated (count: ${msg.trash.length})`);
                return {
                  ...prev,
                  player1: { ...prev.player1, trash: msg.trash },
                };
              } else if (msg.playerId === prev.player2.playerId) {
                console.log(`[Battle WS] Player 2 trash updated (count: ${msg.trash.length})`);
                return {
                  ...prev,
                  player2: { ...prev.player2, trash: msg.trash },
                };
              }
              return prev;
            });
            break;

          case "action_required":
            // Server is asking us to do something
            if (msg.playerId === playerId) {
              console.log(`[Battle WS] Action required: ${msg.action}`, msg.options);
              setActionRequired({
                action: msg.action,
                validCardIds: msg.options?.validCardIds,
                validCards: msg.options?.validCards,
                armorCard: msg.options?.armorCard,
                message: msg.options?.message,
                canSkip: msg.options?.canSkip,
                canRedraw: msg.options?.canRedraw,
              });
            }
            break;

          case "battle_end":
            setBattleEnd({ winner: msg.winner, reason: msg.reason });
            setActionRequired(null);
            break;

          case "error":
            setError(msg.message);
            break;
        }
      } catch (err) {
        console.error("[Battle WS] Failed to parse message:", err);
      }
    };

    ws.onclose = () => {
      console.log("[Battle WS] Disconnected");
      setConnected(false);

      // Attempt to reconnect after 2 seconds if battle hasn't ended
      if (!battleEnd) {
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, 2000);
      }
    };

    ws.onerror = (err) => {
      console.error("[Battle WS] Error:", err);
      setError("Connection error");
    };

    wsRef.current = ws;
  }, [battleId, playerId, battleEnd]);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  // Send mulligan decision (keep hand or redraw)
  const sendMulliganDecision = useCallback((keepHand: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log(`[Battle WS] Sending mulligan decision: ${keepHand ? "keep" : "redraw"}`);
      wsRef.current.send(
        JSON.stringify({
          type: "mulligan_decision",
          keepHand,
        })
      );
      setActionRequired(null);
    }
  }, []);

  // Select active digimon
  const selectActiveDigimon = useCallback((cardId: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log(`[Battle WS] Selecting active digimon: ${cardId}`);
      wsRef.current.send(
        JSON.stringify({
          type: "select_active",
          cardId,
        })
      );
      setActionRequired(null);
    }
  }, []);

  // Select support card with source
  const selectSupportCard = useCallback(
    (cardId: string | null, source: "hand" | "deck") => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        console.log(`[Battle WS] Selecting support card: ${cardId || "skip"} from ${cardId ? source : "none"}`);

        // Optimistically update state to remove card from hand immediately
        if (cardId && source === "hand") {
          setBattleState((prev) => {
            if (!prev) return prev;

            const playerState = prev.player1.playerId === playerId ? prev.player1 : prev.player2;
            const otherPlayerState = prev.player1.playerId === playerId ? prev.player2 : prev.player1;

            const card = playerState.hand.find((c) => c.id === cardId);
            if (!card) return prev;

            const newHand = playerState.hand.filter((c) => c.id !== cardId);

            const updatedPlayer = {
              ...playerState,
              hand: newHand,
              pendingSupportCard: card,
              pendingSupportSource: source,
            };

            return prev.player1.playerId === playerId
              ? { ...prev, player1: updatedPlayer }
              : { ...prev, player2: updatedPlayer };
          });
        }

        wsRef.current.send(
          JSON.stringify({
            type: "select_support_card",
            cardId,
            source,
          })
        );
        if (cardId === null) {
          setActionRequired(null);
        }
      }
    },
    [playerId]
  );

  // Confirm support card selection
  const confirmSupportDecision = useCallback((confirm: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log(`[Battle WS] Support confirmation: ${confirm ? "confirm" : "cancel"}`);
      wsRef.current.send(
        JSON.stringify({
          type: "confirm_support_decision",
          confirm,
        })
      );
      setActionRequired(null);
    }
  }, []);

  // Select attack
  const selectAttack = useCallback((attack: "c" | "t" | "x") => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "select_attack",
          attack,
        })
      );
      setActionRequired(null);
    }
  }, []);

  // Send armor digivolve decision
  const sendArmorDigivolveDecision = useCallback((accept: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log(`[Battle WS] Sending armor digivolve decision: ${accept ? "yes" : "no"}`);
      wsRef.current.send(
        JSON.stringify({
          type: "armor_digivolve_decision",
          accept,
        })
      );
      setActionRequired(null);
    }
  }, []);

  // Select DP card (add digimon to DP pile)
  const selectDPCard = useCallback((cardId: string | null) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log(`[Battle WS] Selecting DP card: ${cardId || "skip"}`);
      wsRef.current.send(
        JSON.stringify({
          type: "select_dp_card",
          cardId,
        })
      );
      setActionRequired(null);
    }
  }, []);

  // Send digivolve decision
  const sendDigivolveDecision = useCallback((cardId: string | null) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log(`[Battle WS] Sending digivolve decision: ${cardId || "skip"}`);
      wsRef.current.send(
        JSON.stringify({
          type: "digivolve_decision",
          cardId,
        })
      );
      setActionRequired(null);
    }
  }, []);

  const sendEndPreparationDecision = useCallback((confirm: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log(`[Battle WS] Sending end preparation decision: ${confirm ? "confirm" : "cancel"}`);
      wsRef.current.send(
        JSON.stringify({
          type: "end_preparation_decision",
          confirm,
        })
      );
      setActionRequired(null);
    }
  }, []);

  return {
    battleState,
    myPlayerNumber,
    connected,
    error,
    battleEnd,
    actionRequired,
    sendMulliganDecision,
    selectActiveDigimon,
    sendArmorDigivolveDecision,
    selectDPCard,
    sendDigivolveDecision,
    sendEndPreparationDecision,
    selectAttack,
    selectSupportCard,
    confirmSupportDecision,
  };
}
