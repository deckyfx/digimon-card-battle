/**
 * Global Signal Queue Context
 *
 * Processes all server signals sequentially to prevent animation chaos.
 * Ensures animations complete before state updates are visible, and prompts
 * wait for animations to finish.
 *
 * Critical for preventing:
 * - Simultaneous animations (chaos)
 * - Premature state updates (cards popping into place)
 * - Prompts showing before animations complete (bad UX)
 */

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
} from "react";
import type {
  ServerSignal,
  MoveSignal,
  StateSignal,
  PromptSignal,
  PickSignal,
  AttackSignal,
  InfoSignal,
  CueSignal,
} from "../types/signals";
import type { IBattleState } from "../../system/battle-state";
import type { AnimatingCard } from "../components/AnimationLayer";
import { AnimationLayer } from "../components/AnimationLayer";
import { BattleCountdown } from "../components/BattleCountdown";
import { useZonePositions } from "../hooks/useZonePositions";
import type { ZonePosition } from "../hooks/useZonePositions";
import { parseZone } from "../utils/parseZone";
import { calculateScale } from "../utils/calculateScale";

/**
 * Context value interface
 */
interface SignalQueueContextValue {
  enqueueSignal: (signal: ServerSignal) => void;
  getQueueLength: () => number;
  clearQueue: () => void;
  battleState: IBattleState | null;
  currentPrompt: any | null;
  currentDialog: { speaker: string; message: string; onClose: () => void } | null;
  zones: ReturnType<typeof useZonePositions>["zones"];
  setMyPlayerKey: (key: "p1" | "p2" | null) => void;
  hidingZones: Set<string>; // Zones currently animating FROM (should be hidden)
}

/**
 * Create context
 */
const SignalQueueContext = createContext<SignalQueueContextValue | null>(null);

/**
 * Hook to access the signal queue context
 */
export const useSignalQueue = () => {
  const context = useContext(SignalQueueContext);
  if (!context) {
    throw new Error("useSignalQueue must be used within SignalQueueProvider");
  }
  return context;
};

/**
 * SignalQueueProvider - Manages sequential signal processing
 */
