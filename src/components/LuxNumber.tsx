import React, { useEffect, useRef, useState } from 'react';

interface LuxNumberProps {
  value: number;
  format?: (val: number) => string;
  duration?: number;
  className?: string;
}

/**
 * Smooth mechanical counter for KPI values.
 * Uses tabular-nums so figures stay perfectly aligned during transitions
 * and automatically skips animation when prefers-reduced-motion is set.
 */
export const LuxNumber: React.FC<LuxNumberProps> = ({
  value,
  format = (v) => String(Math.round(v)),
  duration = 460,
  className = '',
}) => {
  const [displayValue, setDisplayValue] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    prevRef.current = end;

    if (start === end) {
      setDisplayValue(end);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setDisplayValue(end);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Ease out cubic — heavy, smooth watchmaker deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(start + (end - start) * eased);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(end);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration]);

  return <span className={`lux-nums ${className}`}>{format(displayValue)}</span>;
};
