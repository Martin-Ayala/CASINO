"use client";

import { cn } from "@/lib/utils";

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function SingleDie({ value, rolling }: { value: number; rolling: boolean }) {
  const pips = PIP_LAYOUTS[value] || PIP_LAYOUTS[1];
  return (
    <div
      className={cn(
        "grid h-12 w-12 grid-cols-3 grid-rows-3 place-items-center rounded-xl border-2 border-amber-200/80 bg-gradient-to-br from-white via-zinc-50 to-zinc-200 p-2 shadow-[0_8px_20px_rgba(0,0,0,0.45)] transition-transform sm:h-14 sm:w-14",
        rolling && "animate-bounce rotate-12 scale-105"
      )}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={cn(
            "h-2 w-2 rounded-full transition-opacity",
            pips.includes(idx)
              ? value === 1
                ? "bg-rose-600 opacity-100"
                : "bg-zinc-900 opacity-100"
              : "opacity-0"
          )}
        />
      ))}
    </div>
  );
}

export function DicePair({
  dice,
  rolling,
}: {
  dice: [number, number] | null;
  rolling: boolean;
}) {
  const [d1, d2] = dice || [6, 5];
  const isDoubles = Boolean(dice && d1 === d2);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-3">
        <SingleDie value={d1} rolling={rolling} />
        <SingleDie value={d2} rolling={rolling} />
      </div>
      {dice && !rolling && (
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 font-mono text-[11px] font-extrabold",
            isDoubles
              ? "bg-amber-400 text-zinc-950 shadow-sm shadow-amber-400/40"
              : "bg-black/55 text-amber-200"
          )}
        >
          {isDoubles ? `¡DOBLES! (${d1 + d2})` : `Total: ${d1 + d2}`}
        </span>
      )}
    </div>
  );
}
