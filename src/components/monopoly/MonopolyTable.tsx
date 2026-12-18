"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bot,
  Building2,
  Check,
  Copy,
  Crown,
  Dice5,
  LogOut,
  Music,
  Play,
  Power,
  Sparkles,
  Trophy,
  Unlock,
  Users,
  UserX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { AnimatedChips } from "@/components/blackjack/AnimatedChips";
import { ConfettiBurst } from "@/components/blackjack/ConfettiBurst";
import { Navbar } from "@/components/Navbar";
import { casinoMusic, type CasinoMusicMood } from "@/games/blackjack/music";
import { casinoSound } from "@/games/blackjack/sound";
import { GROUP_LABELS, MONOPOLY_BOARD } from "@/games/monopoly/board";
import {
  calculateRent,
  canBuildHouseOnTile,
  getPlayerNetWorth,
} from "@/games/monopoly/engine";
import type {
  BoardTile,
  MonopolyActionType,
  MonopolyPublicState,
} from "@/games/monopoly/types";
import { loadPlayerProfile, type LocalPlayerProfile } from "@/lib/storage";
import {
  getSupabaseBrowserClient,
  isSupabaseBrowserConfigured,
} from "@/lib/supabase/client";
import { cn, formatChips } from "@/lib/utils";
import { DicePair } from "./DicePair";

// Map 24 tiles clockwise around a 7x7 CSS Grid (1-indexed col, row)
function getTileGridPos(index: number): { col: number; row: number } {
  if (index <= 6) {
    // Bottom row: 0 (col 7, row 7) -> 6 (col 1, row 7)
    return { col: 7 - index, row: 7 };
  }
  if (index <= 12) {
    // Left column: 7 (col 1, row 6) -> 12 (col 1, row 1)
    return { col: 1, row: 7 - (index - 6) };
  }
  if (index <= 18) {
    // Top row: 13 (col 2, row 1) -> 18 (col 7, row 1)
    return { col: 1 + (index - 12), row: 1 };
  }
  // Right column: 19 (col 7, row 2) -> 23 (col 7, row 6)
  return { col: 7, row: 1 + (index - 18) };
}

interface MonopolyTableProps {
  roomCode: string;
}

