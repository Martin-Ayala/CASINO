"use client";

import { useEffect, useRef, useState } from "react";

interface MicClashEventProps {
  durationMs?: number;
  bossName: string;
  onComplete: (won: boolean) => void;
}

/**
 * Surprise Mid-Song Boss Event: Spam SPACE or tap to overpower the Boss's mic clash!
 */
export function MicClashEvent({
  durationMs = 4500,
  bossName,
  onComplete,
}: MicClashEventProps) {
  const [power, setPower] = useState(48); // 0..100 (>= 50 wins!)
  const [timeLeft, setTimeLeft] = useState(durationMs / 1000);
  const powerRef = useRef(48);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const pushPower = () => {
    powerRef.current = Math.min(100, powerRef.current + 7.5);
    setPower(powerRef.current);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        pushPower();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const startMs = performance.now();
    let lastMs = startMs;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;
      const elapsed = now - startMs;
      setTimeLeft(Math.max(0, (durationMs - elapsed) / 1000));

      if (elapsed >= durationMs) {
        onCompleteRef.current(powerRef.current >= 52);
        return;
      }

      // Boss pushes back steadily
      powerRef.current = Math.max(0, powerRef.current - 26 * dt);
      setPower(powerRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border-[4px] border-black bg-zinc-950 p-6 text-center shadow-[10px_10px_0_#000]">
        <p className="fnf-comic-text-sm text-2xl font-black uppercase italic text-yellow-300">
          ⚡ ¡CHOQUE DE MICRÓFONOS! ⚡
        </p>
        <p className="mt-1 text-xs font-bold text-zinc-300">
          ¡Presiona <strong className="text-cyan-300">ESPACIO</strong> o toca el
          botón rápido para vencer a {bossName}! ({timeLeft.toFixed(1)}s)
        </p>

        <div className="mt-5 h-7 w-full overflow-hidden rounded-full border-[4px] border-black bg-rose-600">
          <div
            style={{ width: `${power}%` }}
            className="h-full bg-gradient-to-r from-cyan-400 to-lime-400 transition-all duration-75"
          />
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            pushPower();
          }}
          className="mt-5 w-full rounded-2xl border-[4px] border-black bg-yellow-400 py-4 text-xl font-black uppercase text-black shadow-[6px_6px_0_#000] transition active:translate-y-1"
        >
          🎤 ¡PRESIONA RÁPIDO! [ESPACIO]
        </button>
      </div>
    </div>
  );
}
