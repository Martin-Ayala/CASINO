"use client";

import { useEffect, useRef, useState } from "react";

interface SansEventBoxProps {
  durationMs?: number;
  onHit: () => void;
  onComplete: (survivedClean: boolean) => void;
}

interface BoneHazard {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
}

interface BlasterBeam {
  id: number;
  y: number;
  state: "warn" | "fire";
  timer: number;
}

const BOX_W = 280;
const BOX_H = 220;
const SOUL_R = 10;

/**
 * Undertale-inspired Sans PvP Survival Minigame!
 * Move your ❤️ Soul with Arrow Keys / WASD or Mouse/Touch to dodge Sans's Bones & Gaster Blasters!
 */
export function SansEventBox({
  durationMs = 6500,
  onHit,
  onComplete,
}: SansEventBoxProps) {
  const [timeLeft, setTimeLeft] = useState(durationMs / 1000);
  const [soulPos, setSoulPos] = useState({ x: BOX_W / 2, y: BOX_H / 2 });
  const [bones, setBones] = useState<BoneHazard[]>([]);
  const [beams, setBeams] = useState<BlasterBeam[]>([]);
  const [hitFlash, setHitFlash] = useState(false);

  const soulRef = useRef({ x: BOX_W / 2, y: BOX_H / 2 });
  const keysRef = useRef<Set<string>>(new Set());
  const bonesRef = useRef<BoneHazard[]>([]);
  const beamsRef = useRef<BlasterBeam[]>([]);
  const invulnUntilRef = useRef(0);
  const gotHitRef = useRef(false);
  const hazardIdRef = useRef(1);
  const onHitRef = useRef(onHit);
  const onCompleteRef = useRef(onComplete);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onHitRef.current = onHit;
    onCompleteRef.current = onComplete;
  }, [onHit, onComplete]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    bonesRef.current = [];
    beamsRef.current = [];
    const startMs = performance.now();
    let lastMs = startMs;
    let nextBoneMs = startMs + 350;
    let nextBeamMs = startMs + 1500;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;
      const elapsed = now - startMs;
      const rem = Math.max(0, (durationMs - elapsed) / 1000);
      setTimeLeft(rem);

      if (elapsed >= durationMs) {
        onCompleteRef.current(!gotHitRef.current);
        return;
      }

      // Move soul with keyboard
      const speed = 230;
      let dx = 0;
      let dy = 0;
      const keys = keysRef.current;
      if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
      if (keys.has("arrowright") || keys.has("d")) dx += 1;
      if (keys.has("arrowup") || keys.has("w")) dy -= 1;
      if (keys.has("arrowdown") || keys.has("s")) dy += 1;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        soulRef.current.x = Math.max(
          SOUL_R + 4,
          Math.min(BOX_W - SOUL_R - 4, soulRef.current.x + (dx / len) * speed * dt)
        );
        soulRef.current.y = Math.max(
          SOUL_R + 4,
          Math.min(BOX_H - SOUL_R - 4, soulRef.current.y + (dy / len) * speed * dt)
        );
      }

      // Spawn sliding white Bones from left or right
      if (now >= nextBoneMs) {
        nextBoneMs = now + 540;
        const fromLeft = Math.random() > 0.5;
        const isTall = Math.random() > 0.5;
        const h = isTall ? 74 : 52;
        const y = isTall ? BOX_H - h : 10 + Math.random() * (BOX_H - h - 20);
        bonesRef.current.push({
          id: hazardIdRef.current++,
          x: fromLeft ? -16 : BOX_W + 16,
          y,
          vx: fromLeft ? 155 : -155,
          vy: 0,
          w: 14,
          h,
        });
      }

      // Spawn Gaster Blaster horizontal warning beam -> cyan blast!
      if (now >= nextBeamMs) {
        nextBeamMs = now + 2100;
        const targetY = Math.max(
          26,
          Math.min(BOX_H - 26, soulRef.current.y)
        );
        beamsRef.current.push({
          id: hazardIdRef.current++,
          y: targetY,
          state: "warn",
          timer: 0.72, // 0.72s warning before firing!
        });
      }

      // Update bones
      bonesRef.current = bonesRef.current
        .map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt }))
        .filter((b) => b.x > -40 && b.x < BOX_W + 40);

      // Update blaster beams
      const nextBeams: BlasterBeam[] = [];
      for (const bm of beamsRef.current) {
        const nextT = bm.timer - dt;
        if (bm.state === "warn" && nextT <= 0) {
          nextBeams.push({ ...bm, state: "fire", timer: 0.34 });
        } else if (nextT > 0) {
          nextBeams.push({ ...bm, timer: nextT });
        }
      }
      beamsRef.current = nextBeams;

      // Collision detection (with 1.1s invulnerability frames after a hit)
      if (now > invulnUntilRef.current) {
        const sx = soulRef.current.x;
        const sy = soulRef.current.y;
        let collided = false;

        for (const b of bonesRef.current) {
          if (
            sx + SOUL_R - 3 > b.x &&
            sx - SOUL_R + 3 < b.x + b.w &&
            sy + SOUL_R - 3 > b.y &&
            sy - SOUL_R + 3 < b.y + b.h
          ) {
            collided = true;
            break;
          }
        }

        if (!collided) {
          for (const bm of beamsRef.current) {
            if (bm.state === "fire" && Math.abs(sy - bm.y) < 15 + SOUL_R - 3) {
              collided = true;
              break;
            }
          }
        }

        if (collided) {
          invulnUntilRef.current = now + 1100;
          gotHitRef.current = true;
          setHitFlash(true);
          setTimeout(() => setHitFlash(false), 320);
          onHitRef.current();
        }
      }

      setSoulPos({ ...soulRef.current });
      setBones([...bonesRef.current]);
      setBeams([...beamsRef.current]);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(SOUL_R + 4, Math.min(BOX_W - SOUL_R - 4, e.clientX - rect.left));
    const y = Math.max(SOUL_R + 4, Math.min(BOX_H - SOUL_R - 4, e.clientY - rect.top));
    soulRef.current = { x, y };
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      {/* Sans Boss Sprite Header */}
      <div className="mb-3 flex flex-col items-center text-center">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-white bg-zinc-950 text-4xl shadow-[0_0_25px_rgba(34,211,238,0.65)]">
          💀
          <span className="absolute right-3 top-4 h-2.5 w-2.5 animate-ping rounded-full bg-cyan-400" />
        </div>
        <p className="fnf-comic-text-sm mt-1.5 font-mono text-sm font-black uppercase tracking-widest text-cyan-300">
          * ¡SANS INTERRUMPE! ESQUIVA LOS HUESOS ({timeLeft.toFixed(1)}s)
        </p>
        <p className="text-[11px] font-bold text-zinc-300">
          Mueve tu ❤️ con Flechas, WASD o deslizando el mouse/dedo dentro de la caja
        </p>
      </div>

      {/* Classic Undertale Black & White Battle Box */}
      <div
        ref={boxRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerMove}
        style={{ width: BOX_W, height: BOX_H }}
        className={`relative touch-none overflow-hidden border-[5px] bg-black shadow-[0_0_40px_rgba(34,211,238,0.35)] transition-colors ${
          hitFlash ? "border-rose-500 bg-rose-950/60" : "border-white"
        }`}
      >
        {/* Gaster Blaster Beams */}
        {beams.map((bm) => (
          <div
            key={`beam_${bm.id}`}
            style={{ top: bm.y - (bm.state === "fire" ? 15 : 2) }}
            className={
              bm.state === "fire"
                ? "pointer-events-none absolute inset-x-0 h-[30px] bg-gradient-to-b from-cyan-300 via-white to-cyan-300 shadow-[0_0_22px_#22d3ee]"
                : "pointer-events-none absolute inset-x-0 h-1 animate-pulse bg-rose-500/90"
            }
          />
        ))}

        {/* Sliding White Bones */}
        {bones.map((b) => (
          <div
            key={`bone_${b.id}`}
            style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
            className="pointer-events-none absolute rounded-full border-2 border-zinc-300 bg-white shadow-[0_0_10px_rgba(255,255,255,0.85)]"
          />
        ))}

        {/* Player Soul ❤️ */}
        <div
          style={{
            left: soulPos.x - SOUL_R,
            top: soulPos.y - SOUL_R,
            width: SOUL_R * 2,
            height: SOUL_R * 2,
          }}
          className="pointer-events-none absolute flex items-center justify-center text-lg leading-none drop-shadow-[0_0_10px_rgba(244,63,94,0.9)]"
        >
          ❤️
        </div>
      </div>
    </div>
  );
}
