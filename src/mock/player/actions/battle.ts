/**
 * Battle action
 * Handles battle WebSocket connection and gameplay using EdenTreaty
 */

import { flow, type ActionFlow } from "../ActionFlow";
import type { MockPlayerContext } from "./types";
import type { treaty } from "@elysiajs/eden";
import type { App } from "@src/server/index";
import {
  RANDOM_ACTION_REDRAW_CARDS_CHANCE,
  RANDOM_ACTION_CANCEL_DIGIMON_CHANCE,
  MULLIGAN_RESPONSE_DELAY_MS,
} from "../parameter";
import { getHandPosition, getActivePosition, TurnSelectionOption } from "@game/types";

/**
 * Create battle connection workflow
 * Called when "room_ready" event is received
 * Connects to battle WebSocket using EdenTreaty
 *
 * @param eden - EdenTreaty client instance
 */
export function createBattleConnectWorkflow(
  eden: ReturnType<typeof treaty<App>>,
): ActionFlow<MockPlayerContext> {
  return flow<MockPlayerContext>()
    .log((ctx) => `🎮 Connecting to battle: ${ctx.roomId}`)
    .step(async (ctx) => {
      console.log("   Connecting to battle WebSocket...");

      return new Promise<MockPlayerContext>((resolve, reject) => {
        // Connect using Eden Treaty WebSocket (fully typed!)
        const battle = eden.ws.battle.subscribe({});

        // Setup message handlers (event-driven!)
        battle.subscribe((msg) => {
          // Extract data from MessageEvent wrapper
          const { data: message } = msg;

          console.log(`📥 Battle message: ${message.type}`);

          switch (message.type) {
            case "connected":
              ctx.battleSocketId = message.socketId; // Store socket ID
              console.log(`   ✅ Battle connected: ${message.battleId}`);
              console.log(`   Socket ID: ${message.socketId}`);
              console.log(`   ${message.message}`);

              // Now that we have socket ID, send player_ready
              battle.send({
                type: "player_ready",
                socketId: message.socketId,
                playerId: ctx.playerId!,
                roomId: ctx.roomId!,
              });
              console.log("   📤 Sent player_ready with socket ID");
              break;

            case "waiting_for_opponent":
              console.log(`   ⏳ ${message.message}`);
              break;

            case "both_ready":
              console.log(`   ✅ Both players ready! ${message.message}`);
              break;

            case "pre_battle_data":
              console.log(`   🎮 Pre-battle data received`);
              console.log(`   Stage: ${message.stage}`);
              console.log(
                `   P1: ${message.opponent.player1.displayName} (${message.opponent.player1.role})`,
              );
              console.log(
                `   P2: ${message.opponent.player2.displayName} (${message.opponent.player2.role})`,
              );
              break;

            case "turn_selection_prompt":
              console.log(`   🎲 Turn selection prompt received`);
              console.log(
                `   Options: ${message.options.map((o) => o.label).join(", ")}`,
              );
              console.log(`   Timeout: ${message.timeoutSeconds}s`);

              // TODO: Auto-select turn order (for now just pick Option A)
              setTimeout(() => {
                if (ctx.battleSocketId) {
                  battle.send({
                    type: "turn_selection",
                    socketId: ctx.battleSocketId,
                    playerId: ctx.playerId!,
                    roomId: ctx.roomId!,
                    selectedOption: TurnSelectionOption.OptionA,
                  });
                  console.log(`   📤 Sent turn_selection: Option A`);
                }
              }, 1000);
              break;

            case "turn_selection_waiting":
              console.log(`   ⏳ ${message.message}`);
              break;

            case "turn_order_result":
              console.log(`   🎲 Turn order result:`);
              console.log(
                `   P1: ${message.player1TurnOrder || "not selected"}`,
              );
              console.log(
                `   P2: ${message.player2TurnOrder || "not selected"}`,
              );
              console.log(`   First player: ${message.firstPlayer}`);
              break;

            case "battle_start":
              console.log(
                `   🎮 Battle started! Transitioning to InBattleScene...`,
              );
              console.log(
                `   Turn order - P1: ${message.player1TurnOrder}, P2: ${message.player2TurnOrder}`,
              );
              console.log(`   First player: ${message.firstPlayer}`);

              // Store who goes first for mulligan decision
              ctx.firstPlayer = message.firstPlayer;

              if (ctx.battleSocketId) {
                battle.send({
                  type: "in_battle_ready",
                  socketId: ctx.battleSocketId,
                  playerId: ctx.playerId!,
                  roomId: ctx.roomId!,
                });
                console.log(`   📤 Sent in_battle_ready signal`);
              }
              break;

            case "in_battle_waiting":
              console.log(`   ⏳ Waiting for opponent to load battle scene...`);
              break;

            case "error":
              console.error(`   ❌ Battle error: ${message.message}`);
              break;

            case "game_state_init":
              console.log("   🎴 Got Game State init");
              break;

            case "card_drawn":
              console.log(
                `   🃏 Card drawn: Player ${message.playerId}, Card ${message.cardUniqueId}, Slot ${message.handSlot}`,
              );
              break;

            case "mulligan_prompt":
              console.log(`   ❓ Mulligan prompt: ${message.question}`);
              console.log(`   Buttons: ${message.buttons.join(", ")}`);

              // Check if forced redraw (only 1 button)
              let choice: "keep" | "redraw";
              if (message.buttons.length === 1) {
                // Forced redraw - only one option
                choice = "redraw";
                console.log(
                  `   🤖 Mock player forced to redraw (only 1 option)`,
                );
              } else {
                // Normal mulligan: Weighted random decision
                // RANDOM_ACTION_REDRAW_CARDS_CHANCE% chance to redraw, (100 - RANDOM_ACTION_REDRAW_CARDS_CHANCE)% chance to keep
                const randomValue = Math.random() * 100;
                choice =
                  randomValue < RANDOM_ACTION_REDRAW_CARDS_CHANCE
                    ? "redraw"
                    : "keep";

                console.log(
                  `   🤖 Mock player chooses to ${choice} hand (${randomValue.toFixed(1)}% < ${RANDOM_ACTION_REDRAW_CARDS_CHANCE}% = ${choice === "redraw"})`,
                );
              }

              // Increment mulligan count
              ctx.mulliganCount++;

              // Auto-respond after a short delay
              setTimeout(() => {
                if (ctx.battleSocketId) {
                  battle.send({
                    type: "mulligan_response",
                    socketId: ctx.battleSocketId,
                    playerId: ctx.playerId!,
                    roomId: ctx.roomId!,
                    choice: choice,
                  });
                  console.log(`   📤 Sent mulligan_response: ${choice}`);
                }
              }, MULLIGAN_RESPONSE_DELAY_MS);
              break;

            case "card_discarded":
              console.log(
                `   🗑️ Card discarded: Player ${message.playerId}, Card ${message.cardUniqueId}, Slot ${message.handSlot}`,
              );
              break;

            case "select_active_digimon":
              console.log(`   🎯 Select Active Digimon prompt received`);
              console.log(
                `   Selectable slots: ${message.selectableHandSlots.join(", ")}`,
              );

              // Pick randomly from offered positions
              const randomIndex = Math.floor(
                Math.random() * message.selectableHandSlots.length,
              );
              const selectedSlot = message.selectableHandSlots[randomIndex]!;

              console.log(
                `   🤖 Mock player randomly selects slot ${selectedSlot} (index ${randomIndex}/${message.selectableHandSlots.length - 1})`,
              );

              // Auto-respond after a short delay
              setTimeout(() => {
                if (ctx.battleSocketId) {
                  battle.send({
                    type: "active_digimon_selected",
                    socketId: ctx.battleSocketId,
                    playerId: ctx.playerId!,
                    roomId: ctx.roomId!,
                    handSlot: selectedSlot,
                  });
                  console.log(
                    `   📤 Sent active_digimon_selected: slot ${selectedSlot}`,
                  );
                }
              }, MULLIGAN_RESPONSE_DELAY_MS);
              break;

            case "opponent_selecting_digimon":
              console.log(
                `   👀 ${message.opponentName} is selecting their active Digimon...`,
              );
              console.log(`   🤖 Mock player is idle, just watching`);
              break;

            case "set_digimon":
              console.log(`   📋 Set Digimon confirmation prompt received`);
              console.log(
                `   Card: ${message.cardData.name} (${message.cardData.number})`,
              );
              console.log(`   Penalty: ${message.penaltyFlag || "none"}`);

              // Weighted random decision using RANDOM_ACTION_CANCEL_DIGIMON_CHANCE
              const randomValue = Math.random() * 100;
              const endPreparation =
                randomValue >= RANDOM_ACTION_CANCEL_DIGIMON_CHANCE;

              console.log(
                `   🤖 Mock player chooses to ${endPreparation ? "CONFIRM" : "CANCEL"} (${randomValue.toFixed(1)}% >= ${RANDOM_ACTION_CANCEL_DIGIMON_CHANCE}% = ${endPreparation})`,
              );

              // Auto-respond after a short delay
              setTimeout(() => {
                if (ctx.battleSocketId) {
                  battle.send({
                    type: "preparation_response",
                    socketId: ctx.battleSocketId,
                    playerId: ctx.playerId!,
                    roomId: ctx.roomId!,
                    endPreparation: endPreparation,
                  });
                  console.log(
                    `   📤 Sent preparation_response: ${endPreparation ? "YES" : "NO"}`,
                  );
                }
              }, MULLIGAN_RESPONSE_DELAY_MS);
              break;

            case "card_moved":
              console.log(
                `   👀 Player ${message.playerId} move card ${message.cardUniqueId} From ${message.fromPosition} To ${message.toPosition}`,
              );
              break;

            case "select_dp_prompt":
              console.log(`   🃏 Select DP prompt received`);
              console.log(
                `   Selectable slots: ${message.selectableHandSlots.join(", ")}`,
              );

              // Pick randomly from offered positions
              const randomDPIndex = Math.floor(
                Math.random() * message.selectableHandSlots.length,
              );
              const selectedDPSlot = message.selectableHandSlots[randomDPIndex]!;

              console.log(
                `   🤖 Mock player randomly selects DP slot ${selectedDPSlot} (index ${randomDPIndex}/${message.selectableHandSlots.length - 1})`,
              );

              // Auto-respond after a short delay
              setTimeout(() => {
                if (ctx.battleSocketId) {
                  battle.send({
                    type: "dp_card_selected",
                    socketId: ctx.battleSocketId,
                    playerId: ctx.playerId!,
                    roomId: ctx.roomId!,
                    handSlot: selectedDPSlot,
                  });
                  console.log(`   📤 Sent dp_card_selected: slot ${selectedDPSlot}`);
                }
              }, MULLIGAN_RESPONSE_DELAY_MS);
              break;

            case "dp_selection_waiting":
              console.log(`   ⏳ ${message.opponentName} is selecting DP card`);
              break;

            case "dp_card_placed":
              console.log(
                `   📥 DP card placed: ${getHandPosition(message.handPosition - 1)} → ${message.dpPosition}`,
              );
              console.log(`   DP Total: ${message.dpTotal}, Count: ${message.dpCount}`);
              break;

            case "digivolve_option_prompt":
              console.log(`   🔄 Digivolve option prompt received`);
              console.log(
                `   Selectable slots: ${message.selectableHandSlots.join(", ")}`,
              );
              // Mock player doesn't auto-select digivolve options
              break;

            case "digivolve_option_waiting":
              console.log(
                `   ⏳ ${message.opponentName} is selecting digivolve option`,
              );
              break;

            case "support_card_placed":
              console.log(`   🎴 Support card placed from ${getHandPosition(message.handPosition - 1)}`);
              break;

            case "support_card_not_applicable":
              console.log(`   ⚠️ Support card not applicable: ${message.reason}`);
              break;

            case "select_digivolve_digimon_prompt":
              console.log(`   🦖 Select digivolve digimon prompt received`);
              console.log(
                `   Selectable hand slots: ${message.selectableHandSlots.join(", ")}`,
              );
              console.log(
                `   Eligible active slots: ${message.eligibleActiveSlots.join(", ")}`,
              );
              // Mock player doesn't auto-digivolve
              break;

            case "digivolve_digimon_waiting":
              console.log(
                `   ⏳ ${message.opponentName} is selecting digimon to digivolve`,
              );
              break;

            case "digimon_digivolved":
              console.log(
                `   🔥 Digimon digivolved: ${getHandPosition(message.handPosition - 1)} → ${getActivePosition(message.activePosition)}`,
              );
              break;

            case "digivolve_phase_complete":
              console.log(`   ✅ Digivolve phase complete`);
              break;

            case "turn_switch_notification":
              console.log(
                `   🔄 Turn switch notification: ${message.opponentName} (${message.reason})`,
              );
              console.log(
                `   ${message.receivingTurn ? "You get the turn!" : "Turn switches to opponent"}`,
              );
              break;

            case "turn_switch":
              console.log(`   🔄 Turn switched to: ${message.newTurnPlayer}`);
              break;

            case "opponent_left":
              console.log(`   🚪 ${message.message}`);
              console.log("   Exiting MockPlayer...");
              // Cleanup and exit
              battle.close();
              process.exit(0);

            default:
              // TypeScript exhaustiveness check - should never reach here
              console.log(`   📦 Unknown message:`, message);
          }
        });

        // Handle connection open
        battle.on("open", () => {
          console.log("   ✅ Battle WebSocket connected");

          // Send connect message
          battle.send({
            type: "connect",
            playerId: ctx.playerId!,
            roomId: ctx.roomId!,
          });
          console.log("   📤 Sent connect, waiting for socket ID...");

          // Mutate context in place (class instance)
          ctx.battleWs = battle;

          resolve(ctx);
        });

        // Handle connection errors
        battle.on("error", (error) => {
          console.error("   ❌ Battle WebSocket error:", error);
          reject(new Error("Failed to connect to battle"));
        });

        // Handle connection close
        battle.on("close", () => {
          console.log("   🔌 Battle WebSocket disconnected");
        });
      });
    })
    .log("✅ Connected to battle - ready to play!")
    .delay(60000) // Stay connected for 1 minute
    .log("🏁 Battle simulation complete");
}

/**
 * Battle flow placeholder (no longer used - replaced by event-driven workflow)
 * Kept for backward compatibility with main flow structure
 */
export function createBattleFlow(): ActionFlow<MockPlayerContext> {
  return flow<MockPlayerContext>()
    .log("   (Battle connection handled by event-driven workflow)")
    .delay(1000);
}
