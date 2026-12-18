"use client";

import { cn } from "@/lib/utils";

interface ShoeIndicatorProps {
  remaining: number;
  total: number;
  dealing?: boolean;
}

export function ShoeIndicator({
  remaining,
  total,
  dealing = false,
}: ShoeIndicatorProps) {
  const pct = Math.max(0, Math.min(100, Math.round((remaining / total) * 100)));

  return (
    <div
      title={`Zapato de 6 mazos: ${remaining} de ${total} cartas restantes`}
      className="hidden items-center gap-2.5 rounded-xl border border-amber-300/20 bg-black/45 px-3 py-2 backdrop-blur-sm sm:flex"
    >
      {/* Mini layered card stack */}
      <div className="relative h-9 w-7">
        <div className="card-back-pattern absolute inset-0 translate-x-1 translate-y-1 rounded border border-amber-300/40 opacity-60" />
        <div className="card-back-pattern absolute inset-0 translate-x-0.5 translate-y-0.5 rounded border border-amber-300/60 opacity-85" />
        <div
          className={cn(
            "card-back-pattern absolute inset-0 flex items-center justify-center rounded border border-amber-200/80 text-[8px] font-bold text-amber-300 transition-transform duration-200",
            dealing && "-translate-x-2 translate-y-1 -rotate-12 scale-105"
          )}
        >
          21
        </div>
      </div>

      <div className="w-20">
        <div className="flex items-center justify-between text-[10px] font-semibold text-amber-200/85">
          <span>Zapato</span>
          <span className="font-mono">{remaining}</span>
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            style={{ width: `${pct}%` }}
            className={cn(
              "h-full rounded-full transition-all duration-500",
              pct < 30 ? "bg-rose-400" : "bg-gradient-to-r from-emerald-400 to-amber-300"
            )}
          />
        </div>
      </div>
    </div>
  );
}
