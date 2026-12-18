"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Bot,
  Crown,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { CASINO_GAMES } from "@/games/registry";
import { loadPlayerProfile, type LocalPlayerProfile } from "@/lib/storage";
import { cn, formatChips } from "@/lib/utils";

export default function CasinoHubPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<LocalPlayerProfile | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [creatingQuick, setCreatingQuick] = useState(false);

  const handleQuickPlay = async (
    withBots: number,
    gameMode: "dealer" | "pvp" = "dealer"
  ) => {
    const p = profile || loadPlayerProfile();
    setCreatingQuick(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomName:
            gameMode === "pvp"
              ? `Pozo 21 de ${p.name}`
              : withBots > 0
              ? `Práctica de ${p.name}`
              : `Mesa VIP de ${p.name}`,
          hostId: p.playerId,
          hostName: p.name,
          hostAvatar: p.avatar,
          autoSeatHost: true,
          withBots,
          settings: { gameMode },
        }),
      });
      const data = await res.json();
      if (res.ok && data.roomCode) {
        router.push(`/games/blackjack/${data.roomCode}`);
      }
    } finally {
      setCreatingQuick(false);
    }
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length >= 4) {
      router.push(`/games/blackjack/${cleaned}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b0a] text-zinc-100">
      <Navbar onProfileChange={setProfile} />

      {/* Ambient radial glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.16),transparent_65%)]" />

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-3xl border border-amber-500/20 bg-gradient-to-br from-[#0e261e] via-[#091512] to-[#070b0a] p-7 shadow-2xl sm:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl" />

          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                Casino Privado Multijugador
              </div>

              <h1 className="font-display text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-6xl">
                Blackjack 21 y{" "}
                <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent">
                  minijuegos
                </span>{" "}
                con tus amigos.
              </h1>

              <p className="mt-4 max-w-xl text-base text-zinc-300 sm:text-lg">
                Crea una mesa privada en un segundo, comparte el código y juega
                en tiempo real contra el crupier o en modo Pozo 21 entre amigos.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={creatingQuick}
                  onClick={() => handleQuickPlay(0, "dealer")}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 px-6 py-3.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:opacity-50"
                >
                  <Crown className="h-4 w-4" />
                  Mesa Vs. Crupier
                </button>

                <button
                  type="button"
                  disabled={creatingQuick}
                  onClick={() => handleQuickPlay(0, "pvp")}
                  className="inline-flex items-center gap-2 rounded-xl border border-purple-400/40 bg-purple-500/20 px-5 py-3.5 text-sm font-bold text-purple-100 transition hover:bg-purple-500/30 disabled:opacity-50"
                >
                  <Users className="h-4 w-4" />
                  Entre Amigos (Pozo 21)
                </button>

                <button
                  type="button"
                  disabled={creatingQuick}
                  onClick={() => handleQuickPlay(2, "dealer")}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-5 py-3.5 text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                >
                  <Bot className="h-4 w-4" />
                  Solo vs Bots
                </button>

                <Link
                  href="/games/blackjack"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-zinc-200 transition hover:border-amber-400/40 hover:text-white"
                >
                  Configurar
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Quick Join Box */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/10 bg-black/45 p-6 backdrop-blur-md">
                <h2 className="font-display text-xl font-bold text-amber-100">
                  ¿Tienes código de sala?
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Ingresa el código de 6 letras que compartió tu amigo para
                  sentarte en su mesa al instante.
                </p>

                <form onSubmit={handleJoinByCode} className="mt-4 flex gap-2">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Ej. K7Q2M9"
                    maxLength={8}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-3 font-mono text-sm font-bold uppercase tracking-widest text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-zinc-500 outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={joinCode.trim().length < 4}
                    className="shrink-0 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-zinc-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Entrar
                  </button>
                </form>

                <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
                  <div>
                    <p className="font-mono text-base font-bold text-amber-300">
                      3:2
                    </p>
                    <p className="text-[11px] text-zinc-400">Pago Blackjack</p>
                  </div>
                  <div>
                    <p className="font-mono text-base font-bold text-emerald-300">
                      5
                    </p>
                    <p className="text-[11px] text-zinc-400">Asientos / Mesa</p>
                  </div>
                  <div>
                    <p className="font-mono text-base font-bold text-purple-300">
                      PvP
                    </p>
                    <p className="text-[11px] text-zinc-400">Modo Pozo 21</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Minigames Hub Grid */}
        <section className="mt-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
                Catálogo Modular
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold text-white sm:text-3xl">
                Juegos del Club
              </h2>
            </div>
            <p className="text-xs text-zinc-400">
              Arquitectura extensible lista para añadir nuevos minijuegos sin
              reescribir salas ni perfiles.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {CASINO_GAMES.map((game) => {
              const isLive = game.status === "live";
              return (
                <div
                  key={game.id}
                  className={cn(
                    "group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-6 transition",
                    isLive
                      ? "border-emerald-500/35 bg-gradient-to-br from-[#0e261e]/90 to-[#0a1210] hover:border-amber-400/50"
                      : "border-white/10 bg-[#0c1110]/80 opacity-85"
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider",
                            isLive
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                              : "bg-white/10 text-zinc-400"
                          )}
                        >
                          {isLive ? (
                            <Zap className="h-3 w-3" />
                          ) : (
                            <Lock className="h-3 w-3" />
                          )}
                          {game.badge}
                        </span>
                        <h3 className="font-display mt-2 text-2xl font-bold text-white">
                          {game.name}
                        </h3>
                        <p className="text-xs font-medium text-amber-300/80">
                          {game.tagline}
                        </p>
                      </div>

                      <div className="text-right text-xs text-zinc-400">
                        <div className="flex items-center justify-end gap-1 font-semibold text-zinc-200">
                          <Users className="h-3.5 w-3.5 text-amber-400" />
                          {game.minPlayers}–{game.maxPlayers}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px]">
                          {formatChips(game.minBet)}–{formatChips(game.maxBet)}
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                      {game.description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {game.features.map((feat) => (
                        <span
                          key={feat}
                          className="rounded-lg border border-white/10 bg-black/30 px-2.5 py-1 text-[11px] text-zinc-300"
                        >
                          {feat}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6">
                    {isLive ? (
                      <Link
                        href={game.href}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-zinc-950 transition hover:bg-amber-300"
                      >
                        Entrar a {game.name}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    ) : (
                      <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-500">
                        En desarrollo para futuras versiones
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Architecture Highlights */}
        <section className="mt-12 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#0b1210] p-5">
            <ShieldCheck className="mb-3 h-6 w-6 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">
              Motor Autoritativo Anti-Trampa
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              El mazo de 6 barajas y la carta oculta del crupier viven en una
              tabla privada protegida con RLS. Ningún cliente puede espiar la
              siguiente carta.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0b1210] p-5">
            <Zap className="mb-3 h-6 w-6 text-amber-400" />
            <h3 className="text-sm font-bold text-white">
              Supabase Realtime + Vercel
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Sincronización instantánea de turnos, presencia en sala y
              reacciones en vivo, listo para desplegar en Vercel con cero
              servidores dedicados.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0b1210] p-5">
            <Users className="mb-3 h-6 w-6 text-purple-400" />
            <h3 className="text-sm font-bold text-white">
              Listo para Crecer
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Registro de minijuegos modular (`src/games/registry.ts`) y esquema
              de salas polimórfico preparado para Ruleta, Póker y Crash.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
