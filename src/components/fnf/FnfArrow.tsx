"use client";

import type { LaneIndex } from "@/games/fnf/songs";
import { cn } from "@/lib/utils";

const ARROW_ROTATION: Record<LaneIndex, string> = {
  0: "rotate-180", // Left
  1: "rotate-90", // Down
  2: "-rotate-90", // Up
  3: "rotate-0", // Right
};

const ARROW_FILL: Record<LaneIndex, { main: string; light: string; glow: string }> = {
  0: { main: "#d946ef", light: "#f5d0fe", glow: "drop-shadow(0 0 12px rgba(217,70,239,0.9))" }, // Magenta
  1: { main: "#06b6d4", light: "#cffafe", glow: "drop-shadow(0 0 12px rgba(6,182,212,0.9))" }, // Cyan
  2: { main: "#22c55e", light: "#dcfce7", glow: "drop-shadow(0 0 12px rgba(34,197,94,0.9))" }, // Lime
  3: { main: "#f43f5e", light: "#ffe4e6", glow: "drop-shadow(0 0 12px rgba(244,63,94,0.9))" }, // Red
};

interface FnfArrowProps {
  lane: LaneIndex;
  variant?: "note" | "receptor" | "pressed";
  size?: number;
  className?: string;
}

export function FnfArrow({
  lane,
  variant = "note",
  size = 56,
  className,
}: FnfArrowProps) {
  const palette = ARROW_FILL[lane];
  const isReceptor = variant === "receptor";
  const isPressed = variant === "pressed";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      style={{
        filter: isReceptor ? "none" : palette.glow,
      }}
      className={cn(
        "select-none transition-transform duration-75",
        ARROW_ROTATION[lane],
        isPressed && "scale-115",
        className
      )}
    >
      {/* Thick black cartoon FNF outline + arrow body */}
      <path
        d="M8 22 H30 V10 L58 32 L30 54 V42 H8 Z"
        fill={isReceptor ? "#27272a" : isPressed ? "#ffffff" : palette.main}
        stroke="#09090b"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      {/* Inner cartoon highlight */}
      <path
        d="M13 27 H34 V19 L49 32 L34 45 V37 H13 Z"
        fill={isReceptor ? "#3f3f46" : isPressed ? palette.main : palette.light}
        fillOpacity={isReceptor ? 0.65 : 0.45}
      />
    </svg>
  );
}
