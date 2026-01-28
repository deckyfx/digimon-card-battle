import { TimerVariant, ComponentSize } from "@src/types/ui";
interface TimerProps {
  /**
   * Time remaining in seconds
   */
  seconds: number;
  /**
   * Color variant based on urgency
   * @default "warning"
   */
  variant?: TimerVariant;
  /**
   * Size variant
   * @default "md"
   */
  size?: ComponentSize;
  /**
   * Additional CSS classes
   */
  className?: string;
}

/**
 * Timer component with sand-clock icon and seconds display
 * Simple and clean countdown timer
 */
export default function Timer({
  seconds,
  variant = TimerVariant.Warning,
  size = ComponentSize.Md,
  className = "",
}: TimerProps) {
  // Color mappings
  const colorClasses = {
    warning: "text-warning",
    error: "text-error",
    info: "text-info",
  };

  // Size mappings
  const sizeClasses = {
    sm: {
      icon: "text-lg",
      text: "text-sm",
      gap: "gap-1",
    },
    md: {
      icon: "text-2xl",
      text: "text-base",
      gap: "gap-2",
    },
    lg: {
      icon: "text-3xl",
      text: "text-lg",
      gap: "gap-2",
    },
    xl: {
      icon: "text-4xl",
      text: "text-xl",
      gap: "gap-3",
    },
  };

  const sizeConfig = sizeClasses[size];

  return (
    <div
      className={`flex items-center ${sizeConfig.gap} ${colorClasses[variant]} ${className}`}
    >
      <i className={`fa-solid fa-hourglass-half ${sizeConfig.icon}`}></i>
      <span className={`font-bold ${sizeConfig.text}`}>{seconds}s</span>
    </div>
  );
}
