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
  highlight?: "blackjack" | "bust" | "win" | "none";
}

export function PlayingCard({
  card,
  index = 0,
  compact = false,
  highlight = "none",
}: PlayingCardProps) {
  const isRed = card.suit === "hearts" || card.suit === "diamonds";
  const symbol = SUIT_SYMBOL[card.suit];

  const sizeClass = compact
    ? "h-[74px] w-[52px] rounded-lg"
    : "h-[96px] w-[68px] sm:h-[108px] sm:w-[76px] rounded-xl";

  const overlapClass =
    index === 0 ? "" : compact ? "-ml-5" : "-ml-6 sm:-ml-7";

  const ringClass =
    highlight === "blackjack"
      ? "ring-2 ring-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.55)]"
      : highlight === "win"
      ? "ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.45)]"
      : highlight === "bust"
      ? "ring-2 ring-rose-500/80 opacity-85"
      : "ring-1 ring-black/25";

  if (!card.faceUp) {
    return (
      <div
        style={{ animationDelay: `${index * 60}ms` }}
        className={cn(
          "animate-card-deal relative select-none overflow-hidden border-2 border-amber-200/80 p-1 shadow-xl",
          sizeClass,
          overlapClass,
          ringClass
        )}
      >
        <div className="card-back-pattern flex h-full w-full items-center justify-center rounded-md border border-amber-400/40">
          <div className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-300/60 bg-amber-500/15 text-xs font-bold text-amber-300">
            21
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ animationDelay: `${index * 60}ms` }}
      className={cn(
        "animate-card-deal relative flex select-none flex-col justify-between bg-gradient-to-br from-white via-zinc-50 to-zinc-200 p-1.5 shadow-xl",
        sizeClass,
        overlapClass,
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

      {/* Center watermark */}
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
  );
}
