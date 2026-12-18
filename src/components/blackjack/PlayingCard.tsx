"use client";

import type { Card, Suit } from "@/games/blackjack/types";
import { cn } from "@/lib/utils";

const SUIT_SYMBOL: Record<Suit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

interface PlayingCardProps {
  card: Card;
  index?: number;
  compact?: boolean;
  forceFaceDown?: boolean;
  highlight?: "blackjack" | "bust" | "win" | "none";
}

export function PlayingCard({
  card,
  index = 0,
  compact = false,
  forceFaceDown = false,
  highlight = "none",
}: PlayingCardProps) {
  const isRed = card.suit === "hearts" || card.suit === "diamonds";
  const symbol = SUIT_SYMBOL[card.suit];
  const isFaceDown = forceFaceDown || !card.faceUp;

  const sizeClass = compact
    ? "h-[76px] w-[54px]"
    : "h-[98px] w-[70px] sm:h-[112px] sm:w-[80px]";

  const overlapClass =
    index === 0 ? "" : compact ? "-ml-5" : "-ml-6 sm:-ml-7";

  const ringClass =
    highlight === "blackjack"
      ? "ring-2 ring-amber-400 shadow-[0_0_26px_rgba(251,191,36,0.65)]"
      : highlight === "win"
      ? "ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.48)]"
      : highlight === "bust"
      ? "ring-2 ring-rose-500/80 opacity-85"
      : "ring-1 ring-black/25";

  return (
    <div
      style={{ animationDelay: `${Math.min(index, 5) * 90}ms` }}
      className={cn(
        "card-perspective animate-card-deal relative select-none transition-transform duration-200 hover:-translate-y-1.5 hover:z-20",
        sizeClass,
        overlapClass
      )}
    >
      <div
        className={cn(
          "card-inner-3d relative h-full w-full",
          isFaceDown && "is-flipped"
        )}
      >
        {/* FRONT FACE */}
        <div
          className={cn(
            "card-face absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-white via-zinc-50 to-zinc-200 p-1.5 shadow-xl",
            compact ? "rounded-lg" : "rounded-xl",
            ringClass,
            isRed ? "text-rose-600" : "text-zinc-900"
          )}
        >
          {/* Top-left rank & suit */}
          <div className="flex flex-col items-center self-start leading-none">
            <span
              className={cn(
                "font-extrabold tracking-tighter",
                compact ? "text-xs" : "text-sm sm:text-base"
              )}
            >
              {card.rank}
            </span>
            <span className={compact ? "text-[11px]" : "text-xs sm:text-sm"}>
              {symbol}
            </span>
          </div>

          {/* Center suit watermark */}
          <div
            className={cn(
              "pointer-events-none absolute inset-0 flex items-center justify-center opacity-90",
              compact ? "text-2xl" : "text-3xl sm:text-4xl"
            )}
          >
            {symbol}
          </div>

          {/* Bottom-right mirrored rank & suit */}
          <div className="flex rotate-180 flex-col items-center self-end leading-none">
            <span
              className={cn(
                "font-extrabold tracking-tighter",
                compact ? "text-xs" : "text-sm sm:text-base"
              )}
            >
              {card.rank}
            </span>
            <span className={compact ? "text-[11px]" : "text-xs sm:text-sm"}>
              {symbol}
            </span>
          </div>
        </div>

        {/* BACK FACE */}
        <div
          className={cn(
            "card-face card-face-back absolute inset-0 overflow-hidden border-2 border-amber-200/80 bg-[#16263f] p-1 shadow-xl",
            compact ? "rounded-lg" : "rounded-xl"
          )}
        >
          <div className="card-back-pattern flex h-full w-full items-center justify-center rounded-md border border-amber-400/40">
            <div className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-300/60 bg-amber-500/20 text-xs font-extrabold text-amber-300 shadow-inner">
              21
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
