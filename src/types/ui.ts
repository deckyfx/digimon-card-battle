/**
 * UI Component Types
 * Shared type definitions for UI components
 */

// ============================================================================
// COMPONENT SIZE
// ============================================================================

/**
 * Component size variants
 *
 * @property Sm - Small size
 * @property Md - Medium size (default)
 * @property Lg - Large size
 * @property Xl - Extra large size
 */
export const ComponentSize = {
  Sm: "sm",
  Md: "md",
  Lg: "lg",
  Xl: "xl",
} as const;

export type ComponentSize = (typeof ComponentSize)[keyof typeof ComponentSize];
export const ComponentSizeValues = Object.values(ComponentSize) as readonly ComponentSize[];

// ============================================================================
// TIMER VARIANT
// ============================================================================

/**
 * Timer color variants
 *
 * @property Warning - Yellow/warning color (default)
 * @property Error - Red/error color
 * @property Info - Blue/info color
 */
export const TimerVariant = {
  Warning: "warning",
  Error: "error",
  Info: "info",
} as const;

export type TimerVariant = (typeof TimerVariant)[keyof typeof TimerVariant];
export const TimerVariantValues = Object.values(TimerVariant) as readonly TimerVariant[];

// ============================================================================
// TOAST TYPE
// ============================================================================

/**
 * Toast notification types
 *
 * @property Success - Success notification (green)
 * @property Error - Error notification (red)
 * @property Info - Info notification (blue)
 */
export const ToastType = {
  Success: "success",
  Error: "error",
  Info: "info",
} as const;

export type ToastType = (typeof ToastType)[keyof typeof ToastType];
export const ToastTypeValues = Object.values(ToastType) as readonly ToastType[];

// ============================================================================
// WARNING LEVEL
// ============================================================================

/**
 * Warning level for text boxes
 *
 * @property Normal - Normal state (no warning)
 * @property Warning - Warning state (yellow)
 * @property Critical - Critical state (red)
 */
export const WarningLevel = {
  Normal: "normal",
  Warning: "warning",
  Critical: "critical",
} as const;

export type WarningLevel = (typeof WarningLevel)[keyof typeof WarningLevel];
export const WarningLevelValues = Object.values(WarningLevel) as readonly WarningLevel[];
