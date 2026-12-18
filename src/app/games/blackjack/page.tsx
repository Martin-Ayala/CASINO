"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Crown,
  RefreshCw,
  Sliders,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { loadPlayerProfile, type LocalPlayerProfile } from "@/lib/storage";
import { formatChips } from "@/lib/utils";

interface OpenRoomSummary {
  code: string;
  name: string;
  gameMode: "dealer" | "pvp";
  playersCount: number;
  maxSeats: number;
  minBet: number;
  phase: string;
  updatedAt: string;
}

export default function BlackjackLobbyPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<LocalPlayerProfile | null>(null);
  const [rooms, setRooms] = useState<OpenRoomSummary[]>([]);
  const [storageMode, setStorageMode] = useState<"supabase" | "memory">(
    "memory"
  );
  const [loadingRooms, setLoadingRooms] = useState(true);

  // Create form state
  const [roomName, setRoomName] = useState("");
  const [gameMode, setGameMode] = useState<"dealer" | "pvp">("dealer");
  const [minBet, setMinBet] = useState(10);
  const [maxBet, setMaxBet] = useState(2000);
  const [startingChips, setStartingChips] = useState(1000);
  const [dealerHitsSoft17, setDealerHitsSoft17] = useState(false);
  const [withBots, setWithBots] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Join by code
  const [joinCode, setJoinCode] = useState("");

  const fetchRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch("/api/rooms", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setRooms(data.rooms || []);
        setStorageMode(data.storageMode || "memory");
      }
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    const p = loadPlayerProfile();
    setProfile(p);
    setRoomName(`Mesa de ${p.name}`);
    fetchRooms();
  }, [fetchRooms]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = profile || loadPlayerProfile();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomName: roomName.trim() || `Mesa de ${p.name}`,
          hostId: p.playerId,
          hostName: p.name,
          hostAvatar: p.avatar,
          autoSeatHost: true,
          withBots,
          settings: {
            gameMode,
            minBet,
            maxBet,
            startingChips,
            dealerHitsSoft17,
            allowSideBet: false,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "No se pudo crear la sala.");
        return;
      }
      router.push(`/games/blackjack/${data.roomCode}`);
    } catch {
      setCreateError("Error de red al crear la sala.");
    } finally {
      setCreating(false);
    }
  };

  const handleJoinCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length >= 4) {
      router.push(`/games/blackjack/${cleaned}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b0a] text-zinc-100">
      <Navbar onProfileChange={setProfile} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-300 transition hover:border-amber-400/40 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="font-display text-2xl font-bold text-amber-100 sm:text-3xl">
                Lobby · Blackjack 21
              </h1>
              <p className="text-xs text-zinc-400">
                Crea una sala privada con tus reglas o únete a una mesa activa.
              </p>
            </div>
          </div>

          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300">
            Almacenamiento:{" "}
            <strong
              className={
                storageMode === "supabase"
                  ? "text-emerald-400"
                  : "text-amber-300"
              }
            >
              {storageMode === "supabase"
                ? "Supabase Realtime"
                : "Local Dev (Memoria)"}
            </strong>
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Create Room Form */}
          <div className="rounded-2xl border border-amber-500/20 bg-[#0c1412] p-6 lg:col-span-7">
            <div className="mb-5 flex items-center gap-2">
              <Sliders className="h-5 w-5 text-amber-400" />
              <h2 className="font-display text-xl font-bold text-white">
                Crear Mesa Privada
              </h2>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Nombre de la mesa
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  maxLength={40}
                  placeholder="Noche de Blackjack VIP"
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
                    Apuesta Mínima ($)
                  </label>
                  <select
                    value={minBet}
                    onChange={(e) => setMinBet(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                  >
                    <option value={10}>$10</option>
                    <option value={25}>$25</option>
                    <option value={50}>$50</option>
                    <option value={100}>$100</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
                    Apuesta Máxima ($)
                  </label>
                  <select
                    value={maxBet}
                    onChange={(e) => setMaxBet(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                  >
                    <option value={500}>$500</option>
                    <option value={2000}>$2,000</option>
                    <option value={5000}>$5,000</option>
                    <option value={10000}>$10,000</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
                    Fichas Iniciales
                  </label>
                  <select
                    value={startingChips}
                    onChange={(e) => setStartingChips(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                  >
                    <option value={500}>$500</option>
                    <option value={1000}>$1,000</option>
                    <option value={2500}>$2,500</option>
                    <option value={5000}>$5,000</option>
                  </select>
                </div>
              </div>

              {/* Game Mode Selector */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Modo de juego
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setGameMode("dealer")}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      gameMode === "dealer"
                        ? "border-amber-400 bg-amber-400/15"
                        : "border-white/10 bg-black/30 hover:bg-white/5"
                    }`}
                  >
                    <p className="text-sm font-bold text-white">
                      🃏 Vs. Crupier (Clásico)
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Todos juegan contra la casa. Blackjack paga 3:2.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameMode("pvp")}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      gameMode === "pvp"
                        ? "border-purple-400 bg-purple-500/20"
                        : "border-white/10 bg-black/30 hover:bg-white/5"
                    }`}
                  >
                    <p className="text-sm font-bold text-white">
                      🏆 Entre Amigos (Pozo 21)
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Sin crupier: quien quede más cerca de 21 se lleva el pozo.
                    </p>
                  </button>
                </div>
              </div>

              {gameMode === "dealer" && (
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-white">
                      Crupier pide en 17 suave
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Regla H17 (más desafiante)
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={dealerHitsSoft17}
                    onChange={(e) => setDealerHitsSoft17(e.target.checked)}
                    className="h-4 w-4 accent-amber-400"
                  />
                </label>
              )}

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                  <Bot className="h-3.5 w-3.5 text-emerald-400" />
                  Acompañantes Bot iniciales (opcional)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setWithBots(count)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        withBots === count
                          ? "border-amber-400 bg-amber-400/15 text-amber-200"
                          : "border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5"
                      }`}
                    >
                      {count === 0
                        ? "Solo amigos"
                        : count === 1
                        ? "1 Bot"
                        : "2 Bots"}
                    </button>
                  ))}
                </div>
              </div>

              {createError && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {createError}
                </p>
              )}

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 px-5 py-3 text-sm font-extrabold text-zinc-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
              >
                <Crown className="h-4 w-4" />
                {creating ? "Creando mesa..." : "Abrir Mesa y Sentarse"}
              </button>
            </form>
          </div>

          {/* Right: Join Code + Active Tables */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-white/10 bg-[#0c1412] p-6">
              <h2 className="font-display text-lg font-bold text-white">
                Unirse con Código
              </h2>
              <form onSubmit={handleJoinCode} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Código de 6 letras"
                  maxLength={8}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 font-mono text-sm font-bold uppercase tracking-widest text-white outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={joinCode.trim().length < 4}
                  className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-extrabold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
                >
                  Unirse
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0c1412] p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-white">
                  Mesas Recientes
                </h2>
                <button
                  type="button"
                  onClick={fetchRooms}
                  className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-amber-400/40"
                >
                  <RefreshCw className="h-3 w-3" />
                  Actualizar
                </button>
              </div>

              {loadingRooms ? (
                <p className="py-6 text-center text-xs text-zinc-500">
                  Cargando mesas...
                </p>
              ) : rooms.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">
                  No hay mesas abiertas aún. ¡Crea la primera!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {rooms.map((r) => (
                    <Link
                      key={r.code}
                      href={`/games/blackjack/${r.code}`}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-black/35 px-4 py-3 transition hover:border-amber-400/40 hover:bg-black/55"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">
                            {r.name}
                          </span>
                          <span className="rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            {r.code}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              r.gameMode === "pvp"
                                ? "bg-purple-500/25 text-purple-200"
                                : "bg-emerald-500/20 text-emerald-300"
                            }`}
                          >
                            {r.gameMode === "pvp" ? "Pozo 21" : "Crupier"}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-400">
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {r.playersCount}/{r.maxSeats}
                          </span>
                          <span>•</span>
                          <span>Min {formatChips(r.minBet)}</span>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-amber-400" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