export const SignalQueueProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [queue, setQueue] = useState<ServerSignal[]>([]);
  const [processing, setProcessing] = useState(false);
  const [battleState, setBattleState] = useState<IBattleState | null>(null);
  const [currentPrompt, setCurrentPrompt] = useState<any>(null);
  const [currentDialog, setCurrentDialog] = useState<{ speaker: string; message: string; onClose: () => void } | null>(null);
  const [animatingCards, setAnimatingCards] = useState<AnimatingCard[]>([]);
  const [showCountdown, setShowCountdown] = useState(false);
  const [countdownComplete, setCountdownComplete] = useState(false);
  const [myPlayerKey, setMyPlayerKey] = useState<"p1" | "p2" | null>(null);
  const [hidingZones, setHidingZones] = useState<Set<string>>(new Set());

  const { zones, getPosition } = useZonePositions();
  const processingRef = useRef(false);
  const battleStartedRef = useRef(false);
  const countdownResolveRef = useRef<(() => void) | null>(null);

  /**
   * Translate server player ID to UI zone player ID
   * UI zones are fixed: p1 = my area (bottom), p2 = opponent area (top)
   * Server player IDs are absolute: p1/p2 based on actual player
   */
  const getUIPlayerForAnimation = useCallback((serverPlayer: string): string => {
    if (!myPlayerKey) return serverPlayer; // Fallback if not set yet
    // If server is talking about me, use p1 zones (bottom area)
    // If server is talking about opponent, use p2 zones (top area)
    return serverPlayer === myPlayerKey ? "p1" : "p2";
  }, [myPlayerKey]);

  /**
   * Enqueue a new signal for processing
   */
  const enqueueSignal = useCallback((signal: ServerSignal) => {
    console.log("[SignalQueue] Enqueuing:", signal.type, signal.id);
    setQueue((prev) => [...prev, signal]);
  }, []);

  /**
   * Get current queue length
   */
  const getQueueLength = useCallback(() => queue.length, [queue]);

  /**
   * Clear the queue (for cleanup/reset)
   */
  const clearQueue = useCallback(() => {
    setQueue([]);
    setProcessing(false);
    processingRef.current = false;
  }, []);

  /**
   * Get card data from battle state for animation
   */
  const getCardDataFromState = useCallback((
    state: IBattleState | null,
    signal: MoveSignal
  ): any | null => {
    if (!state) return null;

    const player = state[signal.player as "p1" | "p2"];
    if (!player) return null;

    // Parse zone and slot
    const zone = parseZone(signal.to); // Use destination zone for card data

    // Try to get card from destination zone
    if (zone === "hand") {
      const slotStr = signal.to.split("-")[1];
      if (!slotStr) return null;
      const slot = parseInt(slotStr, 10);
      return player.handCards[slot] || null;
    } else if (zone === "active") {
      return player.activeDigimon.cardId
        ? {
            id: player.activeDigimon.cardId,
            name: player.activeDigimon.name,
            type: "digimon",
            level: player.activeDigimon.level,
            specialty: player.activeDigimon.specialty,
          }
        : null;
    } else if (zone === "support") {
      return player.supportCard.cardId
        ? {
            id: player.supportCard.cardId,
            name: player.supportCard.cardName,
            type: "option",
          }
        : null;
    }

    // Fallback: return a generic card back
    return {
      id: "back",
      name: "Card",
      type: "unknown",
    };
  }, []);

  /**
   * Execute a move animation
   */
  const executeMoveSignal = useCallback((signal: MoveSignal): Promise<void> => {
    return new Promise((resolve) => {
      console.log(
        "[SignalQueue] Executing move:",
        signal.from, "→", signal.to,
        "card:", signal.movingCardId || "back",
        "sourceAfter:", signal.sourceAfterCardId || "empty",
        "targetAfter:", signal.targetAfterCardId || "empty"
      );

      // Create card data from signal (self-contained, no state lookup needed)
      const cardData: any | undefined = signal.movingCardId && signal.movingCardId !== "" && signal.movingCardId !== "back"
        ? {
            id: signal.movingCardId,
            name: "Card", // Name not critical for animation
            type: "unknown", // Type determined by cardId format
          }
        : undefined; // No cardId or "back" = show generic back

      // Translate server player ID to UI zone player ID
      const uiPlayer = getUIPlayerForAnimation(signal.player);

      // Get positions
      const fromPos = getPosition(uiPlayer, signal.from);
      const toPos = getPosition(uiPlayer, signal.to);

      if (!fromPos || !toPos) {
        console.warn("[SignalQueue] Position not found for:", signal);
        resolve();
        return;
      }

      // Calculate scales
      const { fromScale, toScale } = calculateScale(
        parseZone(signal.from),
        parseZone(signal.to),
        fromPos.width
      );

      // Hide both source and target zones during animation (prevent doubled cards)
      const sourceZoneKey = `${uiPlayer}-${signal.from}`;
      const targetZoneKey = `${uiPlayer}-${signal.to}`;
      setHidingZones((prev) => {
        const next = new Set(prev);
        next.add(sourceZoneKey);
        next.add(targetZoneKey);
        return next;
      });

      // Create animating card
      const animatingCard: AnimatingCard = {
        id: signal.id,
        cardData: cardData || undefined,
        from: { ...fromPos, scale: fromScale },
        to: { ...toPos, scale: toScale },
        type: "move",
        onComplete: () => {
          // Remove from animating cards
          setAnimatingCards((prev) => prev.filter((c) => c.id !== signal.id));
          // Show both zones again
          setHidingZones((prev) => {
            const next = new Set(prev);
            next.delete(sourceZoneKey);
            next.delete(targetZoneKey);
            return next;
          });
          // Resolve promise to continue queue
          resolve();
        },
      };

      setAnimatingCards((prev) => [...prev, animatingCard]);
    });
  }, [getPosition, getUIPlayerForAnimation]);

  /**
   * Execute a state update
   */
  const executeStateSignal = useCallback(async (
    signal: StateSignal
  ): Promise<void> => {
    return new Promise(async (resolve) => {
      console.log("[SignalQueue] Executing state update");

      try {
        // Deserialize MessagePack state
        const { BattleStateClient } = await import("../../system/battle-state");
        const newState = BattleStateClient.deserialize(signal.data);

        // Update battle state
        setBattleState(newState);

        // Wait a frame for React to render
        requestAnimationFrame(() => {
          console.log("[SignalQueue] State updated");
          resolve();
        });
      } catch (err) {
        console.error("[SignalQueue] Failed to deserialize state:", err);
        resolve();
      }
    });
  }, []);

  /**
   * Execute a prompt signal (wait for user interaction)
   */
  const executePromptSignal = useCallback((signal: PromptSignal | PickSignal): Promise<void> => {
    return new Promise((resolve) => {
      console.log("[SignalQueue] Showing prompt:", signal.type);

      // Set prompt state (will show UI)
      setCurrentPrompt({
        ...signal,
        onRespond: () => {
          // User responded, clear prompt and continue
          setCurrentPrompt(null);
          resolve();
        },
      });
    });
  }, []);

  /**
   * Execute an attack selection prompt
   */
  const executeAttackSignal = useCallback((signal: AttackSignal): Promise<void> => {
    return new Promise((resolve) => {
      console.log("[SignalQueue] Showing attack selection prompt");

      // Set prompt state (will show attack selection UI)
      setCurrentPrompt({
        type: "attack",
        id: signal.id,
        timestamp: signal.timestamp,
        onRespond: () => {
          // User selected attack, clear prompt and continue
          setCurrentPrompt(null);
          resolve();
        },
      });
    });
  }, []);

  /**
   * Execute an info signal (non-blocking)
   */
  const executeInfoSignal = useCallback((signal: InfoSignal): void => {
    console.log("[SignalQueue] Info:", signal.message);
    // Could show toast notification here
  }, []);

  /**
   * Execute a cue signal (visual effects trigger)
   */
  const executeCueSignal = useCallback((signal: CueSignal): Promise<void> => {
    return new Promise((resolve) => {
      console.log("[SignalQueue] Cue:", signal.cue, signal.params);

      switch (signal.cue) {
        case "battle-start":
          // Trigger countdown, wait for completion before continuing
          if (!battleStartedRef.current) {
            battleStartedRef.current = true;
            setShowCountdown(true);
            // Store resolve function - will be called when countdown completes
            countdownResolveRef.current = resolve;
          } else {
            // Already shown countdown, just continue
            resolve();
          }
          break;

        case "phase-change":
          // Future: Phase transition animation
          console.log("[SignalQueue] Phase change:", signal.params?.[0]);
          resolve();
          break;

        case "turn-start":
          // Future: Turn indicator animation
          console.log("[SignalQueue] Turn start:", signal.params?.[0]);
          resolve();
          break;

        default:
          console.warn("[SignalQueue] Unknown cue:", signal.cue);
          resolve();
          break;
      }
    });
  }, []);

  /**
   * Execute a dialog signal (narrative text)
   */
  const executeDialogSignal = useCallback((signal: any): Promise<void> => {
    return new Promise((resolve) => {
      console.log("[SignalQueue] Showing dialog:", signal.speaker, signal.message);

      // Set dialog state (will show dialog UI)
      setCurrentDialog({
        speaker: signal.speaker,
        message: signal.message,
        onClose: () => {
          // User clicked OK, clear dialog and continue
          setCurrentDialog(null);
          resolve();
        },
      });
    });
  }, []);

  /**
   * Execute a single signal based on its type
   */
  const executeSignal = useCallback(async (signal: ServerSignal): Promise<void> => {
    switch (signal.type) {
      case "move":
        await executeMoveSignal(signal);
        break;

      case "state":
        await executeStateSignal(signal);
        break;

      case "prompt":
      case "pick":
        await executePromptSignal(signal);
        break;

      case "attack":
        await executeAttackSignal(signal);
        break;

      case "info":
        executeInfoSignal(signal);
        break;

      case "cue":
        await executeCueSignal(signal);
        break;

      case "dialog":
        await executeDialogSignal(signal);
        break;
    }
  }, [executeMoveSignal, executeStateSignal, executePromptSignal, executeAttackSignal, executeInfoSignal, executeCueSignal, executeDialogSignal]);

  /**
   * Process the next signal in the queue
   */
  const processNextSignal = useCallback(async () => {
    if (processingRef.current) return;

    // Use functional setState to access current queue without dependency
    setQueue((currentQueue) => {
      if (currentQueue.length === 0) {
        setProcessing(false);
        return currentQueue;
      }

      const signal = currentQueue[0];
      if (!signal) {
        setProcessing(false);
        return currentQueue;
      }

      processingRef.current = true;
      setProcessing(true);

      // Process signal asynchronously
      (async () => {
        try {
          console.log("[SignalQueue] Processing:", signal.type, signal.id);
          await executeSignal(signal);
        } catch (error) {
          console.error("[SignalQueue] Error processing signal:", signal, error);
        }

        // Remove processed signal and reset processing flag
        setQueue((prev) => prev.slice(1));
        processingRef.current = false;
      })();

      return currentQueue;
    });
  }, [executeSignal]);

  /**
   * Handle countdown completion
   */
  const handleCountdownComplete = useCallback(() => {
    console.log("[SignalQueue] Countdown complete, starting battle");
    setShowCountdown(false);
    setCountdownComplete(true);

    // Resolve the battle-start cue signal promise
    if (countdownResolveRef.current) {
      countdownResolveRef.current();
      countdownResolveRef.current = null;
    }
  }, []);

  /**
   * Start processing when queue has items and not currently processing
   */
  useEffect(() => {
    if (queue.length > 0 && !processingRef.current) {
      processNextSignal();
    }
  }, [queue.length, processNextSignal]);

  const value: SignalQueueContextValue = {
    enqueueSignal,
    getQueueLength,
    clearQueue,
    battleState,
    currentPrompt,
    currentDialog,
    zones,
    setMyPlayerKey,
    hidingZones,
  };

  return (
    <SignalQueueContext.Provider value={value}>
      {children}
      <AnimationLayer animatingCards={animatingCards} />
      {showCountdown && <BattleCountdown onComplete={handleCountdownComplete} />}
    </SignalQueueContext.Provider>
  );
};
