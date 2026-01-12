/**
 * WebGL/Phaser Game Configuration
 */

/**
 * Show FPS counter in top-left corner
 */
export const SHOW_FPS_COUNTER = true;

/**
 * Enable debug mode for development
 */
export const DEBUG_MODE = true;

/**
 * Show debug zone visualizations on BattleBoard
 * (colored boxes and labels for UI zones)
 */
export const SHOW_DEBUG_BATTLE_BOARD_ZONES = false;

/**
 * Debug mode switches - toggle which system to debug
 * Only one should be true at a time for clear testing
 */

/**
 * Debug single Card object (demo card in center)
 * Enables: CardDebugPanel, demo card rendering
 * Disables: BattleBoard, BattleBoardDebugPanel
 */
export const DEBUG_CARD_OBJECT = true;

/**
 * Debug BattleBoard object (full battle board)
 * Enables: BattleBoard, BattleBoardDebugPanel
 * Disables: Demo card, CardDebugPanel
 */
export const DEBUG_BATTLEBOARD_OBJECT = false;
