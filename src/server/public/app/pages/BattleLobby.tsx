import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useUser, usePlayer } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import type { LobbyMessage } from "@src/server/websocket/lobbyPresence";
import type { WSSubscribePayload } from "@plugins/websocketLobby";

interface LobbyPlayer {
  playerId: string;
  displayName: string;
  joinedAt: number;
}

interface ChallengeRequest {
  challengerId: string;
  challengerName: string;
  targetId: string;
  targetName: string;
  timestamp: number;
}

interface PendingChallenge {
  targetId: string;
  targetName: string;
  timestamp: number;
}

// Challenge timing with 2-second communication buffer
const CHALLENGER_TIMEOUT_SECONDS = 10; // Challenger waits 10 seconds
const CHALLENGED_TIMEOUT_SECONDS = 8; // Challenged player has 8 seconds to respond
// 2-second buffer prevents race conditions

/**
 * Battle Lobby page component
 * Shows all players currently in the lobby using WebSocket presence
 */
function BattleLobby() {
  const navigate = useNavigate();
  const user = useUser();
  const player = usePlayer();
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<
    "connecting" | "connected" | "disconnected"
  >("connecting");
  const [incomingChallenge, setIncomingChallenge] =
    useState<ChallengeRequest | null>(null);
  const [outgoingChallenge, setOutgoingChallenge] =
    useState<PendingChallenge | null>(null);
  const [incomingTimeLeft, setIncomingTimeLeft] = useState<number>(0);
  const [outgoingTimeLeft, setOutgoingTimeLeft] = useState<number>(0);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);
  const wsRef = useRef<WSSubscribePayload | null>(null);
  const incomingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const outgoingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!player) return;

    // Connect using Eden Treaty WebSocket (fully typed!)
    const lobby = Eden.ws.lobby.subscribe({});
    wsRef.current = lobby;

    // Handle incoming messages (fully typed with autocomplete!)
    lobby.subscribe((msg) => {
      // Extract data from MessageEvent wrapper
      const { data: message } = msg;

      switch (message.type) {
        case "players_list":
          // Full list of players in lobby
          setPlayers(message.players);
          break;

        case "player_joined":
          // New player joined
          setPlayers((prev) => {
            // Avoid duplicates
            if (prev.some((p) => p.playerId === message.player.playerId)) {
              return prev;
            }
            return [...prev, message.player];
          });
          break;

        case "player_left":
          // Player left
          setPlayers((prev) =>
            prev.filter((p) => p.playerId !== message.playerId),
          );
          break;

        case "challenge_received":
          // Received a challenge from another player
          setIncomingChallenge({
            challengerId: message.challengerId,
            challengerName: message.challengerName,
            targetId: message.targetId,
            targetName: player.displayName,
            timestamp: Date.now(),
          });
          setIncomingTimeLeft(CHALLENGED_TIMEOUT_SECONDS); // 8 seconds to respond
          break;

        case "start_battle":
          // Server tells us to navigate to battle (data will be fetched from server)
          console.log("🎮 Starting battle!");
          setOutgoingChallenge(null);
          setIncomingChallenge(null);
          setOutgoingTimeLeft(0);
          setIncomingTimeLeft(0);

          // Navigate to battle page (battle page will fetch match data from API)
          navigate("/battle");
          break;

        case "challenge_declined":
          // Challenge was declined
          console.log("Challenge was declined");
          setOutgoingChallenge(null);
          setOutgoingTimeLeft(0);
          showToast(`${message.targetName} declined your challenge`, "error");
          break;

        case "pong":
          // Heartbeat response
          console.log("Received pong");
          break;
      }
    });

    // Handle connection open
    lobby.on("open", () => {
      console.log("✅ Connected to lobby WebSocket");
      setConnectionStatus("connected");

      // Send join message (type-safe with satisfies)
      lobby.send({
        type: "join",
        playerId: player.id,
        displayName: player.displayName,
      } satisfies LobbyMessage);
    });

    // Handle connection errors
    lobby.on("error", (error) => {
      console.error("❌ WebSocket error:", error);
      setConnectionStatus("disconnected");
    });

    // Handle connection close
    lobby.on("close", () => {
      console.log("🔌 Disconnected from lobby WebSocket");
      setConnectionStatus("disconnected");
    });

    // Cleanup on unmount - send leave message
    return () => {
      lobby.send({
        type: "leave",
        playerId: player.id,
      } satisfies LobbyMessage);
      lobby.close();
    };
  }, [player]);

  // Incoming challenge countdown timer
  useEffect(() => {
    if (!incomingChallenge || incomingTimeLeft <= 0) {
      if (incomingTimerRef.current) {
        clearInterval(incomingTimerRef.current);
        incomingTimerRef.current = null;
      }

      // Auto-decline on timeout
      if (incomingChallenge && incomingTimeLeft <= 0) {
        handleDeclineChallenge();
      }
      return;
    }

    // Update countdown every second
    incomingTimerRef.current = setInterval(() => {
      setIncomingTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (incomingTimerRef.current) {
        clearInterval(incomingTimerRef.current);
      }
    };
  }, [incomingChallenge, incomingTimeLeft]);

  // Outgoing challenge countdown timer
  useEffect(() => {
    if (!outgoingChallenge || outgoingTimeLeft <= 0) {
      if (outgoingTimerRef.current) {
        clearInterval(outgoingTimerRef.current);
        outgoingTimerRef.current = null;
      }

      // Auto-cancel on timeout
      if (outgoingChallenge && outgoingTimeLeft <= 0) {
        setOutgoingChallenge(null);
      }
      return;
    }

    // Update countdown every second
    outgoingTimerRef.current = setInterval(() => {
      setOutgoingTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (outgoingTimerRef.current) {
        clearInterval(outgoingTimerRef.current);
      }
    };
  }, [outgoingChallenge, outgoingTimeLeft]);

  // Show toast notification
  const showToast = (message: string, type: "success" | "error" | "info") => {
    setToast({ message, type });

    // Clear previous timer
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    // Auto-hide after 5 seconds
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 5000);
  };

  // Send challenge to another player
  const handleChallenge = (targetPlayer: LobbyPlayer) => {
    if (!player || !wsRef.current) {
      return;
    }

    // Prevent multiple challenges
    if (outgoingChallenge) {
      return;
    }

    wsRef.current.send({
      type: "challenge",
      challengerId: player.id,
      challengerName: player.displayName,
      targetId: targetPlayer.playerId,
      targetName: targetPlayer.displayName,
    } satisfies LobbyMessage);

    // Set outgoing challenge state
    setOutgoingChallenge({
      targetId: targetPlayer.playerId,
      targetName: targetPlayer.displayName,
      timestamp: Date.now(),
    });
    setOutgoingTimeLeft(CHALLENGER_TIMEOUT_SECONDS); // 10 seconds for challenger

    console.log(`🎯 Challenged ${targetPlayer.displayName}`);
  };

  // Accept incoming challenge
  const handleAcceptChallenge = () => {
    if (!player || !incomingChallenge || !wsRef.current) {
      return;
    }

    wsRef.current.send({
      type: "challenge_response",
      challengerId: incomingChallenge.challengerId,
      targetId: player.id,
      targetName: player.displayName,
      accepted: true,
    } satisfies LobbyMessage);

    setIncomingChallenge(null);
    console.log("✅ Challenge accepted");
  };

  // Decline incoming challenge
  const handleDeclineChallenge = () => {
    if (!player || !incomingChallenge || !wsRef.current) {
      return;
    }

    wsRef.current.send({
      type: "challenge_response",
      challengerId: incomingChallenge.challengerId,
      targetId: player.id,
      targetName: player.displayName,
      accepted: false,
    } satisfies LobbyMessage);

    setIncomingChallenge(null);
    console.log("❌ Challenge declined");
  };

  if (!user || !player) {
    return null;
  }

  return (
    <main className="min-h-screen bg-base-100 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold mb-2">
              <i className="fa-solid fa-users mr-2"></i>
              Battle Lobby
            </h1>
            <p className="text-lg opacity-70">
              Find opponents and start battles
            </p>
          </div>

          <Link to="/" className="btn btn-ghost">
            <i className="fa-solid fa-arrow-left mr-2"></i>
            Back to Home
          </Link>
        </div>

        {/* Connection Status */}
        <div className="alert mb-6">
          <div className="flex items-center gap-2">
            {connectionStatus === "connecting" && (
              <>
                <i className="fa-solid fa-spinner fa-spin"></i>
                <span>Connecting to lobby...</span>
              </>
            )}
            {connectionStatus === "connected" && (
              <>
                <i className="fa-solid fa-circle-check text-success"></i>
                <span>Connected to lobby</span>
              </>
            )}
            {connectionStatus === "disconnected" && (
              <>
                <i className="fa-solid fa-circle-xmark text-error"></i>
                <span>Disconnected from lobby</span>
              </>
            )}
          </div>
        </div>

        {/* Outgoing Challenge Status */}
        {outgoingChallenge && (
          <div className="alert alert-info mb-6">
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-hourglass-half animate-pulse"></i>
                <span className="font-semibold">
                  Waiting for {outgoingChallenge.targetName} to respond...
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div
                  className="radial-progress text-warning"
                  style={
                    {
                      "--value":
                        (outgoingTimeLeft / CHALLENGER_TIMEOUT_SECONDS) * 100,
                    } as React.CSSProperties
                  }
                >
                  {outgoingTimeLeft}s
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Players in Lobby */}
        <div className="card bg-base-200 shadow-xl">
          <div className="card-body">
            <h2 className="card-title text-2xl mb-4">
              <i className="fa-solid fa-user-group mr-2"></i>
              Players in Lobby
              <span className="badge badge-primary badge-lg ml-2">
                {players.length}
              </span>
            </h2>

            {players.length === 0 ? (
              <div className="text-center py-12 opacity-70">
                <i className="fa-solid fa-ghost text-6xl mb-4"></i>
                <p className="text-lg">No players in lobby yet...</p>
                <p className="text-sm">Be the first to join!</p>
              </div>
            ) : (
              <div className="space-y-2">
                {players.map((lobbyPlayer) => (
                  <div
                    key={lobbyPlayer.playerId}
                    className={`flex items-center justify-between p-4 rounded-lg ${
                      lobbyPlayer.playerId === player.id
                        ? "bg-primary/20 border-2 border-primary"
                        : "bg-base-300"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="avatar placeholder">
                        <div className="bg-neutral text-neutral-content rounded-full w-12">
                          <span className="text-xl">
                            {lobbyPlayer.displayName.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      </div>
                      <div>
                        <p className="font-bold text-lg">
                          {lobbyPlayer.displayName}
                          {lobbyPlayer.playerId === player.id && (
                            <span className="badge badge-primary badge-sm ml-2">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-sm opacity-70">
                          Joined{" "}
                          {new Date(lobbyPlayer.joinedAt).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>

                    {lobbyPlayer.playerId !== player.id && (
                      <button
                        onClick={() => handleChallenge(lobbyPlayer)}
                        disabled={!!outgoingChallenge || !!incomingChallenge}
                        className={`btn btn-sm ${
                          outgoingChallenge?.targetId === lobbyPlayer.playerId
                            ? "btn-warning loading"
                            : "btn-primary"
                        }`}
                      >
                        {outgoingChallenge?.targetId ===
                        lobbyPlayer.playerId ? (
                          <>
                            <i className="fa-solid fa-hourglass-half mr-2"></i>
                            Waiting...
                          </>
                        ) : (
                          <>
                            <i className="fa-solid fa-swords mr-2"></i>
                            Challenge
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Debug Info */}
        <div className="mt-6 text-center opacity-50 text-sm">
          <p>
            Open this page in multiple browser tabs to test presence tracking
          </p>
        </div>
      </div>

      {/* Challenge Request Modal */}
      {incomingChallenge && (
        <div className="modal modal-open">
          <div className="modal-box relative">
            {/* Countdown Badge */}
            <div className="absolute top-4 right-4">
              <div
                className={`radial-progress ${
                  incomingTimeLeft <= 3 ? "text-error" : "text-warning"
                }`}
                style={
                  {
                    "--value":
                      (incomingTimeLeft / CHALLENGED_TIMEOUT_SECONDS) * 100,
                    "--size": "4rem",
                  } as React.CSSProperties
                }
              >
                <span className="font-bold text-lg">{incomingTimeLeft}s</span>
              </div>
            </div>

            <h3 className="font-bold text-2xl mb-4 text-warning">
              <i className="fa-solid fa-swords mr-2"></i>
              Battle Challenge!
            </h3>
            <div className="py-6 text-center">
              <div className="avatar placeholder mb-4">
                <div className="bg-primary text-primary-content rounded-full w-20">
                  <span className="text-3xl">
                    {incomingChallenge.challengerName.charAt(0).toUpperCase()}
                  </span>
                </div>
              </div>
              <p className="text-xl font-bold mb-2">
                {incomingChallenge.challengerName}
              </p>
              <p className="text-lg mb-4">has challenged you to a battle!</p>
              {incomingTimeLeft <= 3 && (
                <p className="text-error font-semibold animate-pulse">
                  <i className="fa-solid fa-triangle-exclamation mr-1"></i>
                  Time running out!
                </p>
              )}
            </div>
            <div className="modal-action flex gap-3 justify-center">
              <button
                onClick={handleDeclineChallenge}
                className="btn btn-ghost btn-lg"
              >
                <i className="fa-solid fa-xmark mr-2"></i>
                Decline
              </button>
              <button
                onClick={handleAcceptChallenge}
                className="btn btn-success btn-lg"
              >
                <i className="fa-solid fa-check mr-2"></i>
                Accept Challenge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      {toast && (
        <div className="toast toast-top toast-end z-50">
          <div
            className={`alert ${
              toast.type === "success"
                ? "alert-success"
                : toast.type === "error"
                  ? "alert-error"
                  : "alert-info"
            }`}
          >
            <span>{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              className="btn btn-ghost btn-xs"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default BattleLobby;
