'use client';

import { ChevronsLeftRight } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

/**
 * Before/after image slider. The "start" item is clipped to the left of the handle, the "end" item
 * fills the frame under it. Drag (mouse or touch), click anywhere, or focus the handle and use the
 * arrow keys, Home and End. The layout is fixed left-to-right so it reads the same in Arabic.
 */
type ComparisonState = { position: number; setPosition: (value: number) => void };

const ComparisonContext = createContext<ComparisonState | null>(null);

function useComparison(): ComparisonState {
  const state = useContext(ComparisonContext);
  if (!state) throw new Error('Comparison parts must be used inside <Comparison>.');
  return state;
}

const clamp = (value: number) => Math.min(100, Math.max(0, value));

export function Comparison({
  children,
  className = '',
  defaultPosition = 50,
}: {
  children: ReactNode;
  className?: string;
  /** Where the handle starts, as a percentage from the left. */
  defaultPosition?: number;
}) {
  const [position, setPositionState] = useState(clamp(defaultPosition));
  const frameRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const setPosition = useCallback((value: number) => setPositionState(clamp(value)), []);

  const moveTo = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0) setPosition(((clientX - rect.left) / rect.width) * 100);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    moveTo(event.clientX);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) moveTo(event.clientX);
  };
  const stopDragging = () => {
    dragging.current = false;
  };

  return (
    <ComparisonContext.Provider value={{ position, setPosition }}>
      <div
        ref={frameRef}
        dir="ltr"
        className={`c-comparison ${className}`}
        style={{ '--position': `${position}%` } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stopDragging}
        onPointerCancel={stopDragging}
      >
        {children}
      </div>
    </ComparisonContext.Provider>
  );
}

export function ComparisonItem({
  position,
  children,
  label,
}: {
  /** "start" is the before image (left of the handle), "end" the after image. */
  position: 'start' | 'end';
  children: ReactNode;
  /** Optional corner tag, e.g. "Before". */
  label?: string;
}) {
  return (
    <div className="c-comparison-item" data-position={position}>
      {children}
      {label && (
        <span aria-hidden="true" className="c-comparison-label">
          {label}
        </span>
      )}
    </div>
  );
}

export function ComparisonHandle({ label = 'Compare before and after' }: { label?: string }) {
  const { position, setPosition } = useComparison();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    const next =
      event.key === 'ArrowLeft' || event.key === 'ArrowDown'
        ? position - step
        : event.key === 'ArrowRight' || event.key === 'ArrowUp'
          ? position + step
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? 100
              : null;
    if (next === null) return;
    event.preventDefault();
    setPosition(next);
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(position)}
      aria-valuetext={`${Math.round(position)}%`}
      className="c-comparison-handle"
      onKeyDown={onKeyDown}
    >
      <span aria-hidden="true" className="c-comparison-knob">
        <ChevronsLeftRight className="size-4" />
      </span>
    </div>
  );
}
