/**
 * REPLClient - Interactive REPL wrapper for ClientSDK
 * Handles readline interface and command processing
 */

import * as readline from "readline";
import { ClientSDK } from "./ClientSDK";

class REPLClient {
  private client: ClientSDK;
  private rl: readline.Interface;
  private prompt: string;
  private playerId: string;
  private playerKey: "p1" | "p2";

  constructor(
    playerId: string,
    wsUrl: string,
    battleId: string,
    playerName: string = "Player",
    playerKey: "p1" | "p2" = "p1"
  ) {
    this.playerId = playerId;
    this.playerKey = playerKey;
    this.prompt = `${playerName}> `;
    this.client = new ClientSDK(playerId, wsUrl, battleId);

    // Setup readline interface
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: this.prompt,
    });

    // Setup event handlers
    this.setupClientHandlers();
    this.setupReplHandlers();
  }

  /**
   * Setup ClientSDK event handlers
   */
  private setupClientHandlers(): void {
    this.client.onConnected = (data) => {
      console.log("✅ Joined battle:", data.battleId);
      this.rl.prompt();
    };

    this.client.onServerCommand = (command) => {
      this.handleServerCommand(command);
    };

    this.client.onMessage = (data) => {
      // Clear current line and show message
      readline.clearLine(process.stdout, 0);
      readline.cursorTo(process.stdout, 0);

      // Handle special messages
      if (data.type === "disbanded") {
        console.log("🚨 Battle disbanded:", data.reason);
        console.log("Connection will be closed by server...");
      } else {
        console.log("📨 Received:", JSON.stringify(data, null, 2));
      }

      // Restore prompt
      this.rl.prompt();
    };

    this.client.onDisconnected = () => {
      console.log("🔌 Disconnected from server");
      this.rl.prompt();
    };
  }

  /**
   * Handle server command parsing
   */
  private handleServerCommand(command: string): void {
    // Clear current line
    readline.clearLine(process.stdout, 0);
    readline.cursorTo(process.stdout, 0);

    const parts = command.split("|");
    const commandType = parts[0];

    switch (commandType) {
      case "prompt":
        this.handlePromptCommand(parts);
        break;

      case "pick":
        this.handlePickCommand(parts);
        break;

      case "attack":
        this.handleAttackCommand(parts);
        break;

      case "ui":
        this.handleUICommand(parts);
        break;

      case "card":
        this.handleCardCommand(parts);
        break;

      default:
        console.log("🎮 Server:", command);
        this.rl.prompt();
    }
  }

  /**
   * Handle prompt command: prompt:[command-id]:[player]:[question]:[button1]:[button2]:...
   */
  private handlePromptCommand(parts: string[]): void {
    const commandId = parts[1];
    const player = parts[2];
    const question = parts[3];
    const buttons = parts.slice(4);

    console.log("\n❓ " + question);
    buttons.forEach((button, index) => {
      console.log(`  ${index + 1}. ${button}`);
    });

    // Wait for user input
    this.rl.question("\nYour choice (number): ", (answer) => {
      const answerIndex = parseInt(answer.trim());

      if (answerIndex >= 1 && answerIndex <= buttons.length) {
        // Send report back to server
        const report = `report|${commandId}|${answerIndex}`;
        console.log(`📤 Sending: ${report}`);
        this.client.send({ type: "report", data: report });
      } else {
        console.log("❌ Invalid choice");
      }

      this.rl.prompt();
    });
  }

  /**
   * Handle pick command: pick:[command-id]:[player]:[question]:[skipable]:[source]:[source]:...
   */
  private handlePickCommand(parts: string[]): void {
    const commandId = parts[1];
    const player = parts[2];
    const question = parts[3];
    const skipable = parts[4] === "1";
    const sources = parts.slice(5);

    console.log("\n🎯 " + question);
    sources.forEach((source, index) => {
      console.log(`  ${index + 1}. ${source}`);
    });

    if (skipable) {
      console.log(`  0. Skip`);
    }

    // Wait for user input
    this.rl.question("\nYour choice (number): ", (answer) => {
      const answerIndex = parseInt(answer.trim());

      if (answerIndex === 0 && skipable) {
        // Skip
        const report = `report|${commandId}|`;
        console.log(`📤 Sending: ${report}`);
        this.client.send({ type: "report", data: report });
      } else if (answerIndex >= 1 && answerIndex <= sources.length) {
        // Pick source
        const selectedSource = sources[answerIndex - 1];
        const report = `report|${commandId}|${selectedSource}`;
        console.log(`📤 Sending: ${report}`);
        this.client.send({ type: "report", data: report });
      } else {
        console.log("❌ Invalid choice");
      }

      this.rl.prompt();
    });
  }

  /**
   * Handle attack command: attack:[command-id]
   * Response format: attack:[command-id]:[player]:[attack]
   * where attack is 'c' (circle), 't' (triangle), or 'x' (cross)
   */
  private handleAttackCommand(parts: string[]): void {
    const commandId = parts[1];

    console.log("\n⚔️  SELECT YOUR ATTACK");
    console.log("  1. Circle (c)");
    console.log("  2. Triangle (t)");
    console.log("  3. Cross (x)");

    // Wait for user input
    this.rl.question("\nYour choice (1-3): ", (answer) => {
      const choice = parseInt(answer.trim());
      let attack = "";

      switch (choice) {
        case 1:
          attack = "c";
          break;
        case 2:
          attack = "t";
          break;
        case 3:
          attack = "x";
          break;
        default:
          console.log("❌ Invalid choice");
          this.rl.prompt();
          return;
      }

      // Send attack response to server
      // Format: attack:[command-id]:[player]:[attack]
      const attackResponse = `attack|${commandId}|${this.playerKey}|${attack}`;
      console.log(`📤 Sending: ${attackResponse}`);
      this.client.send({ type: "attack", data: attackResponse });

      this.rl.prompt();
    });
  }

  /**
   * Handle UI command: ui:[command-id]:[subtype]:...
   */
  private handleUICommand(parts: string[]): void {
    const subtype = parts[2];

    switch (subtype) {
      case "dialog":
        // ui:[command-id]:dialog:[player]:[name]:[message]
        console.log(`💬 ${parts[4]}: ${parts[5]}`);
        break;

      case "wait":
        // ui:[command-id]:wait:[player]:[message]
        console.log(`⏳ ${parts[4]}`);
        break;

      case "set1st":
        // ui:[command-id]:set1st:[player]
        console.log(`🎯 First turn: ${parts[3]}`);
        break;

      case "move-card":
        // ui:[command-id]:move-card:[player]:[source]:[destination]
        console.log(`🃏 Move card: ${parts[4]} → ${parts[5]}`);
        break;

      case "set-value":
        // ui:[command-id]:set-value:[player]:[data]
        // Data is JSON containing both player states
        this.handleSetValueCommand(parts);
        break;

      case "dp-light":
        // ui:[command-id]:dp-light:[player]:[number]
        console.log(`💎 DP Light for ${parts[3]}: ${parts[4]}`);
        break;

      case "win-light":
        // ui:[command-id]:win-light:[player]:[number]
        console.log(`🏆 Win Light for ${parts[3]}: ${parts[4]}`);
        break;

      default:
        console.log(`🎮 UI: ${parts.slice(2).join("|")}`);
    }

    this.rl.prompt();
  }

  /**
   * Handle set-value command with batched JSON data
   * ui:[command-id]:set-value:[player]:[data]
   */
  private handleSetValueCommand(parts: string[]): void {
    const player = parts[3];
    // JSON data may contain colons, so join all remaining parts
    const jsonData = parts.slice(4).join("|") || "{}";

    try {
      const data = JSON.parse(jsonData);

      console.log(`\n📊 === Battle State Update ===`);

      // Display P1 state
      if (data.p1) {
        console.log(`\n🔵 P1 State:`);
        if (data.p1.phase) console.log(`   Phase: ${data.p1.phase}`);
        if (data.p1.is_turn !== undefined)
          console.log(`   Turn: ${data.p1.is_turn ? "✅" : "⏸️"}`);
        if (data.p1.a_hp) console.log(`   HP: ${data.p1.a_hp}`);
        if (data.p1.a_attack)
          console.log(`   Attack: ${data.p1.a_attack.toUpperCase()}`);
        if (data.p1.dp_total !== undefined)
          console.log(`   DP: ${data.p1.dp_total} (${data.p1.dp_count}/8)`);
        if (data.p1.deck_count !== undefined)
          console.log(`   Deck: ${data.p1.deck_count}`);
        if (data.p1.trash_count !== undefined)
          console.log(`   Trash: ${data.p1.trash_count}`);
        if (data.p1.win_count) console.log(`   Wins: ${data.p1.win_count}/3`);
      }

      // Display P2 state
      if (data.p2) {
        console.log(`\n🔴 P2 State:`);
        if (data.p2.phase) console.log(`   Phase: ${data.p2.phase}`);
        if (data.p2.is_turn !== undefined)
          console.log(`   Turn: ${data.p2.is_turn ? "✅" : "⏸️"}`);
        if (data.p2.a_hp) console.log(`   HP: ${data.p2.a_hp}`);
        if (data.p2.a_attack)
          console.log(`   Attack: ${data.p2.a_attack.toUpperCase()}`);
        if (data.p2.dp_total !== undefined)
          console.log(`   DP: ${data.p2.dp_total} (${data.p2.dp_count}/8)`);
        if (data.p2.deck_count !== undefined)
          console.log(`   Deck: ${data.p2.deck_count}`);
        if (data.p2.trash_count !== undefined)
          console.log(`   Trash: ${data.p2.trash_count}`);
        if (data.p2.win_count) console.log(`   Wins: ${data.p2.win_count}/3`);
      }

      console.log(`\n========================\n`);
    } catch (err) {
      console.error(`❌ Failed to parse set-value data:`, err);
    }
  }

  /**
   * Handle card command: card:[command-id]:[player]:[position]:[card-data]
   */
  private handleCardCommand(parts: string[]): void {
    const player = parts[2];
    const position = parts[3];
    const cardData = parts[4];

    if (cardData) {
      console.log(
        `🃏 Card at ${player} ${position}: ${cardData.substring(0, 50)}...`
      );
    } else {
      console.log(`🃏 Removed card from ${player} ${position}`);
    }

    this.rl.prompt();
  }

  /**
   * Setup REPL event handlers
   */
  private setupReplHandlers(): void {
    this.rl.on("line", async (input) => {
      await this.processInput(input);
    });

    // Handle Ctrl+C
    this.rl.on("close", () => {
      console.log("\n👋 Exiting...");
      this.client.disconnect();
      process.exit(0);
    });
  }

  /**
   * Process user input
   */
  private async processInput(input: string): Promise<void> {
    const trimmed = input.trim();

    if (!trimmed) {
      this.rl.prompt();
      return;
    }

    // Process local REPL commands first
    switch (trimmed.toLowerCase()) {
      case "connect":
        try {
          await this.client.connect();
        } catch (err) {
          console.error("Failed to connect:", err);
        }
        this.rl.prompt();
        return;

      case "disconnect":
        this.client.disconnect();
        this.rl.prompt();
        return;

      case "leave":
        console.log("Leaving battle...");
        this.client.send({ type: "leave" });
        this.rl.prompt();
        return;

      case "status":
        console.log(
          this.client.isConnected()
            ? "✅ Connected to server"
            : "❌ Disconnected from server"
        );
        this.rl.prompt();
        return;

      case "help":
        this.showHelp();
        this.rl.prompt();
        return;
    }

    // If not a local command, try to send to server
    this.sendToServer(trimmed);
  }

  /**
   * Send message to server
   */
  private sendToServer(input: string): void {
    // Try to parse as JSON first
    let message;
    try {
      message = JSON.parse(input);
    } catch {
      // If not JSON, treat as a simple command
      message = { type: input };
    }

    console.log("📤 Sending:", JSON.stringify(message));
    this.client.send(message);
    this.rl.prompt();
  }

  /**
   * Show help message
   */
  private showHelp(): void {
    console.log("\nAvailable commands:");
    console.log("  connect          - Connect to server");
    console.log("  disconnect       - Disconnect from server");
    console.log("  leave            - Leave battle (disbands for all players)");
    console.log("  status           - Show connection status");
    console.log("  ping             - Send ping message");
    console.log("  help             - Show this help message");
    console.log("  {json}           - Send JSON message to server");
    console.log("  Ctrl+C           - Exit\n");
  }

  /**
   * Start the REPL
   */
  start(): void {
    console.log("\n💬 REPL Commands:");
    console.log("   connect          - Connect to server");
    console.log("   disconnect       - Disconnect from server");
    console.log("   leave            - Leave battle (disbands for all)");
    console.log("   status           - Show connection status");
    console.log("   ping             - Send ping message");
    console.log("   {json}           - Send JSON message to server");
    console.log("   Ctrl+C           - Exit\n");
    this.rl.prompt();
  }
}

export { REPLClient };
