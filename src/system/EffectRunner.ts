/**
 * Effect script runner
 * Executes effect scripts in a safe context
 */

import type { EffectContext } from "./EffectContext";
import { createPlayerProxy } from "./EffectContext";

export class EffectRunner {
  /**
   * Execute an effect script with given context
   * @param script - JavaScript code to execute
   * @param context - Effect execution context
   * @returns Modified context after execution
   */
  execute(script: string, context: EffectContext): EffectContext {
    // Create proxied contexts for safety
    const ownProxy = createPlayerProxy(context.own);
    const opponentProxy = createPlayerProxy(context.opponent);

    // Initialize command queue
    const commands: string[] = [];

    // Create safe execution context
    const safeContext = {
      own: ownProxy,
      opponent: opponentProxy,
      commands: commands
    };

    try {
      // Create a function from the script and execute it
      const fn = new Function("own", "opponent", "commands", script);
      fn(
        safeContext.own,
        safeContext.opponent,
        safeContext.commands
      );

      return {
        own: safeContext.own,
        opponent: safeContext.opponent,
        commands: safeContext.commands
      };
    } catch (error) {
      console.error("Effect script execution error:", error);
      console.error("Script:", script);
      throw error;
    }
  }

  /**
   * Validate a script without executing it
   * @param script - JavaScript code to validate
   * @returns True if valid, false otherwise
   */
  validate(script: string): { valid: boolean; error?: string } {
    try {
      new Function("own", "opponent", "commands", script);
      return { valid: true };
    } catch (error) {
      return {
        valid: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }
}
