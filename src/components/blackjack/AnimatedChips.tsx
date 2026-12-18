"use client";

import { useEffect, useRef, useState } from "react";
import { cn, formatChips } from "@/lib/utils";

interface AnimatedChipsProps {
  value: number;
  className?: string;
}

export function AnimatedChips({ value, className }: AnimatedChipsProps) {
  const [displayed, setDisplayed] = useState(value);
  const [trend, setTrend] = useState<"up" | "down" | null>(null);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    const diff = value - startVal;
    if (diff === 0) return;

    prevRef.current = value;
    setTrend(diff > 0 ? "up" : "down");

    const duration = 520;
    const startTime = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayed(Math.round(startVal + diff * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplayed(value);
        setTimeout(() => setTrend(null), 300);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return (
    <span
      className={cn(
        "font-mono font-bold transition-colors duration-300",
        trend === "up"
          ? "text-emerald-300 scale-105"
          : trend === "down"
          ? "text-rose-300"
          : "text-amber-300",
        className
      )}
    >
      {formatChips(displayed)}
    </span>
  );
}