export function MonopolyTable({ roomCode }: MonopolyTableProps) {
  const normalizedCode = roomCode.toUpperCase();
  const [profile, setProfile] = useState<LocalPlayerProfile | null>(null);
  const [state, setState] = useState<MonopolyPublicState | null>(null);
  const [storageMode, setStorageMode] = useState<"supabase" | "memory">(
    "memory"
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rollingAnim, setRollingAnim] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(() => new Set());
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [selectedTileIdx, setSelectedTileIdx] = useState<number | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [musicOn, setMusicOn] = useState(false);

  const hasLoadedRef = useRef(false);
  const busyRef = useRef(false);
  const prevPhaseRef = useRef<string | null>(null);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const fetchRoom = useCallback(
    async (isBackground = false) => {
      if (isBackground && busyRef.current) return;
      try {
        const res = await fetch(`/api/monopoly/rooms/${normalizedCode}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          if (!hasLoadedRef.current) {
            setError(data.error || "Sala de Monopoly no encontrada.");
          }
          setLoading(false);
          return;
        }
        hasLoadedRef.current = true;
        setState((prev) => {
          if (
            prev &&
            data.state?.updatedAt &&
            prev.updatedAt &&
            data.state.updatedAt < prev.updatedAt
          ) {
            return prev;
          }
          return data.state;
        });
        setStorageMode(data.storageMode || "memory");
        setError(null);
      } catch {
        if (!hasLoadedRef.current) {
          setError("Error de conexión al cargar la partida.");
        }
      } finally {
        setLoading(false);
      }
    },
    [normalizedCode]
  );

  useEffect(() => {
    setProfile(loadPlayerProfile());
    fetchRoom();
    return () => {
      casinoMusic.setEnabled(false);
    };
  }, [fetchRoom]);

  // Dynamic music mood & victory celebration
  useEffect(() => {
    if (!state) return;
    let mood: CasinoMusicMood = "lounge";
    if (state.phase === "lobby") mood = "lounge";
    else if (state.phase === "finished") mood = "victory";
    else mood = "groove";
    casinoMusic.setMood(mood);

    if (state.phase === "finished" && prevPhaseRef.current !== "finished") {
      casinoSound.playBlackjack();
      setConfettiKey((k) => k + 1);
      setTimeout(() => setConfettiKey((k) => k + 1), 550);
    }
    prevPhaseRef.current = state.phase;
  }, [state]);

  // Supabase Realtime + Presence
  useEffect(() => {
    if (!profile) return;

    if (isSupabaseBrowserConfigured() && storageMode === "supabase") {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      const channel = supabase
        .channel(`monopoly_room:${normalizedCode}`, {
          config: { presence: { key: profile.playerId } },
        })
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "casino_rooms",
            filter: `code=eq.${normalizedCode}`,
          },
          (payload) => {
            const nextState = (
              payload.new as { public_state?: MonopolyPublicState }
            )?.public_state;
            if (nextState) setState(nextState);
          }
        )
        .on("presence", { event: "sync" }, () => {
          const ids = Object.keys(channel.presenceState());
          setOnlineCount(Math.max(1, ids.length));
          setOnlineIds(new Set(ids));
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            setRealtimeConnected(true);
            await channel.track({
              playerId: profile.playerId,
              name: profile.name,
            });
          } else {
            setRealtimeConnected(false);
          }
        });

      return () => {
        supabase.removeChannel(channel);
        setRealtimeConnected(false);
      };
    }

    const timer = setInterval(() => fetchRoom(true), 1200);
    return () => clearInterval(timer);
  }, [normalizedCode, profile, storageMode, fetchRoom]);

  const sendRoomMeta = async (payload: Record<string, unknown>) => {
    if (!profile) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/monopoly/rooms/${normalizedCode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: profile.playerId,
          name: profile.name,
          avatar: profile.avatar,
          ...payload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Acción no permitida.");
        return;
      }
      setState(data.state);
      casinoSound.playChip();
    } finally {
      setBusy(false);
    }
  };

  const sendAction = async (
    action: MonopolyActionType,
    extra?: { tileIndex?: number }
  ) => {
    if (!profile) return;
    setBusy(true);
    if (action === "roll_dice") {
      setRollingAnim(true);
      casinoSound.playCardFlip();
    }
    try {
      const res = await fetch(`/api/monopoly/rooms/${normalizedCode}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          playerId: profile.playerId,
          ...extra,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Acción no permitida.");
        return;
      }
      if (action === "roll_dice") {
        await new Promise((r) => setTimeout(r, 420));
      }
      setState(data.state);
      if (action === "buy_property" || action === "build_house") {
        casinoSound.playWin();
      } else if (action === "pay_bail" || action === "end_turn") {
        casinoSound.playChip();
      }
    } finally {
      setRollingAnim(false);
      setBusy(false);
    }
  };

  const toggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    casinoMusic.setEnabled(next);
  };

  const copyCode = async () => {
    await navigator.clipboard.writeText(normalizedCode);
    setCopiedCode(true);
    showToast(`Código ${normalizedCode} copiado`);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/games/monopoly/${normalizedCode}`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    showToast("Enlace de Monopoly copiado");
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const me = useMemo(() => {
    if (!state || !profile) return null;
    return state.players.find((p) => p.playerId === profile.playerId) || null;
  }, [state, profile]);

  const activePlayer = useMemo(() => {
    if (!state || state.players.length === 0) return null;
    return state.players[state.activePlayerIndex] || null;
  }, [state]);

  const isMyTurn = Boolean(
    state &&
      me &&
      activePlayer &&
      me.playerId === activePlayer.playerId &&
      (state.phase === "rolling" || state.phase === "decision")
  );

  const isHost = Boolean(state && profile && state.hostId === profile.playerId);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070b0a]">
        <Navbar onProfileChange={setProfile} />
        <div className="flex h-[70vh] flex-col items-center justify-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
          <p className="text-sm text-zinc-400">
            Preparando tablero {normalizedCode}...
          </p>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-[#070b0a]">
        <Navbar onProfileChange={setProfile} />
        <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-6 py-24 text-center">
          <div className="mb-4 text-4xl">🎲</div>
          <h1 className="font-display mb-2 text-2xl font-bold text-white">
            Partida no encontrada
          </h1>
          <p className="mb-6 text-sm text-zinc-400">
            {error || "Verifica el código de la sala."}
          </p>
          <Link
            href="/games/monopoly"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-zinc-950"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al Lobby de Monopoly
          </Link>
        </div>
      </div>
    );
  }

  if (state.closed) {
    return (
      <div className="min-h-screen bg-[#070b0a]">
        <Navbar onProfileChange={setProfile} />
        <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-6 py-24 text-center">
          <div className="mb-4 text-4xl">🔒</div>
          <h1 className="font-display mb-2 text-2xl font-bold text-white">
            Partida cerrada
          </h1>
          <p className="mb-6 text-sm text-zinc-400">
            El anfitrión cerró <strong>{state.roomName}</strong>.
          </p>
          <Link
            href="/games/monopoly"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-zinc-950"
          >
            <ArrowLeft className="h-4 w-4" />
            Ir al Lobby de Monopoly
          </Link>
        </div>
      </div>
    );
  }

  const pendingTile: BoardTile | null =
    state.pendingPurchaseTile !== null
      ? MONOPOLY_BOARD[state.pendingPurchaseTile]
      : null;
  const inspectedTile: BoardTile | null =
    selectedTileIdx !== null ? MONOPOLY_BOARD[selectedTileIdx] : null;
  const winner = state.winnerId
    ? state.players.find((p) => p.playerId === state.winnerId)
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#070b0a] text-zinc-100">
      <Navbar onProfileChange={setProfile} />

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-amber-400/40 bg-zinc-950/95 px-4 py-2 text-xs font-semibold text-amber-200 shadow-2xl">
          {toast}
        </div>
      )}

      {/* Top Header Bar */}
      <div className="border-b border-white/10 bg-[#0b1210]/90 px-4 py-2.5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <Link
              href="/games/monopoly"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 transition hover:border-amber-400/40"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base font-bold text-amber-100 sm:text-lg">
                  {state.roomName}
                </h1>
                <span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                  {state.roomCode}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Turno #{state.turnNumber} · Monopoly Royale México & VIP
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleMusic}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition",
                musicOn
                  ? "border-purple-400/50 bg-purple-500/20 text-purple-200"
                  : "border-white/10 bg-white/5 text-zinc-300"
              )}
            >
              <Music className={cn("h-3.5 w-3.5", musicOn && "animate-pulse")} />
              <span className="hidden sm:inline">Música</span>
            </button>

            <div
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium",
                realtimeConnected
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              )}
            >
              {realtimeConnected ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              <span>{realtimeConnected ? "Realtime" : "Local"}</span>
              <span className="flex items-center gap-0.5 text-zinc-300">
                <Users className="h-3 w-3" />
                {onlineCount}
              </span>
            </div>

            <button
              type="button"
              onClick={copyCode}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-amber-400/40"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Código
            </button>

            <button
              type="button"
              onClick={copyLink}
              className="flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/20"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Invitar
            </button>

            {isHost && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("¿Cerrar esta partida de Monopoly para todos?")) {
                    sendRoomMeta({ type: "close_room" });
                  }
                }}
                className="flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
              >
                <Power className="h-3.5 w-3.5" />
                Cerrar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content: 7x7 Square Board + Right Players Panel */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-4 px-3 py-4 sm:px-6 lg:grid-cols-12">
        {/* 7x7 Square Monopoly Board */}
        <div className="relative lg:col-span-8">
          <div className="casino-felt relative overflow-hidden rounded-3xl border-4 border-[#3a2818] p-2 sm:p-3">
            <ConfettiBurst triggerKey={confettiKey} intensity="blackjack" />

            <div className="grid grid-cols-7 grid-rows-7 gap-1 sm:gap-1.5">
              {/* 24 Perimeter Tiles */}
              {MONOPOLY_BOARD.map((tile) => {
                const { col, row } = getTileGridPos(tile.index);
                const prop = state.properties[tile.index];
                const owner = prop?.ownerId
                  ? state.players.find((p) => p.playerId === prop.ownerId)
                  : null;
                const playersHere = state.players.filter(
                  (p) => !p.isBankrupt && p.position === tile.index
                );
                const isSelected = selectedTileIdx === tile.index;
                const canBuildHere = Boolean(
                  isMyTurn &&
                    me &&
                    tile.kind === "property" &&
                    canBuildHouseOnTile(state, me.playerId, tile.index)
                );

                return (
                  <button
                    key={tile.index}
                    type="button"
                    onClick={() =>
                      setSelectedTileIdx(isSelected ? null : tile.index)
                    }
                    style={{ gridColumn: col, gridRow: row }}
                    className={cn(
                      "relative flex min-h-[76px] flex-col justify-between overflow-hidden rounded-lg border bg-[#0b1814]/90 p-1 text-left transition sm:min-h-[96px] sm:rounded-xl sm:p-1.5",
                      isSelected
                        ? "z-20 border-amber-300 ring-2 ring-amber-400/70"
                        : canBuildHere
                        ? "border-emerald-400/70 hover:border-amber-300"
                        : "border-white/15 hover:border-amber-300/50"
                    )}
                  >
                    {/* Color Group Strip */}
                    {tile.colorClass && (
                      <div
                        className={cn(
                          "h-2 w-full rounded-sm sm:h-2.5",
                          tile.colorClass
                        )}
                      />
                    )}

                    {/* Tile Icon & Name */}
                    <div className="my-0.5 flex flex-col items-center text-center leading-tight">
                      <span className="text-sm sm:text-base">{tile.icon}</span>
                      <span className="line-clamp-2 text-[8px] font-bold text-zinc-100 sm:text-[10px]">
                        {tile.shortName}
                      </span>
                    </div>

                    {/* Price / Rent / Houses */}
                    <div className="flex items-center justify-between gap-0.5">
                      {tile.kind === "property" ? (
                        owner ? (
                          <span
                            style={{ borderColor: owner.color }}
                            className="flex items-center gap-0.5 rounded border bg-black/70 px-1 py-0.5 font-mono text-[8px] font-bold text-amber-200 sm:text-[9px]"
                          >
                            <span>{owner.avatar}</span>
                            <span>
                              ${calculateRent(state, tile.index)}
                            </span>
                          </span>
                        ) : (
                          <span className="font-mono text-[8px] font-bold text-emerald-300 sm:text-[9px]">
                            ${tile.price}
                          </span>
                        )
                      ) : tile.kind === "tax" ? (
                        <span className="font-mono text-[8px] font-bold text-rose-300 sm:text-[9px]">
                          -${tile.taxAmount}
                        </span>
                      ) : (
                        <span />
                      )}

                      {prop && prop.level > 0 && (
                        <span className="text-[9px] leading-none sm:text-[10px]">
                          {prop.level === 4 ? "🏨" : "🏠".repeat(prop.level)}
                        </span>
                      )}
                    </div>

                    {/* Player Tokens on this Tile */}
                    {playersHere.length > 0 && (
                      <div className="absolute inset-x-0.5 top-3 flex flex-wrap items-center justify-center gap-0.5 sm:top-4">
                        {playersHere.map((pl) => {
                          const isMeToken = pl.playerId === profile?.playerId;
                          return (
                            <span
                              key={pl.playerId}
                              title={pl.name}
                              style={{ backgroundColor: pl.color }}
                              className={cn(
                                "flex h-5 w-5 items-center justify-center rounded-full text-xs shadow-lg ring-2 transition-transform sm:h-6 sm:w-6 sm:text-sm",
                                isMeToken
                                  ? "scale-110 ring-emerald-300"
                                  : "ring-zinc-950"
                              )}
                            >
                              {pl.avatar}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </button>
                );
              })}

              {/* Center 5x5 Control Arena */}
              <div
                style={{ gridColumn: "2 / 7", gridRow: "2 / 7" }}
                className="flex flex-col justify-between gap-2 overflow-hidden rounded-2xl border border-amber-400/25 bg-black/45 p-3 backdrop-blur-sm sm:p-5"
              >
                {/* Top Center: Title + Free Parking Pot */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div>
                    <h2 className="font-display text-sm font-bold text-amber-200 sm:text-lg">
                      MONOPOLY ROYALE
                    </h2>
                    <p className="text-[10px] text-emerald-300/80 sm:text-xs">
                      México & Casino VIP
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-right">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-amber-200/80">
                      🅿️ Pozo Libre
                    </p>
                    <AnimatedChips
                      value={state.freeParkingPot}
                      className="text-sm sm:text-base"
                    />
                  </div>
                </div>

                {/* Middle Center: Lobby / Winner / Dice & Decisions */}
                <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                  {state.phase === "lobby" ? (
                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-amber-100">
                        {state.players.length}/5 jugadores listos en la sala
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {!me && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => sendRoomMeta({ type: "join" })}
                            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-zinc-950 hover:bg-emerald-400"
                          >
                            Unirme al Tablero
                          </button>
                        )}
                        {isHost && state.players.length < 5 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => sendRoomMeta({ type: "add_bot" })}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-zinc-200 hover:bg-white/10"
                          >
                            <Bot className="h-4 w-4 text-emerald-400" />
                            + Añadir Bot
                          </button>
                        )}
                        {isHost && (
                          <button
                            type="button"
                            disabled={busy || state.players.length < 2}
                            onClick={() => sendAction("start_game")}
                            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 px-6 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg disabled:opacity-40"
                          >
                            <Play className="h-4 w-4 fill-zinc-950" />
                            Iniciar Partida
                          </button>
                        )}
                      </div>
                    </div>
                  ) : state.phase === "finished" && winner ? (
                    <div className="animate-winner-pop space-y-2 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-6 py-4">
                      <Trophy className="mx-auto h-10 w-10 text-amber-300" />
                      <h3 className="font-display text-2xl font-extrabold text-amber-200">
                        ¡{winner.avatar} {winner.name} GANA!
                      </h3>
                      <p className="text-xs text-amber-100/80">
                        Patrimonio total:{" "}
                        <strong>
                          {formatChips(getPlayerNetWorth(state, winner))}
                        </strong>
                      </p>
                      <Link
                        href="/games/monopoly"
                        className="mt-2 inline-flex rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-zinc-950"
                      >
                        Jugar otra partida
                      </Link>
                    </div>
                  ) : (
                    <>
                      {/* Dice Display */}
                      <DicePair dice={state.lastDice} rolling={rollingAnim} />

                      {/* Chance Card Banner */}
                      {state.lastChanceCard && (
                        <div
                          className={cn(
                            "w-full max-w-xs rounded-xl border px-3 py-2 text-xs",
                            state.lastChanceCard.tone === "good"
                              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
                              : "border-rose-400/40 bg-rose-500/15 text-rose-100"
                          )}
                        >
                          <p className="font-bold">
                            {state.lastChanceCard.title}
                          </p>
                          <p className="opacity-90">
                            {state.lastChanceCard.description}
                          </p>
                        </div>
                      )}

                      {/* Inspected Tile Card (Build House / Details) */}
                      {inspectedTile && inspectedTile.kind === "property" && (
                        <div className="w-full max-w-xs rounded-xl border border-amber-400/35 bg-zinc-950/90 p-2.5 text-left text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-amber-200">
                              {inspectedTile.icon} {inspectedTile.name}
                            </span>
                            <span className="text-[10px] text-zinc-400">
                              {inspectedTile.group
                                ? GROUP_LABELS[inspectedTile.group]
                                : ""}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-300">
                            <span>Precio: ${inspectedTile.price}</span>
                            <span>
                              Renta actual: $
                              {calculateRent(state, inspectedTile.index) ||
                                inspectedTile.baseRent}
                            </span>
                          </div>
                          {isMyTurn &&
                            me &&
                            canBuildHouseOnTile(
                              state,
                              me.playerId,
                              inspectedTile.index
                            ) && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  sendAction("build_house", {
                                    tileIndex: inspectedTile.index,
                                  })
                                }
                                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 py-1.5 text-xs font-extrabold text-zinc-950 hover:bg-emerald-400"
                              >
                                <Building2 className="h-3.5 w-3.5" />
                                Construir Casa/Hotel (-$
                                {inspectedTile.houseCost})
                              </button>
                            )}
                        </div>
                      )}

                      {/* Turn Action Controls */}
                      {isMyTurn ? (
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          {state.phase === "rolling" && (
                            <>
                              {me?.inJail && me.cash >= 50 && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => sendAction("pay_bail")}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-400/25"
                                >
                                  <Unlock className="h-4 w-4" />
                                  Pagar Fianza ($50)
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => sendAction("roll_dice")}
                                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 px-6 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-amber-500/25 transition hover:scale-105 active:scale-95"
                              >
                                <Dice5 className="h-5 w-5" />
                                Lanzar Dados
                              </button>
                            </>
                          )}

                          {state.phase === "decision" && (
                            <>
                              {pendingTile && (
                                <>
                                  <button
                                    type="button"
                                    disabled={
                                      busy ||
                                      (me?.cash ?? 0) < (pendingTile.price || 0)
                                    }
                                    onClick={() => sendAction("buy_property")}
                                    className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-zinc-950 shadow-md hover:bg-emerald-400 disabled:opacity-35 sm:text-sm"
                                  >
                                    Comprar {pendingTile.shortName} ($
                                    {pendingTile.price})
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => sendAction("skip_purchase")}
                                    className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-zinc-200 hover:bg-white/15"
                                  >
                                    Pasar
                                  </button>
                                </>
                              )}

                              {!pendingTile && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => sendAction("end_turn")}
                                  className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg hover:bg-amber-300"
                                >
                                  {state.canRollAgain
                                    ? "🎲 Tirar de nuevo (Dobles)"
                                    : "Terminar Turno"}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      ) : (
                        <p className="rounded-full border border-white/10 bg-black/45 px-4 py-1.5 text-xs font-semibold text-zinc-300">
                          Turno de{" "}
                          <span className="text-amber-300">
                            {activePlayer?.avatar} {activePlayer?.name}
                          </span>
                          ...
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* Bottom Center: Compact Event Log */}
                <div className="max-h-20 overflow-y-auto rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-left text-[11px] text-zinc-300">
                  {state.logs.length === 0 ? (
                    <p className="text-zinc-500">{state.lastMessage}</p>
                  ) : (
                    state.logs.slice(0, 4).map((l) => (
                      <p
                        key={l.id}
                        className={cn(
                          "truncate py-0.5",
                          l.tone === "win" && "font-bold text-amber-300",
                          l.tone === "money" && "text-emerald-300",
                          l.tone === "chance" && "text-purple-300",
                          l.tone === "alert" && "text-rose-300"
                        )}
                      >
                        • {l.text}
                      </p>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Players & Owned Properties */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-amber-500/20 bg-[#0c1412] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-amber-100">
                Jugadores ({state.players.length}/5)
              </h2>
              {me && state.phase !== "finished" && (
                <button
                  type="button"
                  onClick={() => sendRoomMeta({ type: "leave" })}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-zinc-400 hover:text-rose-300"
                >
                  <LogOut className="h-3 w-3" />
                  Salir
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {state.players.map((p, idx) => {
                const isMe = p.playerId === profile?.playerId;
                const isTurn =
                  (state.phase === "rolling" || state.phase === "decision") &&
                  state.activePlayerIndex === idx;
                const ownedTiles = MONOPOLY_BOARD.filter(
                  (t) => state.properties[t.index]?.ownerId === p.playerId
                );

                return (
                  <div
                    key={p.playerId}
                    className={cn(
                      "relative rounded-xl border p-3 transition",
                      p.isBankrupt
                        ? "border-rose-500/20 bg-black/20 opacity-45"
                        : isTurn
                        ? "animate-turn-glow border-amber-400 bg-black/55"
                        : isMe
                        ? "border-emerald-400 bg-emerald-950/40 ring-1 ring-emerald-400/60"
                        : "border-white/10 bg-black/35"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          style={{ backgroundColor: p.color }}
                          className="relative flex h-9 w-9 items-center justify-center rounded-full text-lg shadow"
                        >
                          {p.avatar}
                          {!p.isBot && realtimeConnected && (
                            <span
                              className={cn(
                                "absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-zinc-950",
                                onlineIds.has(p.playerId)
                                  ? "bg-emerald-400"
                                  : "bg-zinc-500"
                              )}
                            />
                          )}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-white">
                              {p.name}
                            </span>
                            {isMe && (
                              <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[9px] font-black uppercase text-zinc-950">
                                TÚ
                              </span>
                            )}
                            {p.isHost && (
                              <Crown className="h-3.5 w-3.5 text-amber-400" />
                            )}
                            {p.inJail && (
                              <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[9px] font-bold text-rose-200">
                                🚔 Cárcel
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <AnimatedChips value={p.cash} />
                            <span className="text-[10px] text-zinc-400">
                              Patrimonio:{" "}
                              {formatChips(getPlayerNetWorth(state, p))}
                            </span>
                          </div>
                        </div>
                      </div>

                      {isHost && !isMe && (
                        <button
                          type="button"
                          onClick={() =>
                            sendRoomMeta({
                              type: "kick",
                              targetPlayerId: p.playerId,
                            })
                          }
                          title={`Retirar a ${p.name}`}
                          className="rounded-lg p-1 text-zinc-500 hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <UserX className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Owned property pills */}
                    {ownedTiles.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {ownedTiles.map((t) => {
                          const lvl = state.properties[t.index]?.level || 0;
                          return (
                            <button
                              key={t.index}
                              type="button"
                              onClick={() => setSelectedTileIdx(t.index)}
                              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/50 px-1.5 py-0.5 text-[10px] text-zinc-200 hover:border-amber-400/50"
                            >
                              <span
                                className={cn(
                                  "h-2 w-2 rounded-full",
                                  t.colorClass
                                )}
                              />
                              <span>{t.shortName}</span>
                              {lvl > 0 && (
                                <span>
                                  {lvl === 4 ? "🏨" : `🏠${lvl}`}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0c1412] p-4 text-xs text-zinc-400">
            <p className="mb-1.5 font-bold text-amber-200">
              💡 Tip rápido de Monopoly Royale
            </p>
            <ul className="space-y-1">
              <li>
                • Reúne las <strong>2 propiedades del mismo color</strong> para
                cobrar <strong>renta doble</strong> y poder construir{" "}
                <strong>Casas 🏠 y Hoteles 🏨</strong> (haz clic en la casilla
                en tu turno).
              </li>
              <li>
                • Los impuestos se acumulan en el{" "}
                <strong>🅿️ Pozo Libre</strong>: quien caiga ahí se lo lleva
                todo.
              </li>
              <li>• Sacar dobles te da un tiro extra (3 dobles = Cárcel).</li>
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}
