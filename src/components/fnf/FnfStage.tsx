"use client";

import type { LaneIndex } from "@/games/fnf/songs";
import { cn } from "@/lib/utils";

interface FnfStageProps {
  beatPulse: boolean;
  beatCount: number;
  bossPose: LaneIndex | null;
  playerPose: LaneIndex | null;
  playerMiss: boolean;
  bossColor?: string;
  bossName: string;
  playerName: string;
}

function poseClass(pose: LaneIndex | null, isLeft = false): string {
  if (pose === 0) return "-translate-x-4 -rotate-6 scale-105";
  if (pose === 1) return "translate-y-4 scale-x-105 scale-y-90";
  if (pose === 2) return "-translate-y-5 scale-x-95 scale-y-110";
  if (pose === 3) return "translate-x-4 rotate-6 scale-105";
  return isLeft ? "" : "";
}

export function FnfStage({
  beatPulse,
  beatCount,
  bossPose,
  playerPose,
  playerMiss,
  bossColor = "#9333ea",
  bossName,
  playerName,
}: FnfStageProps) {
  const gfHeadTilt = beatCount % 2 === 0 ? "-rotate-6" : "rotate-6";

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden transition-transform duration-100",
        beatPulse && "scale-[1.018]"
      )}
    >
      {/* Concert Hall Deep Purple Back Wall */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#1e1035] via-[#2b1449] to-[#12091f]" />

      {/* Sweeping Concert Spotlights */}
      <div
        className={cn(
          "absolute -top-10 left-[18%] h-[460px] w-48 -rotate-12 bg-gradient-to-b from-fuchsia-400/25 via-fuchsia-500/10 to-transparent blur-2xl transition-opacity duration-150",
          beatPulse ? "opacity-90" : "opacity-55"
        )}
      />
      <div
        className={cn(
          "absolute -top-10 right-[18%] h-[460px] w-48 rotate-12 bg-gradient-to-b from-cyan-400/25 via-cyan-500/10 to-transparent blur-2xl transition-opacity duration-150",
          beatPulse ? "opacity-90" : "opacity-55"
        )}
      />

      {/* Classic Week-1 Red Velvet Side Curtains */}
      <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#450a0a]/0 shadow-2xl sm:w-28" />
      <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#7f1d1d] via-[#991b1b] to-[#450a0a]/0 shadow-2xl sm:w-28" />
      {/* Top Curtain Valance */}
      <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#7f1d1d] to-transparent opacity-80" />

      {/* Wooden Concert Stage Floor */}
      <div className="absolute inset-x-0 bottom-0 h-[34%] border-t-4 border-[#09090b] bg-gradient-to-b from-[#4c2c1d] via-[#361e14] to-[#1f100a]">
        {/* Stage plank lines */}
        <div className="h-full w-full opacity-20 [background-image:repeating-linear-gradient(90deg,transparent,transparent_64px,#000_64px,#000_67px)]" />
      </div>

      {/* Center Stereo Speakers + Head-Bopping GF */}
      <div className="absolute bottom-[22%] left-1/2 flex -translate-x-1/2 flex-col items-center">
        {/* GF Cartoon Silhouette sitting on Speakers */}
        <svg
          width="96"
          height="92"
          viewBox="0 0 100 96"
          className={cn(
            "relative z-10 -mb-3 transition-transform duration-150",
            gfHeadTilt
          )}
        >
          {/* Long auburn hair */}
          <path
            d="M24 38 C16 62, 18 82, 30 88 H70 C82 82, 84 62, 76 38 Z"
            fill="#9a3412"
            stroke="#09090b"
            strokeWidth="4"
          />
          {/* Red dress */}
          <path
            d="M36 58 L30 88 H70 L64 58 Z"
            fill="#dc2626"
            stroke="#09090b"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          {/* Head */}
          <circle
            cx="50"
            cy="34"
            r="20"
            fill="#fed7aa"
            stroke="#09090b"
            strokeWidth="4"
          />
          {/* Hair bangs */}
          <path
            d="M30 30 C32 14, 68 14, 70 30 C62 24, 54 24, 50 30 C44 24, 36 24, 30 30 Z"
            fill="#c2410c"
            stroke="#09090b"
            strokeWidth="3.5"
          />
          {/* Cute eyes + smile */}
          <circle cx="43" cy="36" r="2.6" fill="#09090b" />
          <circle cx="57" cy="36" r="2.6" fill="#09090b" />
          <path
            d="M44 43 Q50 48 56 43"
            fill="none"
            stroke="#09090b"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>

        {/* Giant Stereo Boombox Speakers */}
        <div className="flex items-end gap-1.5">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className={cn(
                "flex items-center justify-center rounded-xl border-[3px] border-zinc-950 bg-zinc-800 shadow-2xl transition-transform duration-75",
                idx === 1 ? "h-24 w-28 sm:h-28 sm:w-36" : "h-20 w-16 sm:h-24 sm:w-20",
                beatPulse && "scale-105"
              )}
            >
              <div
                className={cn(
                  "flex items-center justify-center rounded-full border-[3px] border-zinc-950 bg-zinc-900 transition-transform duration-75",
                  idx === 1 ? "h-16 w-16 sm:h-20 sm:w-20" : "h-11 w-11 sm:h-14 sm:w-14",
                  beatPulse && "scale-110"
                )}
              >
                <div className="h-5 w-5 rounded-full border-2 border-zinc-950 bg-zinc-600 sm:h-7 sm:w-7" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* LEFT CHARACTER: OPPONENT / BOSS */}
      <div className="absolute bottom-[10%] left-[6%] flex flex-col items-center sm:left-[12%]">
        <div
          className={cn(
            "transition-transform duration-100",
            beatPulse && bossPose === null && "translate-y-1.5 scale-y-95",
            poseClass(bossPose, true)
          )}
        >
          <svg
            width="136"
            height="168"
            viewBox="0 0 140 170"
            className="h-32 w-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.75)] sm:h-44 sm:w-36"
          >
            {/* Boss Jacket Body */}
            <path
              d="M36 82 L26 146 H110 L100 82 Z"
              fill="#18181b"
              stroke="#09090b"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            {/* Glowing shirt accent */}
            <path d="M58 82 L68 130 L78 82 Z" fill={bossColor} />
            {/* Microphone arm */}
            <path
              d="M96 98 L124 84"
              stroke="#18181b"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <circle
              cx="128"
              cy="78"
              r="9"
              fill="#a1a1aa"
              stroke="#09090b"
              strokeWidth="3.5"
            />
            {/* Boss Head */}
            <rect
              x="36"
              y="22"
              width="66"
              height="62"
              rx="22"
              fill="#c4b5fd"
              stroke="#09090b"
              strokeWidth="5"
            />
            {/* Spiky Crown / Hair */}
            <path
              d="M32 34 L46 6 L66 24 L82 4 L98 24 L110 14 L104 38 Z"
              fill={bossColor}
              stroke="#09090b"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            {/* Glowing Boss Eyes */}
            <ellipse cx="56" cy="50" rx="6" ry="5" fill="#ef4444" stroke="#09090b" strokeWidth="2.5" />
            <ellipse cx="84" cy="50" rx="6" ry="5" fill="#ef4444" stroke="#09090b" strokeWidth="2.5" />
            {/* Mouth (opens wide when singing!) */}
            {bossPose !== null ? (
              <ellipse
                cx="70"
                cy="68"
                rx="13"
                ry="9"
                fill="#09090b"
                stroke="#f43f5e"
                strokeWidth="2.5"
              />
            ) : (
              <path
                d="M54 68 Q70 74 86 66"
                fill="none"
                stroke="#09090b"
                strokeWidth="4"
                strokeLinecap="round"
              />
            )}
            {/* Sneakers */}
            <rect x="34" y="144" width="28" height="16" rx="7" fill="#dc2626" stroke="#09090b" strokeWidth="4" />
            <rect x="76" y="144" width="28" height="16" rx="7" fill="#dc2626" stroke="#09090b" strokeWidth="4" />
          </svg>
        </div>
        <span className="fnf-comic-text-sm mt-1 rounded-full bg-black/55 px-3 py-0.5 text-xs font-black uppercase tracking-wider text-fuchsia-300">
          {bossName}
        </span>
      </div>

      {/* RIGHT CHARACTER: BOYFRIEND-STYLE PLAYER */}
      <div className="absolute bottom-[10%] right-[6%] flex flex-col items-center sm:right-[12%]">
        <div
          className={cn(
            "transition-transform duration-100",
            beatPulse && playerPose === null && "translate-y-1.5 scale-y-95",
            poseClass(playerPose, false),
            playerMiss && "animate-bust-shake"
          )}
        >
          <svg
            width="136"
            height="168"
            viewBox="0 0 140 170"
            className="h-32 w-28 drop-shadow-[0_12px_18px_rgba(0,0,0,0.75)] sm:h-44 sm:w-36"
          >
            {/* White FNF Tee + Red No-Sign */}
            <path
              d="M42 88 L34 138 H104 L96 88 Z"
              fill={playerMiss ? "#a78bfa" : "#ffffff"}
              stroke="#09090b"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <circle
              cx="69"
              cy="112"
              r="11"
              fill="none"
              stroke="#ef4444"
              strokeWidth="4"
            />
            <line x1="61" y1="104" x2="77" y2="120" stroke="#ef4444" strokeWidth="4" />

            {/* Mic Arm holding Microphone */}
            <path
              d="M44 100 L18 86"
              stroke={playerMiss ? "#a78bfa" : "#ffffff"}
              strokeWidth="13"
              strokeLinecap="round"
            />
            <circle
              cx="14"
              cy="80"
              r="9"
              fill="#e4e4e7"
              stroke="#09090b"
              strokeWidth="3.5"
            />

            {/* Cyan Spiky Hair */}
            <path
              d="M32 52 L20 30 L42 32 L46 12 L68 24 L88 10 L96 32 L118 28 L106 54 Z"
              fill="#06b6d4"
              stroke="#09090b"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            {/* Backwards Red Cap */}
            <path
              d="M42 36 C44 18, 94 18, 98 36 Z"
              fill="#ef4444"
              stroke="#09090b"
              strokeWidth="4.5"
            />
            <rect
              x="88"
              y="30"
              width="28"
              height="9"
              rx="4"
              fill="#2563eb"
              stroke="#09090b"
              strokeWidth="3.5"
            />

            {/* Face */}
            <rect
              x="38"
              y="34"
              width="62"
              height="54"
              rx="20"
              fill={playerMiss ? "#c4b5fd" : "#fed7aa"}
              stroke="#09090b"
              strokeWidth="5"
            />

            {/* Eyes */}
            {playerMiss ? (
              <>
                <path d="M50 54 L60 62 M60 54 L50 62" stroke="#09090b" strokeWidth="4" strokeLinecap="round" />
                <path d="M78 54 L88 62 M88 54 L78 62" stroke="#09090b" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="56" cy="58" rx="4.5" ry="6" fill="#09090b" />
                <ellipse cx="82" cy="58" rx="4.5" ry="6" fill="#09090b" />
              </>
            )}

            {/* Mouth (Singing vs Smirk vs Miss) */}
            {playerMiss ? (
              <path d="M58 76 Q69 68 80 76" fill="none" stroke="#09090b" strokeWidth="4" strokeLinecap="round" />
            ) : playerPose !== null ? (
              <ellipse cx="69" cy="74" rx="11" ry="8" fill="#09090b" stroke="#fb7185" strokeWidth="2.5" />
            ) : (
              <path d="M56 72 Q69 80 82 72" fill="none" stroke="#09090b" strokeWidth="4" strokeLinecap="round" />
            )}

            {/* Baggy Blue Jeans + Red Sneakers */}
            <rect x="40" y="136" width="24" height="14" fill="#2563eb" stroke="#09090b" strokeWidth="4" />
            <rect x="74" y="136" width="24" height="14" fill="#2563eb" stroke="#09090b" strokeWidth="4" />
            <rect x="34" y="148" width="30" height="14" rx="6" fill="#ef4444" stroke="#09090b" strokeWidth="4" />
            <rect x="74" y="148" width="30" height="14" rx="6" fill="#ef4444" stroke="#09090b" strokeWidth="4" />
          </svg>
        </div>
        <span className="fnf-comic-text-sm mt-1 rounded-full bg-black/55 px-3 py-0.5 text-xs font-black uppercase tracking-wider text-cyan-300">
          {playerName}
        </span>
      </div>
    </div>
  );
}
