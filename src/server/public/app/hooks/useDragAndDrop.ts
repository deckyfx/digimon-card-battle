import { useState } from "react";
import type { DragEvent } from "react";
import { tryErrorSync } from "@utils/tryError";

/**
 * Draggable item configuration
 */
export interface DraggableConfig<T = any> {
  data: T;
  type?: string;
  onDragStart?: (data: T) => void;
  onDragEnd?: (data: T) => void;
}

/**
 * Droppable area configuration
 */
export interface DroppableConfig<T = any> {
  accept?: string | string[];
  onDrop: (data: T, event: DragEvent) => void;
  onDragOver?: (event: DragEvent) => void;
  onDragEnter?: (event: DragEvent) => void;
  onDragLeave?: (event: DragEvent) => void;
  canDrop?: (data: T) => boolean;
}

/**
 * Hook to make an element draggable
 *
 * @example
 * const { isDragging, dragProps } = useDraggable({
 *   data: { id: '123', name: 'Card' },
 *   type: 'card',
 *   onDragStart: (data) => console.log('Started dragging', data),
 * });
 *
 * <div {...dragProps} className={isDragging ? 'opacity-50' : ''}>
 *   Drag me!
 * </div>
 */
export function useDraggable<T = any>({
  data,
  type = "default",
  onDragStart,
  onDragEnd,
}: DraggableConfig<T>) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragStart = (e: DragEvent) => {
    setIsDragging(true);

    // Store data in the drag event
    e.dataTransfer.setData("application/json", JSON.stringify({ type, data }));
    e.dataTransfer.effectAllowed = "move";

    onDragStart?.(data);
  };

  const handleDragEnd = (e: DragEvent) => {
    setIsDragging(false);
    onDragEnd?.(data);
  };

  return {
    isDragging,
    dragProps: {
      draggable: true,
      onDragStart: handleDragStart,
      onDragEnd: handleDragEnd,
    },
  };
}

/**
 * Hook to make an element droppable
 *
 * @example
 * const { isOver, dropProps } = useDroppable({
 *   accept: 'card',
 *   onDrop: (data) => console.log('Dropped', data),
 *   canDrop: (data) => data.id !== 'forbidden',
 * });
 *
 * <div {...dropProps} className={isOver ? 'bg-blue-100' : ''}>
 *   Drop here!
 * </div>
 */
export function useDroppable<T = any>({
  accept,
  onDrop,
  onDragOver,
  onDragEnter,
  onDragLeave,
  canDrop,
}: DroppableConfig<T>) {
  const [isOver, setIsOver] = useState(false);

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    onDragOver?.(e);
  };

  const handleDragEnter = (e: DragEvent) => {
    e.preventDefault();

    // Check if we accept this type
    const transferData = e.dataTransfer.types.includes("application/json");
    if (!transferData) return;

    setIsOver(true);
    onDragEnter?.(e);
  };

  const handleDragLeave = (e: DragEvent) => {
    // Only trigger if leaving the drop zone itself, not child elements
    if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsOver(false);
      onDragLeave?.(e);
    }
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsOver(false);

    const [, error] = tryErrorSync(() => {
      const jsonData = e.dataTransfer.getData("application/json");
      if (!jsonData) return;

      const { type, data } = JSON.parse(jsonData);

      // Check if we accept this type
      if (accept) {
        const acceptTypes = Array.isArray(accept) ? accept : [accept];
        if (!acceptTypes.includes(type)) return;
      }

      // Check if we can drop
      if (canDrop && !canDrop(data)) return;

      onDrop(data, e);
    });

    if (error) {
      console.error("Failed to parse drag data:", error);
    }
  };

  return {
    isOver,
    dropProps: {
      onDragOver: handleDragOver,
      onDragEnter: handleDragEnter,
      onDragLeave: handleDragLeave,
      onDrop: handleDrop,
    },
  };
}

/**
 * Helper to create a visual drag ghost/preview
 */
export function setDragImage(
  e: DragEvent,
  element: HTMLElement,
  offsetX = 0,
  offsetY = 0,
) {
  e.dataTransfer.setDragImage(element, offsetX, offsetY);
}
