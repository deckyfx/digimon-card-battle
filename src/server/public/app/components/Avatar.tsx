import { ComponentSize } from "@src/types/ui";

interface AvatarProps {
  /**
   * Display name for the avatar (first letter will be used as initial)
   */
  name: string;
  /**
   * Size variant
   * @default "md"
   */
  size?: "sm" | "md" | "lg" | "xl";
  /**
   * Additional CSS classes
   */
  className?: string;
}

/**
 * Avatar component with centered user initials
 * Displays the first letter of the name in a circular avatar
 */
export default function Avatar({ name, size = ComponentSize.Md, className = "" }: AvatarProps) {
  // Get first letter and uppercase it
  const initial = name.charAt(0).toUpperCase();

  // Size mappings
  const sizeClasses = {
    sm: "w-8 h-8 text-sm",
    md: "w-12 h-12 text-xl",
    lg: "w-16 h-16 text-2xl",
    xl: "w-20 h-20 text-3xl",
  };

  return (
    <div className={`avatar ${className}`}>
      <div
        className={`bg-neutral text-neutral-content rounded-full ${sizeClasses[size]} flex items-center justify-center`}
      >
        <span className="font-semibold">{initial}</span>
      </div>
    </div>
  );
}
