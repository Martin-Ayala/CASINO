"use client";

import { cn } from "@/lib/utils";

export const CHIP_VALUES = [10, 25, 50, 100, 500] as const;

const CHIP_STYLES: Record<number, { bg: string; ring: string; text: string }> = {
  10: {
    bg: "from-sky-500 to-blue-700",
    ring: "border-sky-200/80",
    text: "text-white",
  },
  25: {
    bg: "from-emerald-500 to-emerald-700",
    ring: "border-emerald-200/80",
    text: "text-white",
  },
  50: {
    bg: "from-rose-500 to-red-700",
    ring: "border-rose-200/80",
    text: "text-white",
  },
  100: {
    bg: "from-zinc-700 to-zinc-950",
    ring: "border-amber-300/80",
    text: "text-amber-300",
  },
  500: {
    bg: "from-purple-500 to-indigo-800",
    ring: "border-amber-200/90",
    text: "text-amber-100",
  },
};

interface ChipSelectorProps {
  disabled?: boolean;
  maxAffordable: number;
  onSelectChip: (value: number) => void;
}

export function ChipSelector({
  disabled = false,
  maxAffordable,
  onSelectChip,
}: ChipSelectorProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
      {CHIP_VALUES.map((val) => {
        const style = CHIP_STYLES[val];
        const cantAfford = val > maxAffordable;
        return (
          <button
            key={val}
            type="button"
            disabled={disabled || cantAfford}
            onClick={() => onSelectChip(val)}
            className={cn(
              "group relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b shadow-lg transition-all duration-150 sm:h-14 sm:w-14",
              style.bg,
              "border-2 border-dashed",
              style.ring,
              disabled || cantAfford
                ? "cursor-not-allowed opacity-35 grayscale"
                : "cursor-pointer hover:-translate-y-1 hover:scale-105 hover:shadow-amber-400/25 active:translate-y-0 active:scale-95"
            )}
          >
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/25 text-xs font-extrabold tracking-tight sm:h-10 sm:w-10 sm:text-sm",
                style.text
              )}
            >
              ${val}
            </span>
          </button>
        );
      })}
    </div>
  );
}
