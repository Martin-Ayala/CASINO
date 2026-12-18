"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Crown,
  Dice5,
  RefreshCw,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { loadPlayerProfile, type LocalPlayerProfile } from "@/lib/storage";
import { formatChips } from "@/lib/utils";

interface OpenMonopolySummary {
  code: string;
  name: string;
  playersCount: number;
  maxPlayers: number;
  phase: string;
  startingCash: number;
  updatedAt: string;
}

export default function MonopolyLobbyPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<LocalPlayerProfile | null>(null);
  const [rooms, setRooms] = useState<OpenMonopolySummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);

  const [roomName, setRoomName] = useState("");
  const [startingCash, setStartingCash] = useState(1500);
  const [winTarget, setWinTarget] = useState(0); // 0 = last standing, 3500 = express
  const [withBots, setWithBots] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState("");

  const fetchRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch("/api/monopoly/rooms", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) setRooms(data.rooms || []);
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    const p = loadPlayerProfile();
    setProfile(p);
    setRoomName(`Monopoly de ${p.name}`);
    fetchRooms();
  }, [fetchRooms]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = profile || loadPlayerProfile();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/monopoly/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomName: roomName.trim() || `Monopoly de ${p.name}`,
          hostId: p.playerId,
          hostName: p.name,
          hostAvatar: p.avatar,
          withBots,
          settings: {
            startingCash,
            winTarget,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "No se pudo crear la sala.");
        return;
      }
      router.push(`/games/monopoly/${data.roomCode}`);
    } catch {
      setCreateError("Error de red al crear la sala.");
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length >= 4) {
      router.push(`/games/monopoly/${cleaned}`);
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
                Lobby · Monopoly Royale (México & VIP)
              </h1>
              <p className="text-xs text-zinc-400">
                Pochutla VIP, Mérida, Oaxaca, CDMX, Cancún, Las Vegas y
                Montecarlo en tablero rápido de 24 casillas.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Create Monopoly Room */}
          <div className="rounded-2xl border border-amber-500/20 bg-[#0c1412] p-6 lg:col-span-7">
            <div className="mb-5 flex items-center gap-2">
              <Dice5 className="h-5 w-5 text-amber-400" />
              <h2 className="font-display text-xl font-bold text-white">
                Crear Partida Privada
              </h2>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Nombre de la partida
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  maxLength={40}
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
                    Dinero Inicial
                  </label>
                  <select
                    value={startingCash}
                    onChange={(e) => setStartingCash(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                  >
                    <option value={1000}>$1,000 (Intenso)</option>
                    <option value={1500}>$1,500 (Recomendado)</option>
                    <option value={2500}>$2,500 (Millonario)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-400">
                    Condición de Victoria
                  </label>
                  <select
                    value={winTarget}
                    onChange={(e) => setWinTarget(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400"
                  >
                    <option value={0}>Clásico (Último sin quebrar)</option>
                    <option value={3500}>Express ($3,500 en patrimonio)</option>
                    <option value={5000}>Magnate ($5,000 en patrimonio)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                  <Bot className="h-3.5 w-3.5 text-emerald-400" />
                  Bots iniciales (opcional para practicar)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[0, 1, 2, 3].map((count) => (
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
                      {count === 0 ? "Solo amigos" : `${count} Bot${count > 1 ? "s" : ""}`}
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
                {creating ? "Creando tablero..." : "Crear Tablero de Monopoly"}
              </button>
            </form>
          </div>

          {/* Join + Active Rooms */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-white/10 bg-[#0c1412] p-6">
              <h2 className="font-display text-lg font-bold text-white">
                Unirse con Código
              </h2>
              <form onSubmit={handleJoin} className="mt-3 flex gap-2">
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
                  Entrar
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0c1412] p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-white">
                  Partidas Activas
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
                  Cargando partidas...
                </p>
              ) : rooms.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">
                  Aún no hay partidas activas. ¡Crea la primera!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {rooms.map((r) => (
                    <Link
                      key={r.code}
                      href={`/games/monopoly/${r.code}`}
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
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-400">
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {r.playersCount}/{r.maxPlayers}
                          </span>
                          <span>•</span>
                          <span>Inicio {formatChips(r.startingCash)}</span>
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
