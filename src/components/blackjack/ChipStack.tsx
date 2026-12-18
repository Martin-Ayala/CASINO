"use client";

import { cn, formatChips } from "@/lib/utils";

export const CHIP_VALUES = [10, 25, 50, 100, 500] as const;

const CHIP_STYLES: Record<
  number,
  { bg: string; ring: string; text: string; pill: string }
> = {
  10: {
    bg: "from-sky-500 to-blue-700",
    ring: "border-sky-200/80",
    text: "text-white",
    pill: "bg-sky-500 border-sky-200",
  },
  25: {
    bg: "from-emerald-500 to-emerald-700",
    ring: "border-emerald-200/80",
    text: "text-white",
    pill: "bg-emerald-500 border-emerald-200",
  },
  50: {
    bg: "from-rose-500 to-red-700",
    ring: "border-rose-200/80",
    text: "text-white",
    pill: "bg-rose-500 border-rose-200",
  },
  100: {
    bg: "from-zinc-700 to-zinc-950",
    ring: "border-amber-300/80",
    text: "text-amber-300",
    pill: "bg-zinc-800 border-amber-300",
  },
  500: {
    bg: "from-purple-500 to-indigo-800",
    ring: "border-amber-200/90",
    text: "text-amber-100",
    pill: "bg-purple-600 border-amber-200",
  },
};

function decomposeChips(amount: number): number[] {
  const result: number[] = [];
  let rem = Math.max(0, Math.floor(amount));
  const denoms = [500, 100, 50, 25, 10];
  for (const d of denoms) {
    while (rem >= d && result.length < 7) {
      result.push(d);
      rem -= d;
    }
  }
  if (rem > 0 && result.length < 7) {
    result.push(10);
  }
  return result;
}

export function BetChipPile({ amount }: { amount: number }) {
  if (amount <= 0) {
    return (
      <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-dashed border-white/20 bg-black/25 text-zinc-500 transition">
        <span className="text-[10px] font-semibold uppercase tracking-wider">
          Apuesta
        </span>
      </div>
    );
  }

  const stack = decomposeChips(amount);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-400/70 bg-amber-400/10 shadow-[0_0_20px_rgba(251,191,36,0.2)]">
        <div className="relative flex flex-col-reverse items-center">
          {stack.map((val, idx) => {
            const style = CHIP_STYLES[val] || CHIP_STYLES[10];
            return (
              <div
                key={`${val}_${idx}_${amount}`}
                style={{
                  marginTop: idx === 0 ? 0 : -18,
                  zIndex: idx + 1,
                }}
                className={cn(
                  "animate-chip-drop flex h-7 w-10 items-center justify-center rounded-full border-2 border-dashed shadow-md",
                  style.pill
                )}
              >
                <span className="text-[8px] font-black text-white/90">
                  {val}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <span className="rounded-full bg-black/65 px-2.5 py-0.5 font-mono text-xs font-extrabold text-amber-300 ring-1 ring-amber-400/35">
        {formatChips(amount)}
      </span>
    </div>
  );
}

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
    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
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
                : "cursor-pointer hover:-translate-y-1.5 hover:scale-110 hover:shadow-amber-400/30 active:translate-y-0 active:scale-95"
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
