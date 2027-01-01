import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

interface HoldToDeleteButtonProps {
  onDelete: () => void;
  title?: string;
  holdDurationMs?: number;
}

export function HoldToDeleteButton({
  onDelete,
  title = 'Hold to delete',
  holdDurationMs = 650,
}: HoldToDeleteButtonProps) {
  const [isHolding, setIsHolding] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearHold = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsHolding(false);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    clearHold();
    setIsHolding(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setIsHolding(false);
      onDelete();
    }, holdDurationMs);
  };

  const handlePointerEnd = (e: React.PointerEvent) => {
    e.stopPropagation();
    clearHold();
  };

  const radius = 8;
  const circumference = 2 * Math.PI * radius;

  return (
    <button
      type="button"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onContextMenu={(e) => e.preventDefault()}
      title={title}
      aria-label={title}
      className={`relative inline-flex items-center justify-center p-1 rounded-full touch-none select-none transition-colors ${
        isHolding
          ? 'text-red-500 bg-red-500/10'
          : 'hover:text-red-500'
      }`}
    >
      <svg
        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
        viewBox="0 0 20 20"
      >
        <circle
          cx="10"
          cy="10"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray={circumference}
          strokeDashoffset={isHolding ? 0 : circumference}
          style={{
            transition: isHolding
              ? `stroke-dashoffset ${holdDurationMs}ms linear`
              : 'stroke-dashoffset 150ms ease-out',
          }}
          className="text-red-500"
        />
      </svg>
      <Trash2 className="w-3 h-3 relative z-10" />
    </button>
  );
}
