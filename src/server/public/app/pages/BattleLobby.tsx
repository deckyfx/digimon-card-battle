import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useUser, usePlayer } from "@react-app/store/authStore";
import { Eden } from "@react-app/lib/api";
import { tryError } from "@utils/tryError";
import Avatar from "@react-app/components/Avatar";
import Timer from "@react-app/components/Timer";
import type {
  PlayerInfo,
  ChallengeReceivedMessage,
  RoomReadyMessage,
  WSSubscribePayload,
} from "@plugins/websocketLobby";

// Client-side extended challenge type (adds timestamp for UI)
interface ChallengeRequest extends ChallengeReceivedMessage {
  targetName: string; // Added client-side
  timestamp: number; // Added client-side for countdown
  challengerSocketId: string; // Store for response routing
}

// Client-side outgoing challenge state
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
  const [socketId, setSocketId] = useState<string>(""); // Socket ID from server
  const [players, setPlayers] = useState<PlayerInfo[]>([]);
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
  const socketIdRef = useRef<string>(""); // Ref to track socketId for cleanup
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
        case "connected":
          // Server informs us of our socket ID
          console.log("✅ Connected with socket ID:", message.socketId);
          setSocketId(message.socketId);
          socketIdRef.current = message.socketId; // Store in ref for cleanup
          break;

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
            type: "challenge_received",
            challengerSocketId: message.challengerSocketId, // Store for response routing
            challengerId: message.challengerId,
            challengerName: message.challengerName,
            targetId: message.targetId,
            targetName: player.displayName,
            timestamp: Date.now(),
          });
          setIncomingTimeLeft(CHALLENGED_TIMEOUT_SECONDS); // 8 seconds to respond
          break;

        case "challenge_accepted":
          // Challenge was accepted - challenger should create room
          console.log("✅ Challenge accepted!");

          if (message.challengerId === player.id) {
            // We're the challenger (P1) - create room via HTTP
            console.log("📝 Creating battle room...");
            showToast("Challenge accepted! Creating room...", "success");

            // Use go-style error handling
            (async () => {
              const [response, error] = await tryError(() =>
                Eden.api.battle.rooms.post({
                  opponentId: message.challengedId,
                })
              );

              if (error) {
                console.error("Failed to create battle room:", error);
                showToast("Failed to create battle room", "error");
                setOutgoingChallenge(null);
                return;
              }

              if (response?.data?.success && response.data.data) {
                const roomId = response.data.data.roomId;
                console.log(`✅ Battle room created: ${roomId}`);

                // Notify P2 via WebSocket that room is ready
                lobby.send({
                  type: "notify_room_ready",
                  socketId, // Our socket ID
                  roomId,
                  challengerId: message.challengerId,
                  challengedId: message.challengedId,
                });

                // Disconnect from lobby WebSocket before entering battle
                console.log("🔌 Disconnecting from lobby WebSocket...");
                lobby.send({
                  type: "leave",
                  socketId, // Our socket ID for routing
                });

                // Give time for message to be sent before closing
                setTimeout(() => {
                  lobby.close();
                  // Navigate to battle
                  navigate(`/battle?roomId=${roomId}`);
                }, 100);
              }
            })();
          }
          break;

        case "room_ready":
          // Room is ready - navigate to battle
          console.log("🎮 Room ready:", message.roomId);
          setOutgoingChallenge(null);
          setIncomingChallenge(null);
          setOutgoingTimeLeft(0);
          setIncomingTimeLeft(0);

          // Disconnect from lobby WebSocket before entering battle
          console.log("🔌 Disconnecting from lobby WebSocket...");
          lobby.send({
            type: "leave",
            socketId, // Our socket ID for routing
          });

          // Give time for message to be sent before closing
          setTimeout(() => {
            lobby.close();
            navigate(`/battle?roomId=${message.roomId}`);
          }, 100);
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

      // Send join message (type-safe - Eden infers types!)
      lobby.send({
        type: "join",
        playerId: player.id,
        displayName: player.displayName,
      });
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
      // Use socketIdRef to access current socketId value
      if (socketIdRef.current) {
        lobby.send({
          type: "leave",
          socketId: socketIdRef.current,
        });
      }
      lobby.close();
    };
  }, [player]); // Only depend on player - socketId change shouldn't trigger reconnection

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
  const handleChallenge = (targetPlayer: PlayerInfo) => {
    if (!player || !wsRef.current || !socketId) {
      return;
    }

    // Prevent multiple challenges
    if (outgoingChallenge) {
      return;
    }

    wsRef.current.send({
      type: "challenge",
      socketId, // Our socket ID for routing
      challengerId: player.id,
      challengerName: player.displayName,
      targetPlayerId: targetPlayer.playerId, // Target by player ID
      targetName: targetPlayer.displayName,
    });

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
    if (!player || !incomingChallenge || !wsRef.current || !socketId) {
      return;
    }

    wsRef.current.send({
      type: "challenge_response",
      socketId, // Our socket ID (responder)
      challengerSocketId: incomingChallenge.challengerSocketId, // Challenger's socket ID for direct routing
      targetId: player.id,
      targetName: player.displayName,
      accepted: true,
    });

    setIncomingChallenge(null);
    console.log("✅ Challenge accepted");
  };

  // Decline incoming challenge
  const handleDeclineChallenge = () => {
    if (!player || !incomingChallenge || !wsRef.current || !socketId) {
      return;
    }

    wsRef.current.send({
      type: "challenge_response",
      socketId, // Our socket ID (responder)
      challengerSocketId: incomingChallenge.challengerSocketId, // Challenger's socket ID for direct routing
      targetId: player.id,
      targetName: player.displayName,
      accepted: false,
    });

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
              <Timer seconds={outgoingTimeLeft} variant="warning" size="lg" />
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
                      <Avatar name={lobbyPlayer.displayName} size="md" />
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
            {/* Countdown Timer */}
            <div className="absolute top-4 right-4">
              <Timer
                seconds={incomingTimeLeft}
                variant={incomingTimeLeft <= 3 ? "error" : "warning"}
                size="lg"
              />
            </div>

            <h3 className="font-bold text-2xl mb-4 text-warning">
              <i className="fa-solid fa-swords mr-2"></i>
              Battle Challenge!
            </h3>
            <div className="py-6 text-center">
              <Avatar
                name={incomingChallenge.challengerName}
                size="xl"
                className="mb-4 mx-auto"
              />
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
