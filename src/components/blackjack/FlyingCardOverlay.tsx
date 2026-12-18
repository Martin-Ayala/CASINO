"use client";

import type { CSSProperties } from "react";

export interface FlyingCardEvent {
  id: string;
  targetSeatIndex: number | "dealer";
}

// Approximate glide offsets from top-right shoe to each seat across the felt
const SEAT_OFFSETS: Record<string, { x: string; y: string }> = {
  dealer: { x: "-38vw", y: "36px" },
  "0": { x: "-64vw", y: "250px" },
  "1": { x: "-48vw", y: "260px" },
  "2": { x: "-34vw", y: "265px" },
  "3": { x: "-20vw", y: "260px" },
  "4": { x: "-6vw", y: "250px" },
};

export function FlyingCardOverlay({ cards }: { cards: FlyingCardEvent[] }) {
  if (cards.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {cards.map((fc) => {
        const offset =
          SEAT_OFFSETS[String(fc.targetSeatIndex)] || SEAT_OFFSETS["2"];
        const style = {
          "--fly-x": offset.x,
          "--fly-y": offset.y,
        } as CSSProperties;

        return (
          <div
            key={fc.id}
            style={style}
            className="animate-fly-card absolute right-10 top-8 h-[92px] w-[66px] overflow-hidden rounded-xl border-2 border-amber-200/90 bg-[#16263f] p-1 shadow-[0_14px_30px_rgba(0,0,0,0.65)]"
          >
            <div className="card-back-pattern flex h-full w-full items-center justify-center rounded-md border border-amber-400/50">
              <div className="flex h-6 w-6 items-center justify-center rounded-full border border-amber-300/70 bg-amber-500/20 text-[10px] font-black text-amber-300">
                21
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
