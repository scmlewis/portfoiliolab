"use client";

import React, { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "motion/react";

interface AnimatedNumberProps {
  value: number;
  format: (value: number) => string;
  className?: string;
  duration?: number;
}

export function AnimatedNumber({
  value,
  format,
  className,
  duration = 0.42,
}: AnimatedNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(value);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    const from = prevValueRef.current;
    prevValueRef.current = value;

    if (
      prefersReducedMotion ||
      !Number.isFinite(from) ||
      !Number.isFinite(value) ||
      from === value
    ) {
      setDisplayValue(value);
      return;
    }

    const controls = animate(from, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplayValue(latest),
    });

    return () => controls.stop();
  }, [value, duration, prefersReducedMotion]);

  return <span className={className}>{format(displayValue)}</span>;
}
