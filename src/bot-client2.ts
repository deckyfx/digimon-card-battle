/**
 * Automated Bot Client 2 - Plays as Taichi (P2)
 * Makes random decisions to test the battle system
 */

import { ClientSDK } from "./ClientSDK";

const WS_URL = "ws://localhost:10020/ws/new-battle-system";
const BATTLE_ID = "test-battle-1";
const PLAYER_ID = "b3fc638b-8eb2-46be-8289-2ac90c85e476"; // Taichi's UUID

console.log("🤖 Bot Client 2 (Taichi/P2) - Automated Mode");
console.log("Connecting to battle...\n");

const client = new ClientSDK(PLAYER_ID, WS_URL, BATTLE_ID);

// Track state
let myPlayerId = "p2";

client.onConnected = (data) => {
  console.log("✅ Connected to battle:", data.battleId);
  console.log("🤖 Bot is ready to play!\n");
};

client.onServerCommand = (command: string) => {
  console.log("📥 Server command:", command);

  const parts = command.split("|");
  const commandType = parts[0];
  const commandId = parts[1];

  switch (commandType) {
    case "prompt": {
      // prompt|[command-id]|[player]|[question]|[button1]|[button2]|...
      const commandId = parts[1];
      const buttons = parts.slice(4);
      const choice = Math.floor(Math.random() * buttons.length) + 1;

      console.log(`🤖 Bot choosing: ${choice}. ${buttons[choice - 1]}`);
      const response = `report|${commandId}|${choice}`;
      client.send({ type: "report", data: response });
      break;
    }

    case "pick": {
      // pick|[command-id]|[player]|[question]|[skipable]|[source]|[source]|...
      const skipable = parts[4] === "1";
      const sources = parts.slice(5);

      // Randomly decide to skip or pick
      if (skipable && Math.random() < 0.3) {
        console.log(`🤖 Bot skipping`);
        client.send({ type: "report", data: `report|${commandId}|` });
      } else if (sources.length > 0) {
        const choice = sources[Math.floor(Math.random() * sources.length)];
        console.log(`🤖 Bot picking: ${choice}`);
        client.send({ type: "report", data: `report|${commandId}|${choice}` });
      } else {
        console.log(`🤖 Bot skipping (no options)`);
        client.send({ type: "report", data: `report|${commandId}|` });
      }
      break;
    }

    case "attack": {
      // attack|[command-id]
      const attacks = ["c", "t", "x"];
      const attack = attacks[Math.floor(Math.random() * attacks.length)] || "c";

      console.log(`🤖 Bot attacking with: ${attack.toUpperCase()}`);
      const response = `attack|${commandId}|${myPlayerId}|${attack}`;
      client.send({ type: "attack", data: response });
      break;
    }

    case "ui": {
      const subtype = parts[2];

      switch (subtype) {
        case "dialog":
          console.log(`💬 ${parts[4]}: ${parts[5]}`);
          break;

        case "wait":
          console.log(`⏳ ${parts[4]}`);
          break;

        case "move-card":
          console.log(`🃏 Move: ${parts[4]} → ${parts[5]}`);
          break;

        case "set-value":
          try {
            // JSON data may contain colons, so join all remaining parts
            const jsonData = parts.slice(4).join("|") || "{}";
            const data = JSON.parse(jsonData);
            if (data.p2) {
              console.log(
                `📊 P2 State: HP=${data.p2.a_hp} DP=${data.p2.dp_total} Wins=${data.p2.win_count}/3`
              );
            }
          } catch (err) {
            // Ignore parse errors
          }
          break;
      }
      break;
    }
  }
};

client.onMessage = (data) => {
  if (data.type === "disbanded") {
    console.log("🚨 Battle disbanded:", data.reason);
    process.exit(0);
  } else if (data.type === "battleBegin") {
    console.log("⚔️  BATTLE BEGINS!");
  }
};

client.onDisconnected = () => {
  console.log("🔌 Disconnected from server");
  process.exit(0);
};

// Connect and start
client.connect().catch((err) => {
  console.error("❌ Failed to connect:", err);
  process.exit(1);
});

// Keep alive
process.on("SIGINT", () => {
  console.log("\n👋 Bot shutting down...");
  client.disconnect();
  process.exit(0);
});
