import React from 'react';

interface ResizeHandleProps {
  orientation: 'vertical' | 'horizontal';
  onDelta: (deltaPx: number) => void;
  onResizeEnd?: () => void;
  ariaLabel: string;
}

/**
 * Pointer- and touch-friendly panel resizer optimized for iPad fingers and desktop trackpads.
 * Renders a crisp 1px broadcast hairline with an expanded invisible touch hit zone.
 */
export const ResizeHandle: React.FC<ResizeHandleProps> = ({
  orientation,
  onDelta,
  onResizeEnd,
  ariaLabel,
}) => {
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    let lastPos = orientation === 'vertical' ? e.clientX : e.clientY;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const currentPos = orientation === 'vertical' ? moveEvent.clientX : moveEvent.clientY;
      const delta = currentPos - lastPos;
      lastPos = currentPos;
      if (delta !== 0) {
        onDelta(delta);
      }
    };

    const handlePointerUp = () => {
      target.removeEventListener('pointermove', handlePointerMove);
      target.removeEventListener('pointerup', handlePointerUp);
      target.removeEventListener('pointercancel', handlePointerUp);
      onResizeEnd?.();
    };

    target.addEventListener('pointermove', handlePointerMove);
    target.addEventListener('pointerup', handlePointerUp);
    target.addEventListener('pointercancel', handlePointerUp);
  };

  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        className="group relative z-20 w-[6px] shrink-0 cursor-col-resize touch-none bg-[#101216] transition-colors before:absolute before:inset-y-0 before:-right-2 before:-left-2 before:content-[''] hover:bg-[#3B82F6]/60 active:bg-[#3B82F6]"
      >
        <div className="mx-auto h-full w-px bg-[#303640] group-hover:bg-[#3B82F6]" />
      </div>
    );
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      className="group relative z-20 h-[6px] w-full shrink-0 cursor-row-resize touch-none bg-[#101216] transition-colors before:absolute before:inset-x-0 before:-top-2 before:-bottom-2 before:content-[''] hover:bg-[#3B82F6]/60 active:bg-[#3B82F6]"
    >
      <div className="my-auto h-px w-full bg-[#303640] group-hover:bg-[#3B82F6]" />
    </div>
  );
};
