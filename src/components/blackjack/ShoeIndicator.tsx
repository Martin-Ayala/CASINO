"use client";

import { cn } from "@/lib/utils";

interface ShoeIndicatorProps {
  remaining: number;
  total: number;
  dealing?: boolean;
  canDraw?: boolean;
  onDrawCard?: () => void;
}

export function ShoeIndicator({
  remaining,
  total,
  dealing = false,
  canDraw = false,
  onDrawCard,
}: ShoeIndicatorProps) {
  const pct = Math.max(0, Math.min(100, Math.round((remaining / total) * 100)));

  return (
    <button
      type="button"
      disabled={!canDraw}
      onClick={() => canDraw && onDrawCard?.()}
      title={
        canDraw
          ? "¡Haz clic en el mazo para pedir una carta!"
          : `Zapato de 6 mazos: ${remaining} de ${total} cartas restantes`
      }
      className={cn(
        "group flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left backdrop-blur-sm transition-all",
        canDraw
          ? "animate-turn-glow cursor-pointer border-amber-400/80 bg-black/65 hover:-translate-y-0.5 hover:bg-black/80 active:scale-95"
          : "cursor-default border-amber-300/20 bg-black/45"
      )}
    >
      {/* Mini layered interactive card stack */}
      <div className="relative h-10 w-7">
        <div className="card-back-pattern absolute inset-0 translate-x-1 translate-y-1 rounded border border-amber-300/40 opacity-60" />
        <div className="card-back-pattern absolute inset-0 translate-x-0.5 translate-y-0.5 rounded border border-amber-300/60 opacity-85" />
        <div
          className={cn(
            "card-back-pattern absolute inset-0 flex items-center justify-center rounded border border-amber-200/80 text-[8px] font-bold text-amber-300 shadow-md transition-transform duration-200",
            dealing && "-translate-x-3 -translate-y-2 -rotate-12 scale-110",
            canDraw &&
              !dealing &&
              "group-hover:-translate-y-1.5 group-hover:-rotate-6"
          )}
        >
          21
        </div>
      </div>

      <div className="hidden w-24 sm:block">
        <div className="flex items-center justify-between text-[10px] font-semibold text-amber-200/90">
          <span>{canDraw ? "Toca: Pedir" : "Mazo"}</span>
          <span className="font-mono">{remaining}</span>
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            style={{ width: `${pct}%` }}
            className={cn(
              "h-full rounded-full transition-all duration-500",
              pct < 30
                ? "bg-rose-400"
                : "bg-gradient-to-r from-emerald-400 to-amber-300"
            )}
          />
        </div>
      </div>
    </button>
  );
}
