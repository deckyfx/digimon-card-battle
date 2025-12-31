/**
 * ClientSDK - Reusable WebSocket client for BattleServer
 * Handles connection, message sending/receiving
 */
class ClientSDK {
  private ws: WebSocket | null = null;
  private playerId: string;
  private wsUrl: string;
  private battleId: string;

  // Event callbacks
  onConnected?: (data: any) => void;
  onMessage?: (data: any) => void;
  onServerCommand?: (command: string) => void;
  onError?: (error: any) => void;
  onDisconnected?: () => void;

  constructor(playerId: string, wsUrl: string, battleId: string = "test-battle-1") {
    this.playerId = playerId;
    this.wsUrl = wsUrl;
    this.battleId = battleId;
  }

  /**
   * Connect to the WebSocket server
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.isConnected()) {
        console.log("⚠️  Already connected");
        resolve();
        return;
      }

      console.log("🔌 Connecting to server...");
      this.ws = new WebSocket(this.wsUrl);

      this.ws.onopen = () => {
        console.log("✅ Connected to server");

        // Join the battle
        this.send({
          type: "join",
          battleId: this.battleId,
          playerId: this.playerId,
        });

        resolve();
      };

      this.ws.onmessage = (event) => {
        const data = JSON.parse(event.data);

        // Special handling for server commands
        if (data.type === "serverCommand" && this.onServerCommand) {
          this.onServerCommand(data.command);
          return;
        }

        // Call the callback if defined
        if (this.onMessage) {
          this.onMessage(data);
        }

        // Special handling for connection confirmation
        if (data.type === "connected" && this.onConnected) {
          this.onConnected(data);
        }
      };

      this.ws.onerror = (error) => {
        console.error("❌ WebSocket error:", error);
        if (this.onError) {
          this.onError(error);
        }
        reject(error);
      };

      this.ws.onclose = () => {
        console.log("🔌 Disconnected from server");
        this.ws = null;
        if (this.onDisconnected) {
          this.onDisconnected();
        }
      };
    });
  }

  /**
   * Send a message to the server
   */
  send(message: any): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error("❌ WebSocket not connected. Use 'connect' command first.");
      return;
    }

    this.ws.send(JSON.stringify(message));
  }

  /**
   * Close the connection
   */
  disconnect(): void {
    if (!this.ws) {
      console.log("⚠️  Already disconnected");
      return;
    }

    console.log("🔌 Disconnecting...");
    this.ws.close();
    this.ws = null;
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}

export { ClientSDK };
