import { useState, useEffect, useRef, useCallback } from "react";
import type { Lobby, PeekDeck } from "../api";

/**
 * WebSocket message types from server
 */
interface WSLobbyState {
  type: "lobby_state";
  lobby: Lobby;
}

interface WSPlayerConnected {
  type: "player_connected";
  playerId: string;
  lobby: Lobby;
}

interface WSPlayerLeft {
  type: "player_left";
  playerId: string;
  lobby: Lobby;
}

interface WSReadyChanged {
  type: "ready_changed";
  playerId: string;
  ready: boolean;
  lobby: Lobby;
}

interface WSBattleStarted {
  type: "battle_started";
  battleId: string;
  lobbyId: string;
}

interface WSLobbyClosed {
  type: "lobby_closed";
  reason: string;
}

interface WSPlayerDisconnected {
  type: "player_disconnected";
  playerId: string;
  lobby: Lobby;
}

interface WSDeckPeek {
  type: "deck_peek";
  playerId: string;
  deck: PeekDeck | null;
}

interface WSError {
  type: "error";
  message: string;
}

type WSMessage =
  | WSLobbyState
  | WSPlayerConnected
  | WSPlayerLeft
  | WSReadyChanged
  | WSBattleStarted
  | WSLobbyClosed
  | WSPlayerDisconnected
  | WSDeckPeek
  | WSError;

/**
 * Hook return type
 */
interface UseLobbySocketReturn {
  lobby: Lobby | null;
  connected: boolean;
  error: string | null;
  battleStarted: { battleId: string; lobbyId: string } | null;
  lobbyClosed: string | null;
  peekedDeck: PeekDeck | null;
  setReady: (ready: boolean) => void;
  leaveLobby: () => void;
  peekDeck: (targetPlayerId: string) => void;
  clearPeekedDeck: () => void;
}

/**
 * Custom hook for lobby WebSocket connection
 */
export function useLobbySocket(
  lobbyId: string,
  playerId: string
): UseLobbySocketReturn {
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [battleStarted, setBattleStarted] = useState<{
    battleId: string;
    lobbyId: string;
  } | null>(null);
  const [lobbyClosed, setLobbyClosed] = useState<string | null>(null);
  const [peekedDeck, setPeekedDeck] = useState<PeekDeck | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/lobby`);

    ws.onopen = () => {
      setConnected(true);
      setError(null);

      // Join the lobby
      ws.send(
        JSON.stringify({
          type: "join_lobby",
          lobbyId,
          playerId,
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg: WSMessage = JSON.parse(event.data);

        switch (msg.type) {
          case "lobby_state":
          case "player_connected":
          case "player_left":
          case "ready_changed":
            setLobby(msg.lobby);
            break;

          case "battle_started":
            setBattleStarted({
              battleId: msg.battleId,
              lobbyId: msg.lobbyId,
            });
            break;

          case "lobby_closed":
            setLobbyClosed(msg.reason);
            break;

          case "player_disconnected":
            // Player disconnected but may reconnect - just update lobby state
            setLobby(msg.lobby);
            break;

          case "deck_peek":
            setPeekedDeck(msg.deck);
            break;

          case "error":
            setError(msg.message);
            break;
        }
      } catch (err) {
        console.error("Failed to parse WebSocket message:", err);
      }
    };

    ws.onclose = () => {
      setConnected(false);

      // Attempt to reconnect after 2 seconds if not closed intentionally
      if (!lobbyClosed && !battleStarted) {
        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, 2000);
      }
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
      setError("Connection error");
    };

    wsRef.current = ws;
  }, [lobbyId, playerId, lobbyClosed, battleStarted]);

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

  const setReady = useCallback((ready: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "ready",
          ready,
        })
      );
    }
  }, []);

  const leaveLobby = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "leave_lobby",
        })
      );
    }
  }, []);

  const peekDeck = useCallback((targetPlayerId: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "peek_deck",
          targetPlayerId,
        })
      );
    }
  }, []);

  const clearPeekedDeck = useCallback(() => {
    setPeekedDeck(null);
  }, []);

  return {
    lobby,
    connected,
    error,
    battleStarted,
    lobbyClosed,
    peekedDeck,
    setReady,
    leaveLobby,
    peekDeck,
    clearPeekedDeck,
  };
}
