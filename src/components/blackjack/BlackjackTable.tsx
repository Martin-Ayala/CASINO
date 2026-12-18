"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bot,
  Check,
  Coins,
  Copy,
  Crown,
  Flame,
  Info,
  Lightbulb,
  Lock,
  LogOut,
  Music,
  Plus,
  Power,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
  Users,
  UserX,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { decideBotAction } from "@/games/blackjack/bot";
import {
  canDoubleHand,
  canSplitHand,
  evaluateCards,
} from "@/games/blackjack/engine";
import { casinoMusic, type CasinoMusicMood } from "@/games/blackjack/music";
import { casinoSound } from "@/games/blackjack/sound";
import type {
  BlackjackActionType,
  BlackjackHand,
  BlackjackPublicState,
  PlayerSeat,
  TableEmoteEvent,
} from "@/games/blackjack/types";
import { loadPlayerProfile, type LocalPlayerProfile } from "@/lib/storage";
import {
  getSupabaseBrowserClient,
  isSupabaseBrowserConfigured,
} from "@/lib/supabase/client";
import { cn, formatChips } from "@/lib/utils";
import { Navbar } from "../Navbar";
import { AnimatedChips } from "./AnimatedChips";
import { BetChipPile, ChipSelector } from "./ChipStack";
import { ConfettiBurst } from "./ConfettiBurst";
import {
  FlyingCardOverlay,
  type FlyingCardEvent,
} from "./FlyingCardOverlay";
import { PlayingCard } from "./PlayingCard";
import { ShoeIndicator } from "./ShoeIndicator";

const QUICK_TAUNTS: Array<{ emoji: string; text?: string; label: string }> = [
  { emoji: "🔥", text: "¡All in!", label: "🔥 All in" },
  { emoji: "🤑", text: "¡Dobla!", label: "🤑 Dobla" },
  { emoji: "🍀", text: "Suerte", label: "🍀 Suerte" },
  { emoji: "💀", text: "¡No te pases!", label: "💀 Cuidado" },
  { emoji: "👑", text: "¡21!", label: "👑 21" },
  { emoji: "👏", text: "¡Buena!", label: "👏 Buena" },
];

const STRATEGY_LABEL: Record<string, string> = {
  hit: "Pedir carta (H)",
  stand: "Plantarse (S)",
  double: "Doblar apuesta (D)",
  split: "Dividir par (P)",
};

interface BlackjackTableProps {
  roomCode: string;
}

function outcomeBadge(hand: BlackjackHand): {
  label: string;
  className: string;
} | null {
  switch (hand.outcome) {
    case "blackjack":
      return {
        label: `BLACKJACK +${formatChips(hand.payout - hand.bet)}`,
        className:
          "animate-gold-shimmer bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-zinc-950 shadow-lg shadow-amber-400/40",
      };
    case "win":
      return {
        label: `GANASTE +${formatChips(hand.payout - hand.bet)}`,
        className: "bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/30",
      };
    case "push":
      return {
        label: "EMPATE (PUSH)",
        className: "bg-zinc-600 text-white",
      };
    case "bust":
      return {
        label: "TE PASASTE",
        className: "bg-rose-600 text-white",
      };
    case "lose":
      return {
        label: "PERDISTE",
        className: "bg-rose-900/90 text-rose-100 border border-rose-500/40",
      };
    default:
      return null;
  }
}

export function BlackjackTable({ roomCode }: BlackjackTableProps) {
  const normalizedCode = roomCode.toUpperCase();
  const [profile, setProfile] = useState<LocalPlayerProfile | null>(null);
  const [state, setState] = useState<BlackjackPublicState | null>(null);
  const [storageMode, setStorageMode] = useState<"supabase" | "memory">(
    "memory"
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [onlinePlayerIds, setOnlinePlayerIds] = useState<Set<string>>(
    () => new Set()
  );
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showCoachHint, setShowCoachHint] = useState(false);
  const [emotes, setEmotes] = useState<TableEmoteEvent[]>([]);
  const [flyingCards, setFlyingCards] = useState<FlyingCardEvent[]>([]);

  // Animation & choreography state
  const [isShoePulsing, setIsShoePulsing] = useState(false);
  const [dealerHoleRevealed, setDealerHoleRevealed] = useState(true);
  const [visibleDealerCount, setVisibleDealerCount] = useState(2);
  const [settlementRevealed, setSettlementRevealed] = useState(true);
  const [pvpRevealedSeats, setPvpRevealedSeats] = useState<Set<number>>(
    () => new Set()
  );
  const [pvpSpotlightSeat, setPvpSpotlightSeat] = useState<number | null>(null);
  const [musicOn, setMusicOn] = useState(false);
  const [musicMood, setMusicMood] = useState<CasinoMusicMood>("lounge");
  const [confettiKey, setConfettiKey] = useState(0);
  const [confettiIntensity, setConfettiIntensity] = useState<
    "win" | "blackjack"
  >("win");
  const [winStreaks, setWinStreaks] = useState<Record<string, number>>({});
  const [splash, setSplash] = useState<{
    id: number;
    title: string;
    subtitle?: string;
    tone: "gold" | "emerald" | "rose" | "neutral";
  } | null>(null);
  const [turnProgress, setTurnProgress] = useState(100);

  const triggerSplash = useCallback(
    (
      title: string,
      subtitle: string | undefined,
      tone: "gold" | "emerald" | "rose" | "neutral"
    ) => {
      const id = Date.now();
      setSplash({ id, title, subtitle, tone });
      setTimeout(() => {
        setSplash((curr) => (curr && curr.id === id ? null : curr));
      }, 1900);
    },
    []
  );

  const channelRef = useRef<ReturnType<
    NonNullable<ReturnType<typeof getSupabaseBrowserClient>>["channel"]
  > | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const prevRoundRef = useRef<number>(0);
  const revealTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const hasLoadedStateRef = useRef(false);
  const busyRef = useRef(false);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  const clearRevealTimers = useCallback(() => {
    revealTimersRef.current.forEach((t) => clearTimeout(t));
    revealTimersRef.current = [];
  }, []);

  const pulseShoe = useCallback(() => {
    setIsShoePulsing(true);
    setTimeout(() => setIsShoePulsing(false), 260);
  }, []);

  const launchFlyingCard = useCallback(
    (targetSeatIndex: number | "dealer") => {
      pulseShoe();
      const id = `fc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setFlyingCards((prev) => [...prev.slice(-6), { id, targetSeatIndex }]);
      setTimeout(() => {
        setFlyingCards((prev) => prev.filter((c) => c.id !== id));
      }, 500);
    },
    [pulseShoe]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const fetchRoom = useCallback(
    async (isBackgroundPoll = false) => {
      if (isBackgroundPoll && busyRef.current) return;
      try {
        const res = await fetch(`/api/rooms/${normalizedCode}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          // Only show full-screen error if we haven't loaded the table yet.
          // During active play, keep the table visible and silently retry!
          if (!hasLoadedStateRef.current) {
            setError(data.error || "No se encontró la sala.");
          } else {
            setReconnecting(true);
          }
          setLoading(false);
          return;
        }
        hasLoadedStateRef.current = true;
        setReconnecting(false);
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
        if (!hasLoadedStateRef.current) {
          setError("Error de conexión al cargar la mesa.");
        } else {
          setReconnecting(true);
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
      clearRevealTimers();
      casinoMusic.setEnabled(false);
    };
  }, [fetchRoom, clearRevealTimers]);

  // Adaptive dynamic casino soundtrack synced to game moment
  useEffect(() => {
    if (!state) return;
    let nextMood: CasinoMusicMood = "lounge";
    if (state.phase === "betting") {
      nextMood = "lounge";
    } else if (state.phase === "playing" || state.phase === "insurance") {
      nextMood = "groove";
    } else if (state.phase === "settlement") {
      nextMood = settlementRevealed ? "victory" : "tension";
    }
    setMusicMood(nextMood);
    casinoMusic.setMood(nextMood);
  }, [state, settlementRevealed]);

  const toggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    casinoMusic.setEnabled(next);
    if (next) {
      casinoMusic.setMood(musicMood);
      showToast("🎵 Música dinámica del casino activada");
    }
  };

  // Dramatic staged choreography when rounds deal or settle!
  useEffect(() => {
    if (!state) return;
    const prevPhase = prevPhaseRef.current;
    const prevRound = prevRoundRef.current;
    prevPhaseRef.current = state.phase;
    prevRoundRef.current = state.roundNumber;

    // 1. Fresh round started -> staggered deal sounds & shoe pulse + splash
    if (
      state.roundNumber > prevRound &&
      (state.phase === "playing" || state.phase === "insurance")
    ) {
      clearRevealTimers();
      setDealerHoleRevealed(false);
      setVisibleDealerCount(2);
      setSettlementRevealed(false);
      setPvpRevealedSeats(new Set());
      setPvpSpotlightSeat(null);
      triggerSplash(
        "¡APUESTAS CERRADAS!",
        `Ronda #${state.roundNumber} · Repartiendo cartas`,
        "gold"
      );

      const activeSeats = state.seats
        .filter((s): s is PlayerSeat => s !== null && s.hands.length > 0)
        .map((s) => s.seatIndex);

      activeSeats.forEach((seatIdx, idx) => {
        const t = setTimeout(() => {
          launchFlyingCard(seatIdx);
          casinoSound.playCard();
        }, idx * 170);
        revealTimersRef.current.push(t);
      });
      if (state.settings.gameMode !== "pvp") {
        const tDealer = setTimeout(() => {
          launchFlyingCard("dealer");
          casinoSound.playCard();
        }, activeSeats.length * 170 + 120);
        revealTimersRef.current.push(tDealer);
      }
      return;
    }

    // 2. Entered settlement -> PvP 1-by-1 slow Showdown OR dramatic dealer reveal!
    if (state.phase === "settlement" && prevPhase !== "settlement") {
      clearRevealTimers();
      const isPvP = state.settings.gameMode === "pvp";
      const totalDealerCards = state.dealerCards.length;

      setDealerHoleRevealed(isPvP);
      setVisibleDealerCount(Math.min(2, totalDealerCards));
      setSettlementRevealed(false);
      setPvpRevealedSeats(new Set());
      setPvpSpotlightSeat(null);

      let currentDelay = 0;

      if (isPvP) {
        triggerSplash(
          "🎴 ¡SHOWDOWN!",
          "Revelando las cartas uno por uno...",
          "gold"
        );
        const seatsToReveal = state.seats
          .filter((s): s is PlayerSeat => s !== null && s.hands.length > 0)
          .map((s) => s.seatIndex);

        currentDelay = 700;
        seatsToReveal.forEach((seatIdx, idx) => {
          const revealAt = currentDelay + idx * 1350;
          const tReveal = setTimeout(() => {
            setPvpSpotlightSeat(seatIdx);
            setPvpRevealedSeats((prev) => {
              const next = new Set(prev);
              next.add(seatIdx);
              return next;
            });
            casinoSound.playCardFlip();
          }, revealAt);
          revealTimersRef.current.push(tReveal);
        });
        currentDelay =
          currentDelay + Math.max(0, seatsToReveal.length - 1) * 1350 + 500;
      } else {
        // Step A: Flip dealer hole card after 420ms suspense
        const tFlip = setTimeout(() => {
          setDealerHoleRevealed(true);
          casinoSound.playCardFlip();
        }, 420);
        revealTimersRef.current.push(tFlip);

        // Step B: Reveal each extra drawn dealer card one by one every 620ms
        currentDelay = 420;
        for (let idx = 2; idx < totalDealerCards; idx++) {
          currentDelay += 620;
          const nextCount = idx + 1;
          const tDraw = setTimeout(() => {
            setVisibleDealerCount(nextCount);
            launchFlyingCard("dealer");
            casinoSound.playCard();
          }, currentDelay);
          revealTimersRef.current.push(tDraw);
        }
      }

      // Step C: Reveal final win/lose/blackjack badges + confetti + sounds
      const tSettle = setTimeout(() => {
        setPvpSpotlightSeat(null);
        setSettlementRevealed(true);

        // Update session win streaks
        setWinStreaks((prev) => {
          const next = { ...prev };
          for (const s of state.seats) {
            if (!s || s.hands.length === 0) continue;
            const wonAny = s.hands.some(
              (h) => h.outcome === "win" || h.outcome === "blackjack"
            );
            const lostAll = s.hands.every(
              (h) => h.outcome === "lose" || h.outcome === "bust"
            );
            if (wonAny) {
              next[s.playerId] = (next[s.playerId] || 0) + 1;
            } else if (lostAll) {
              next[s.playerId] = 0;
            }
          }
          return next;
        });

        // Grand PvP Winner Celebration (visible to everyone!)
        if (isPvP) {
          const pvpWinners = state.seats.filter(
            (s): s is PlayerSeat =>
              s !== null &&
              s.hands.some((h) => h.outcome === "win" || h.outcome === "blackjack")
          );
          if (pvpWinners.length > 0) {
            casinoSound.playBlackjack();
            setConfettiIntensity("blackjack");
            setConfettiKey((k) => k + 1);
            // Second celebratory confetti cannon 550ms later!
            const tConfetti2 = setTimeout(() => {
              setConfettiKey((k) => k + 1);
            }, 550);
            revealTimersRef.current.push(tConfetti2);
            const winnerNames = pvpWinners.map((w) => w.name).join(" & ");
            triggerSplash(
              `👑 ¡${winnerNames.toUpperCase()} GANA!`,
              `Pozo de ${formatChips(state.pot)}`,
              "gold"
            );
          } else {
            casinoSound.playPush();
            triggerSplash("¡TODOS SE PASARON!", "Se devuelven las apuestas", "neutral");
          }
          return;
        }

        // Classic Dealer Mode Audio + confetti + Vegas splash for current player
        if (profile) {
          const mySeat = state.seats.find(
            (s) => s?.playerId === profile.playerId
          );
          if (mySeat && mySeat.hands.length > 0) {
            const netWin = mySeat.hands.reduce(
              (acc, h) =>
                acc +
                (h.outcome === "win" || h.outcome === "blackjack"
                  ? h.payout - h.bet
                  : 0),
              0
            );
            if (mySeat.hands.some((h) => h.outcome === "blackjack")) {
              casinoSound.playBlackjack();
              setConfettiIntensity("blackjack");
              setConfettiKey((k) => k + 1);
              triggerSplash(
                "¡BLACKJACK 21!",
                `Pago 3:2 · +${formatChips(netWin)}`,
                "gold"
              );
            } else if (mySeat.hands.some((h) => h.outcome === "win")) {
              casinoSound.playWin();
              setConfettiIntensity("win");
              setConfettiKey((k) => k + 1);
              triggerSplash(
                state.dealerBust ? "¡CRUPIER SE PASÓ!" : "¡GANASTE!",
                `+${formatChips(netWin)} en fichas`,
                "emerald"
              );
            } else if (mySeat.hands.some((h) => h.outcome === "push")) {
              casinoSound.playPush();
              triggerSplash("EMPATE (PUSH)", "Recuperas tu apuesta", "neutral");
            } else {
              casinoSound.playBust();
              triggerSplash(
                state.dealerBlackjack
                  ? "BLACKJACK DE LA CASA"
                  : "SUERTE EN LA PRÓXIMA",
                undefined,
                "rose"
              );
            }
          }
        }
      }, currentDelay + 480);
      revealTimersRef.current.push(tSettle);
      return;
    }

    // 3. Returned to betting -> reset reveal state cleanly
    if (state.phase === "betting" && prevPhase !== "betting") {
      clearRevealTimers();
      setDealerHoleRevealed(false);
      setVisibleDealerCount(2);
      setSettlementRevealed(false);
      setPvpRevealedSeats(new Set());
      setPvpSpotlightSeat(null);
    }
  }, [state, profile, clearRevealTimers, launchFlyingCard, triggerSplash]);

  // Live 25s visual turn countdown bar on active seat
  useEffect(() => {
    if (
      !state ||
      (state.phase !== "playing" && state.phase !== "insurance") ||
      !state.turnStartedAt
    ) {
      setTurnProgress(100);
      return;
    }
    const TURN_MS = 25000;
    const startMs = new Date(state.turnStartedAt).getTime();
    const tick = () => {
      const elapsed = Date.now() - startMs;
      const pct = Math.max(0, Math.min(100, 100 - (elapsed / TURN_MS) * 100));
      setTurnProgress(pct);
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [state]);

  // Supabase Realtime (postgres_changes + presence + emote broadcast) OR polling fallback
  useEffect(() => {
    if (!profile) return;

    if (isSupabaseBrowserConfigured() && storageMode === "supabase") {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      const channel = supabase
        .channel(`casino_room:${normalizedCode}`, {
          config: {
            presence: { key: profile.playerId },
            broadcast: { self: true },
          },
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
            const nextPublicState = (
              payload.new as { public_state?: BlackjackPublicState }
            )?.public_state;
            if (nextPublicState) {
              setState(nextPublicState);
            }
          }
        )
        .on("broadcast", { event: "emote" }, ({ payload }) => {
          const ev = payload as TableEmoteEvent;
          casinoSound.playEmote();
          setEmotes((prev) => [...prev.slice(-10), ev]);
          setTimeout(() => {
            setEmotes((prev) => prev.filter((e) => e.id !== ev.id));
          }, 2700);
        })
        .on("presence", { event: "sync" }, () => {
          const presenceState = channel.presenceState();
          const ids = Object.keys(presenceState);
          setOnlineCount(Math.max(1, ids.length));
          setOnlinePlayerIds(new Set(ids));
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            setRealtimeConnected(true);
            await channel.track({
              playerId: profile.playerId,
              name: profile.name,
              avatar: profile.avatar,
            });
          } else {
            setRealtimeConnected(false);
          }
        });

      channelRef.current = channel;
      return () => {
        supabase.removeChannel(channel);
        channelRef.current = null;
        setRealtimeConnected(false);
      };
    }

    // Local memory mode fallback: poll every 1.2s so multiple local tabs stay synced
    const timer = setInterval(() => {
      fetchRoom(true);
    }, 1200);
    return () => clearInterval(timer);
  }, [normalizedCode, profile, storageMode, fetchRoom]);

  const mySeat: PlayerSeat | null = useMemo(() => {
    if (!state || !profile) return null;
    return state.seats.find((s) => s && s.playerId === profile.playerId) || null;
  }, [state, profile]);

  const isMyTurn = useMemo(() => {
    if (!state || !mySeat) return false;
    return (
      (state.phase === "playing" || state.phase === "insurance") &&
      state.activeSeatIndex === mySeat.seatIndex
    );
  }, [state, mySeat]);

  const myActiveHand: BlackjackHand | null = useMemo(() => {
    if (!mySeat) return null;
    return mySeat.hands[mySeat.activeHandIndex] || null;
  }, [mySeat]);

  const coachSuggestion = useMemo(() => {
    if (
      !showCoachHint ||
      !isMyTurn ||
      !state ||
      state.phase !== "playing" ||
      !mySeat ||
      !myActiveHand
    ) {
      return null;
    }
    const move = decideBotAction(myActiveHand, mySeat, state.dealerCards[0]);
    return STRATEGY_LABEL[move] || null;
  }, [showCoachHint, isMyTurn, state, mySeat, myActiveHand]);

  const sendSeatRequest = async (payload: Record<string, unknown>) => {
    if (!profile) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${normalizedCode}`, {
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
        showToast(data.error || "No se pudo actualizar el asiento.");
        return;
      }
      setState(data.state);
      casinoSound.playChip();
    } finally {
      setBusy(false);
    }
  };

  const sendGameAction = useCallback(
    async (
      action: BlackjackActionType,
      extra?: { amount?: number; isSideBet?: boolean; force?: boolean }
    ) => {
      if (!profile) return;
      setBusy(true);
      try {
        const res = await fetch(`/api/rooms/${normalizedCode}/action`, {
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
        setState(data.state);
        if (action === "place_bet") casinoSound.playChip();
        if (action === "hit" || action === "double" || action === "split") {
          const seatIdx =
            (data.state as BlackjackPublicState).seats.find(
              (s) => s?.playerId === profile.playerId
            )?.seatIndex ?? 2;
          launchFlyingCard(seatIdx);
          casinoSound.playCard();
        }
      } finally {
        setBusy(false);
      }
    },
    [normalizedCode, profile, showToast, launchFlyingCard]
  );

  // Keyboard shortcuts during player's turn (H = Hit, S = Stand, D = Double, P = Split)
  useEffect(() => {
    if (!isMyTurn || !state || state.phase !== "playing" || busy) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "h") sendGameAction("hit");
      if (key === "s") sendGameAction("stand");
      if (
        key === "d" &&
        myActiveHand &&
        mySeat &&
        canDoubleHand(myActiveHand, mySeat)
      ) {
        sendGameAction("double");
      }
      if (
        key === "p" &&
        myActiveHand &&
        mySeat &&
        canSplitHand(myActiveHand, mySeat)
      ) {
        sendGameAction("split");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMyTurn, state, busy, myActiveHand, mySeat, sendGameAction]);

  const sendTaunt = (emoji: string, text?: string) => {
    if (!profile) return;
    const ev: TableEmoteEvent = {
      id: `em_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: profile.playerId,
      playerName: profile.name,
      seatIndex: mySeat ? mySeat.seatIndex : null,
      emoji,
      text,
      timestamp: Date.now(),
    };
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "emote",
        payload: ev,
      });
    } else {
      casinoSound.playEmote();
      setEmotes((prev) => [...prev.slice(-10), ev]);
      setTimeout(() => {
        setEmotes((prev) => prev.filter((e) => e.id !== ev.id));
      }, 2700);
    }
  };

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(normalizedCode);
      setCopiedCode(true);
      showToast(`Código ${normalizedCode} copiado`);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      showToast("No se pudo copiar el código.");
    }
  };

  const copyInviteLink = async () => {
    try {
      const url = `${window.location.origin}/games/blackjack/${normalizedCode}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      showToast("Enlace de invitación copiado para tus amigos");
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      showToast("No se pudo copiar el enlace.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070b0a]">
        <Navbar onProfileChange={setProfile} />
        <div className="flex h-[70vh] flex-col items-center justify-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
          <p className="text-sm text-zinc-400">
            Preparando mesa {normalizedCode}...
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
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-3xl">
            🃏
          </div>
          <h1 className="font-display mb-2 text-2xl font-bold text-white">
            Mesa no encontrada
          </h1>
          <p className="mb-6 text-sm text-zinc-400">
            {error || "Esta sala no existe o ya fue cerrada."}
          </p>
          <Link
            href="/games/blackjack"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-amber-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al Lobby de Blackjack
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
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-3xl">
            🔒
          </div>
          <h1 className="font-display mb-2 text-2xl font-bold text-white">
            Mesa cerrada
          </h1>
          <p className="mb-6 text-sm text-zinc-400">
            El anfitrión cerró <strong>{state.roomName}</strong>. ¡Puedes abrir
            una nueva mesa en cualquier momento!
          </p>
          <Link
            href="/games/blackjack"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-amber-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Ir al Lobby de Blackjack
          </Link>
        </div>
      </div>
    );
  }

  const isPvP = state.settings.gameMode === "pvp";

  const seatedPlayers = state.seats.filter((s): s is PlayerSeat => s !== null);
  const seatedHumans = seatedPlayers.filter((s) => !s.isBot);
  const isMultiplayerTable = seatedHumans.length > 1;
  const isHost = profile?.playerId === state.hostId;
  const waitingHumans = seatedHumans.filter(
    (s) => !s.betReady || s.pendingBet < state.settings.minBet
  );
  const canStartSolo =
    state.phase === "betting" &&
    !isMultiplayerTable &&
    seatedHumans.some((s) => s.pendingBet >= state.settings.minBet);
  const canForceStart =
    state.phase === "betting" &&
    isMultiplayerTable &&
    isHost &&
    seatedHumans.some((s) => s.pendingBet >= state.settings.minBet);

  const availableChipsForBet = mySeat
    ? mySeat.chips - mySeat.pendingBet - mySeat.pendingSideBet
    : 0;

  // Compute staged dealer display so dealer reveals cards dramatically!
  const displayedDealerCards =
    state.phase === "settlement"
      ? state.dealerCards.slice(0, visibleDealerCount)
      : state.dealerCards;

  const displayedDealerEval = evaluateCards(
    displayedDealerCards.map((c, idx) => ({
      ...c,
      faceUp:
        state.phase === "settlement"
          ? idx === 1
            ? dealerHoleRevealed
            : true
          : c.faceUp,
    })),
    { onlyFaceUp: true }
  );

  const isAnimatingDealer =
    state.phase === "settlement" && !settlementRevealed;

  const displayedStatusText = isAnimatingDealer
    ? isPvP
      ? pvpSpotlightSeat !== null && state.seats[pvpSpotlightSeat]
        ? `🎴 Revelando las cartas de ${state.seats[pvpSpotlightSeat]!.name}...`
        : "🎴 ¡Showdown! Preparando revelación..."
      : !dealerHoleRevealed
      ? "El crupier revela su carta oculta..."
      : "El crupier está pidiendo carta..."
    : state.lastMessage;

  const MUSIC_MOOD_LABEL: Record<CasinoMusicMood, string> = {
    lounge: "Lounge",
    groove: "Groove",
    tension: "Suspenso",
    victory: "Victoria",
  };

  // Balanced radial seat coordinates inside the Round Table on desktop (lg+)
  const ROUND_SEAT_POS: Record<number, string> = {
    0: "lg:absolute lg:left-[11%] lg:top-[8%] lg:w-[215px]",
    1: "lg:absolute lg:right-[11%] lg:top-[8%] lg:w-[215px]",
    2: "lg:absolute lg:bottom-[4%] lg:left-1/2 lg:-translate-x-1/2 lg:w-[235px]",
    3: "lg:absolute lg:bottom-[18%] lg:left-[5%] lg:w-[215px]",
    4: "lg:absolute lg:bottom-[18%] lg:right-[5%] lg:w-[215px]",
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#070b0a]">
      <Navbar onProfileChange={setProfile} />

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border border-amber-400/40 bg-zinc-950/95 px-4 py-2 text-xs font-semibold text-amber-200 shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}

      {/* Table Top Info Bar */}
      <div className="border-b border-white/10 bg-[#0b1210]/90 px-4 py-2.5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/games/blackjack"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 transition hover:border-amber-400/40 hover:text-white"
              title="Volver al Lobby"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base font-bold text-amber-100 sm:text-lg">
                  {state.roomName}
                </h1>
                <span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-amber-300">
                  {state.roomCode}
                </span>
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                    isPvP
                      ? "border border-purple-400/35 bg-purple-500/20 text-purple-200"
                      : "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                  )}
                >
                  {isPvP ? "Pozo 21" : "Vs. Crupier"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
                <span>Ronda #{state.roundNumber}</span>
                <span>•</span>
                <span>
                  Apuesta {formatChips(state.settings.minBet)} –{" "}
                  {formatChips(state.settings.maxBet)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Dynamic Casino Music Toggle */}
            <button
              type="button"
              onClick={toggleMusic}
              title="Activar o desactivar música dinámica del casino"
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition",
                musicOn
                  ? "border-purple-400/50 bg-purple-500/20 text-purple-200"
                  : "border-white/10 bg-white/5 text-zinc-300 hover:border-purple-400/35"
              )}
            >
              <Music className={cn("h-3.5 w-3.5", musicOn && "animate-pulse")} />
              <span className="hidden sm:inline">
                {musicOn ? MUSIC_MOOD_LABEL[musicMood] : "Música"}
              </span>
            </button>

            {/* Strategy Coach Toggle */}
            <button
              type="button"
              onClick={() => setShowCoachHint((v) => !v)}
              title="Activar sugerencias de estrategia básica en tu turno"
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition",
                showCoachHint
                  ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                  : "border-white/10 bg-white/5 text-zinc-300 hover:border-amber-400/30"
              )}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Guía</span>
            </button>

            {/* Sync Status Pill */}
            <div
              title={
                realtimeConnected
                  ? "Conectado en tiempo real con Supabase"
                  : storageMode === "memory"
                  ? "Modo local (añade tus llaves de Supabase en .env.local para multijugador global)"
                  : "Sincronizando..."
              }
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
              <span>
                {reconnecting
                  ? "Reconectando..."
                  : realtimeConnected
                  ? "Realtime"
                  : "Modo Local"}
              </span>
              <span className="ml-0.5 flex items-center gap-0.5 text-zinc-300">
                <Users className="h-3 w-3" />
                {onlineCount}
              </span>
            </div>

            <button
              type="button"
              onClick={copyRoomCode}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-amber-400/40 hover:bg-white/10"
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
              onClick={copyInviteLink}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Invitar
            </button>

            <button
              type="button"
              onClick={() => setShowLeaderboard(true)}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-amber-400/40"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              Ranking
            </button>

            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 transition hover:border-amber-400/40 hover:text-white"
              title="Reglas de Blackjack 21"
            >
              <Info className="h-4 w-4" />
            </button>

            {isHost && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "¿Cerrar esta mesa para todos y quitarla del lobby?"
                    )
                  ) {
                    sendSeatRequest({ type: "close_room" });
                  }
                }}
                title="Cerrar mesa definitivamente"
                className="flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30 disabled:opacity-40"
              >
                <Power className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Cerrar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Casino Felt Area */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between gap-4 px-3 py-4 sm:px-6">
        <div
          className={cn(
            "relative flex flex-1 flex-col justify-between overflow-hidden border-4 border-[#3a2818] px-4 py-6 sm:px-8 sm:py-8",
            isPvP
              ? "casino-round-felt rounded-[2.5rem] lg:min-h-[650px] lg:justify-center lg:rounded-[18rem]"
              : "casino-felt rounded-[2rem] sm:rounded-[3rem]"
          )}
        >
          {/* Dynamic Ambient Casino Spotlight */}
          <div
            className={cn(
              "pointer-events-none absolute inset-0 transition-opacity duration-700",
              isMyTurn
                ? "bg-[radial-gradient(ellipse_at_50%_65%,rgba(251,191,36,0.16),transparent_65%)] opacity-100"
                : splash?.tone === "gold"
                ? "bg-[radial-gradient(ellipse_at_50%_45%,rgba(251,191,36,0.26),transparent_65%)] opacity-100"
                : splash?.tone === "emerald"
                ? "bg-[radial-gradient(ellipse_at_50%_45%,rgba(16,185,129,0.22),transparent_65%)] opacity-100"
                : splash?.tone === "rose"
                ? "bg-[radial-gradient(ellipse_at_50%_45%,rgba(244,63,94,0.18),transparent_65%)] opacity-100"
                : "opacity-0"
            )}
          />

          {/* Confetti celebration overlay */}
          <ConfettiBurst
            triggerKey={confettiKey}
            intensity={confettiIntensity}
          />

          {/* Interactive Flying Cards from Deck to Seats */}
          <FlyingCardOverlay cards={flyingCards} />

          {/* Cinematic Vegas Center Splash Banner */}
          {splash && (
            <div
              key={splash.id}
              className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center px-4"
            >
              <div
                className={cn(
                  "animate-splash-sweep relative overflow-hidden rounded-2xl border px-7 py-4 text-center shadow-2xl backdrop-blur-md",
                  splash.tone === "gold" &&
                    "border-amber-300/70 bg-gradient-to-r from-amber-950/90 via-zinc-950/95 to-amber-950/90 text-amber-200 shadow-amber-500/30",
                  splash.tone === "emerald" &&
                    "border-emerald-400/70 bg-gradient-to-r from-emerald-950/90 via-zinc-950/95 to-emerald-950/90 text-emerald-200 shadow-emerald-500/30",
                  splash.tone === "rose" &&
                    "border-rose-400/60 bg-gradient-to-r from-rose-950/90 via-zinc-950/95 to-rose-950/90 text-rose-200 shadow-rose-500/25",
                  splash.tone === "neutral" &&
                    "border-white/25 bg-zinc-950/90 text-zinc-100"
                )}
              >
                <div className="animate-light-sweep pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                <p className="font-display text-2xl font-extrabold tracking-wider sm:text-3xl">
                  {splash.title}
                </p>
                {splash.subtitle && (
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] opacity-90">
                    {splash.subtitle}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Subtle Gold Rail Accent */}
          <div
            className={cn(
              "pointer-events-none absolute inset-2 border border-amber-300/20 sm:inset-3",
              isPvP
                ? "rounded-[2rem] lg:rounded-[17rem]"
                : "rounded-[1.6rem] sm:rounded-[2.4rem]"
            )}
          />

          {/* Visual Interactive 6-Deck Shoe (Centered top inside oval in PvP, top-right in Classic) */}
          <div
            className={cn(
              "z-20",
              isPvP
                ? "mb-3 flex justify-center lg:absolute lg:left-1/2 lg:top-6 lg:mb-0 lg:-translate-x-1/2"
                : "absolute right-4 top-4 sm:right-7 sm:top-6"
            )}
          >
            <ShoeIndicator
              remaining={state.shoeRemaining}
              total={state.shoeTotal}
              dealing={isShoePulsing}
              canDraw={isMyTurn && state.phase === "playing" && !busy}
              onDrawCard={() => sendGameAction("hit")}
            />
          </div>

          {/* Center Top Section: Dealer (Classic) OR Shared Pot (PvP 21) */}
          {isPvP ? (
            <div className="relative z-10 flex flex-col items-center py-2 lg:-mt-12">
              <div className="mb-2 flex items-center gap-2 rounded-full border border-purple-400/35 bg-purple-950/60 px-4 py-1 text-xs font-bold uppercase tracking-[0.2em] text-purple-200 backdrop-blur-sm">
                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                <span>Pozo en Juego</span>
              </div>

              <div className="flex min-h-[104px] flex-col items-center justify-center rounded-2xl border border-amber-400/35 bg-black/45 px-8 py-4 shadow-[0_0_35px_rgba(251,191,36,0.18)] backdrop-blur-sm">
                <span className="font-display text-4xl font-extrabold text-amber-300 sm:text-5xl">
                  <AnimatedChips
                    value={
                      state.phase === "betting"
                        ? seatedPlayers.reduce(
                            (sum, s) => sum + s.pendingBet,
                            0
                          )
                        : state.pot
                    }
                    className="text-4xl sm:text-5xl"
                  />
                </span>
                <span className="mt-1 text-[11px] font-medium uppercase tracking-widest text-amber-200/70">
                  El más cercano a 21 se lo lleva todo
                </span>
              </div>

              <div className="mt-3 text-center">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/55 px-4 py-1.5 text-xs font-medium text-amber-100 shadow-lg backdrop-blur-sm sm:text-sm">
                  <span className="h-2 w-2 rounded-full bg-purple-400" />
                  {state.lastMessage}
                </div>
              </div>
            </div>
          ) : (
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-2 flex items-center gap-2 rounded-full border border-amber-300/25 bg-black/50 px-4 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-amber-200/90 backdrop-blur-sm">
                <span>Crupier</span>
                {displayedDealerCards.length > 0 && (
                  <span
                    className={cn(
                      "ml-1 rounded-full px-2 py-0.5 font-mono text-xs font-extrabold transition-colors",
                      settlementRevealed && state.dealerBust
                        ? "bg-rose-500 text-white"
                        : settlementRevealed && state.dealerBlackjack
                        ? "bg-amber-400 text-zinc-950"
                        : "bg-emerald-500/25 text-emerald-200"
                    )}
                  >
                    {displayedDealerEval.total}
                    {displayedDealerEval.isSoft &&
                    displayedDealerEval.total < 21
                      ? " (S)"
                      : ""}
                  </span>
                )}
              </div>

              <div className="flex min-h-[116px] items-center justify-center">
                {displayedDealerCards.length === 0 ? (
                  <div className="flex h-[104px] w-[74px] items-center justify-center rounded-xl border border-dashed border-amber-300/25 bg-black/15 text-xs text-amber-200/40">
                    Mazo
                  </div>
                ) : (
                  <div className="flex items-center">
                    {displayedDealerCards.map((card, i) => {
                      const forceDown =
                        i === 1 &&
                        state.phase === "settlement" &&
                        !dealerHoleRevealed;
                      return (
                        <PlayingCard
                          key={i === 1 ? "dealer-hole-slot" : card.id}
                          card={card}
                          index={i}
                          forceFaceDown={forceDown}
                          highlight={
                            settlementRevealed && state.dealerBlackjack
                              ? "blackjack"
                              : settlementRevealed && state.dealerBust
                              ? "bust"
                              : "none"
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Felt Table Inscription + Status Banner */}
              <div className="mt-3 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-amber-200/35 sm:text-xs">
                  BLACKJACK PAGA 3 A 2 · CRUPIER SE PLANTA EN{" "}
                  {state.settings.dealerHitsSoft17 ? "17 DURO" : "TODO 17"} ·
                  SEGURO PAGA 2 A 1
                </p>
                <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/55 px-4 py-1.5 text-xs font-medium text-amber-100 shadow-lg backdrop-blur-sm sm:text-sm">
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      isAnimatingDealer
                        ? "animate-ping bg-amber-400"
                        : "bg-emerald-400"
                    )}
                  />
                  {displayedStatusText}
                </div>
              </div>
            </div>
          )}

          {/* 5 Player Seats (Circular around Round Table in PvP, 5-column arc in Classic) */}
          <div
            className={cn(
              "relative z-10 mt-6",
              isPvP
                ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:static lg:mt-0 lg:block"
                : "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
            )}
          >
            {state.seats.map((seat, seatIdx) => {
              const isActiveSeat =
                (state.phase === "playing" || state.phase === "insurance") &&
                state.activeSeatIndex === seatIdx;
              const isMine = seat?.playerId === profile?.playerId;
              const seatEmotes = emotes.filter((e) => e.seatIndex === seatIdx);
              const streak = seat ? winStreaks[seat.playerId] || 0 : 0;
              const isSpotlighted = isPvP && pvpSpotlightSeat === seatIdx;
              const isPvpSeatRevealed =
                !isPvP ||
                (state.phase === "settlement" &&
                  (pvpRevealedSeats.has(seatIdx) || settlementRevealed));
              const roundPosClass = isPvP ? ROUND_SEAT_POS[seatIdx] || "" : "";

              if (!seat) {
                return (
                  <div
                    key={seatIdx}
                    className={cn(
                      "flex min-h-[165px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-amber-200/20 bg-black/20 p-3.5 text-center backdrop-blur-sm transition hover:border-amber-300/40 hover:bg-black/30",
                      roundPosClass
                    )}
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-amber-200/40">
                      Asiento {seatIdx + 1}
                    </span>

                    {!mySeat && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          sendSeatRequest({ type: "sit", seatIndex: seatIdx })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/90 px-3.5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Sentarse aquí
                      </button>
                    )}

                    {state.phase === "betting" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          sendSeatRequest({
                            type: "add_bot",
                            seatIndex: seatIdx,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-300 transition hover:border-emerald-400/40 hover:text-emerald-200"
                      >
                        <Bot className="h-3 w-3" />
                        Añadir Bot
                      </button>
                    )}
                  </div>
                );
              }

              const seatTotalPayout =
                state.phase === "settlement" && settlementRevealed
                  ? seat.hands.reduce(
                      (acc, h) =>
                        acc +
                        (h.outcome === "win" || h.outcome === "blackjack"
                          ? h.payout - h.bet
                          : 0),
                      0
                    )
                  : 0;

              const seatAllBusted =
                state.phase === "settlement" &&
                settlementRevealed &&
                seat.hands.length > 0 &&
                seat.hands.every((h) => h.outcome === "bust");

              return (
                <div
                  key={seat.playerId}
                  className={cn(
                    "relative flex min-h-[185px] flex-col justify-between rounded-2xl border p-3 backdrop-blur-sm transition-all duration-300",
                    roundPosClass,
                    isSpotlighted
                      ? "animate-turn-glow z-30 scale-105 border-amber-300 bg-black/75 shadow-[0_0_45px_rgba(251,191,36,0.5)]"
                      : isActiveSeat
                      ? "animate-turn-glow z-20 border-amber-400 bg-black/65"
                      : isMine
                      ? "z-10 border-emerald-400 bg-emerald-950/60 ring-2 ring-emerald-400/75 shadow-[0_0_30px_rgba(52,211,153,0.32)]"
                      : "border-white/15 bg-black/35",
                    seatAllBusted && "animate-bust-shake"
                  )}
                >
                  {/* Unmistakable "TÚ" pill on your own seat */}
                  {isMine && (
                    <div className="pointer-events-none absolute -top-2.5 left-1/2 z-20 -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-300 to-emerald-400 px-3 py-0.5 text-[10px] font-black uppercase tracking-widest text-zinc-950 shadow-md shadow-emerald-400/40">
                      TÚ
                    </div>
                  )}
                  {/* Floating Speech-Bubble Emotes */}
                  {seatEmotes.map((ev) => (
                    <div
                      key={ev.id}
                      className="animate-float-emote pointer-events-none absolute -top-5 left-1/2 z-30 flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-400/45 bg-zinc-950/95 px-3 py-1 text-sm font-bold text-amber-100 shadow-2xl"
                    >
                      <span className="text-lg leading-none">{ev.emoji}</span>
                      {ev.text && <span className="text-xs">{ev.text}</span>}
                    </div>
                  ))}

                  {/* Floating Win Payout Delta */}
                  {seatTotalPayout > 0 && (
                    <div
                      key={`pay_${state.roundNumber}_${seat.playerId}`}
                      className="animate-payout-float pointer-events-none absolute -top-3 left-1/2 z-20 whitespace-nowrap rounded-full bg-emerald-400 px-3 py-0.5 font-mono text-xs font-black text-zinc-950 shadow-lg shadow-emerald-400/40"
                    >
                      +{formatChips(seatTotalPayout)}
                    </div>
                  )}

                  {/* Seat Header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-lg">
                        {seat.avatar}
                        {!seat.isBot && realtimeConnected && (
                          <span
                            title={
                              onlinePlayerIds.has(seat.playerId)
                                ? "Conectado"
                                : "Desconectado (cerró la pestaña)"
                            }
                            className={cn(
                              "absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-zinc-950",
                              onlinePlayerIds.has(seat.playerId)
                                ? "bg-emerald-400"
                                : "bg-zinc-500"
                            )}
                          />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-xs font-bold text-white">
                            {seat.name}
                          </span>
                          {seat.isHost && (
                            <Crown className="h-3 w-3 shrink-0 text-amber-400" />
                          )}
                          {streak >= 2 && (
                            <span
                              title={`Racha de ${streak} victorias`}
                              className="inline-flex items-center gap-0.5 rounded-full bg-orange-500/25 px-1.5 py-0.5 text-[9px] font-extrabold text-orange-300"
                            >
                              <Flame className="h-2.5 w-2.5" />x{streak}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <AnimatedChips value={seat.chips} />
                          {seat.sessionNet !== 0 && (
                            <span
                              className={cn(
                                "font-mono text-[10px]",
                                seat.sessionNet > 0
                                  ? "text-emerald-400"
                                  : "text-rose-400"
                              )}
                            >
                              ({seat.sessionNet > 0 ? "+" : ""}
                              {formatChips(seat.sessionNet)})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isMine &&
                      (state.phase === "betting" ||
                        (state.phase === "settlement" &&
                          settlementRevealed)) && (
                        <button
                          type="button"
                          onClick={() => sendSeatRequest({ type: "leave" })}
                          title="Levantarse de la mesa"
                          className="rounded-lg p-1 text-zinc-400 transition hover:bg-white/10 hover:text-rose-300"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                        </button>
                      )}

                    {seat.isBot && state.phase === "betting" && (
                      <button
                        type="button"
                        onClick={() =>
                          sendSeatRequest({
                            type: "remove_bot",
                            seatIndex: seatIdx,
                          })
                        }
                        title="Quitar bot"
                        className="rounded-lg p-1 text-zinc-400 transition hover:bg-white/10 hover:text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {isHost &&
                      !isMine &&
                      !seat.isBot &&
                      (state.phase === "betting" ||
                        (state.phase === "settlement" &&
                          settlementRevealed)) && (
                        <button
                          type="button"
                          onClick={() =>
                            sendSeatRequest({
                              type: "kick",
                              seatIndex: seatIdx,
                            })
                          }
                          title={`Liberar asiento de ${seat.name}`}
                          className="rounded-lg p-1 text-zinc-400 transition hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <UserX className="h-3.5 w-3.5" />
                        </button>
                      )}
                  </div>

                  {/* Cards / Visual Chip Pile */}
                  <div className="my-3 flex flex-1 flex-col items-center justify-center gap-2">
                    {seat.hands.length === 0 ? (
                      <div className="flex flex-col items-center gap-1.5">
                        <BetChipPile amount={seat.pendingBet} />
                        {state.phase === "betting" && !seat.isBot && (
                          <span
                            className={cn(
                              "mt-0.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide",
                              seat.betReady
                                ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
                                : "border border-amber-400/25 bg-amber-400/10 text-amber-200/80"
                            )}
                          >
                            {seat.betReady ? "✓ Listo" : "⏳ Apostando..."}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        {seat.hands.map((hand, handIdx) => {
                          const evalRes = evaluateCards(hand.cards, {
                            isSplitHand: hand.isSplit,
                          });
                          const isHandActive =
                            isActiveSeat && seat.activeHandIndex === handIdx;

                          // In PvP mode:
                          // - Opponents' cards stay hidden until their turn in the 1-by-1 Showdown!
                          // - When ANY player stands, their cards tuck face-down onto the felt until Showdown!
                          const isTuckedOnTable =
                            isPvP && hand.isStood && !isPvpSeatRevealed;
                          const hideCardsFaceDown =
                            isPvP &&
                            !isPvpSeatRevealed &&
                            (!isMine || hand.isStood);
                          const hideNumericTotal =
                            isPvP && !isPvpSeatRevealed && !isMine;

                          const showFinalBadge = isPvP
                            ? state.phase === "settlement" && settlementRevealed
                            : hand.outcome === "bust" ||
                              (state.phase === "settlement" &&
                                settlementRevealed);
                          const badge = showFinalBadge
                            ? outcomeBadge(hand)
                            : null;

                          return (
                            <div
                              key={hand.id}
                              className={cn(
                                "flex flex-col items-center rounded-xl p-1.5 transition",
                                isHandActive &&
                                  "bg-amber-400/10 ring-1 ring-amber-400/60",
                                isTuckedOnTable && "animate-cards-tuck"
                              )}
                            >
                              <div className="flex items-center">
                                {hand.cards.map((card, cIdx) => (
                                  <PlayingCard
                                    key={card.id}
                                    card={card}
                                    index={cIdx}
                                    compact={isPvP || seat.hands.length > 1}
                                    forceFaceDown={hideCardsFaceDown}
                                    highlight={
                                      showFinalBadge &&
                                      hand.outcome === "blackjack"
                                        ? "blackjack"
                                        : showFinalBadge &&
                                          hand.outcome === "win"
                                        ? "win"
                                        : showFinalBadge &&
                                          hand.outcome === "bust"
                                        ? "bust"
                                        : "none"
                                    }
                                  />
                                ))}
                              </div>

                              <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
                                {hideNumericTotal ? (
                                  <span className="rounded-full bg-black/70 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-200/80">
                                    ??
                                  </span>
                                ) : (
                                  <span
                                    className={cn(
                                      "rounded-full px-2 py-0.5 font-mono text-[11px] font-bold",
                                      evalRes.isBust
                                        ? "bg-rose-500/30 text-rose-200"
                                        : evalRes.isBlackjack
                                        ? "bg-amber-400 text-zinc-950"
                                        : "bg-black/60 text-zinc-100"
                                    )}
                                  >
                                    {evalRes.total}
                                    {evalRes.isSoft && evalRes.total < 21
                                      ? "S"
                                      : ""}
                                  </span>
                                )}
                                <span className="rounded-full bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                  {formatChips(hand.bet)}
                                  {hand.isDoubled ? " (2x)" : ""}
                                </span>
                              </div>

                              {isTuckedOnTable && (
                                <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-black/70 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                                  <Lock className="h-2.5 w-2.5" />
                                  Plantado en mesa
                                </span>
                              )}

                              {badge && (
                                <span
                                  className={cn(
                                    "mt-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide",
                                    badge.className
                                  )}
                                >
                                  {badge.label}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Turn indicator footer + live 25s countdown bar */}
                  {isActiveSeat && (
                    <div className="space-y-1">
                      <div className="rounded-lg bg-amber-400/20 py-1 text-center text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        {state.phase === "insurance"
                          ? "Decidiendo Seguro..."
                          : isMine
                          ? "¡Es tu turno!"
                          : "Jugando..."}
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          style={{ width: `${turnProgress}%` }}
                          className={cn(
                            "h-full rounded-full transition-all duration-200",
                            turnProgress < 25
                              ? "bg-rose-500"
                              : turnProgress < 50
                              ? "bg-amber-400"
                              : "bg-emerald-400"
                          )}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Controls & Interactive Taunt Dock */}
        <div className="rounded-2xl border border-amber-500/20 bg-[#0d1513]/95 p-4 shadow-2xl backdrop-blur-xl">
          {/* Strategy Coach Hint Banner (when enabled) */}
          {coachSuggestion && (
            <div className="mb-3 flex items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-200">
              <Lightbulb className="h-3.5 w-3.5 text-amber-300" />
              <span>
                Estrategia básica sugiere:{" "}
                <strong className="text-amber-100">{coachSuggestion}</strong>
              </span>
            </div>
          )}

          <div className="flex flex-col items-center justify-between gap-4 lg:flex-row">
            {/* Quick Taunts & Emotes */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/35 px-2.5 py-1.5">
              {QUICK_TAUNTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => sendTaunt(item.emoji, item.text)}
                  title={item.label}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-200 transition hover:scale-105 hover:bg-white/10 active:scale-95"
                >
                  <span className="text-base leading-none">{item.emoji}</span>
                  <span className="hidden xl:inline">{item.text}</span>
                </button>
              ))}
            </div>

            {/* Dynamic Action Area */}
            <div className="flex flex-1 flex-wrap items-center justify-center gap-3">
              {!mySeat && (
                <p className="text-sm text-zinc-400">
                  Elige cualquier asiento libre en la mesa para unirte a la
                  partida.
                </p>
              )}

              {/* BETTING PHASE */}
              {mySeat && state.phase === "betting" && (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {mySeat.chips < state.settings.minBet &&
                  mySeat.pendingBet === 0 ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendGameAction("rebuy", { amount: 1000 })}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-500 px-5 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg transition hover:brightness-110"
                    >
                      <Coins className="h-4 w-4" />
                      Recargar $1,000 gratis
                    </button>
                  ) : (
                    <>
                      <ChipSelector
                        disabled={busy}
                        maxAffordable={availableChipsForBet}
                        onSelectChip={(val) =>
                          sendGameAction("place_bet", {
                            amount: val,
                            isSideBet: false,
                          })
                        }
                      />

                      {/* Quick 2x & All-In buttons */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={
                            busy ||
                            mySeat.pendingBet <= 0 ||
                            availableChipsForBet < mySeat.pendingBet ||
                            mySeat.pendingBet * 2 > state.settings.maxBet
                          }
                          onClick={() =>
                            sendGameAction("place_bet", {
                              amount: mySeat.pendingBet,
                              isSideBet: false,
                            })
                          }
                          title="Duplicar apuesta actual"
                          className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-30"
                        >
                          2x
                        </button>

                        <button
                          type="button"
                          disabled={
                            busy ||
                            availableChipsForBet <= 0 ||
                            mySeat.pendingBet >= state.settings.maxBet
                          }
                          onClick={() => {
                            const maxAdd = Math.min(
                              availableChipsForBet,
                              state.settings.maxBet - mySeat.pendingBet
                            );
                            if (maxAdd > 0) {
                              sendGameAction("place_bet", {
                                amount: maxAdd,
                                isSideBet: false,
                              });
                            }
                          }}
                          title="Apostar todo hasta el límite de la mesa"
                          className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2.5 text-xs font-extrabold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-30"
                        >
                          All-In
                        </button>

                        <button
                          type="button"
                          disabled={busy || mySeat.pendingBet === 0}
                          onClick={() => sendGameAction("clear_bet")}
                          className="rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold text-zinc-300 transition hover:bg-white/10 disabled:opacity-35"
                        >
                          Limpiar
                        </button>
                      </div>

                      {/* Fair multiplayer ready-check vs solo instant deal */}
                      {isMultiplayerTable ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={
                              busy ||
                              (!mySeat.betReady &&
                                mySeat.pendingBet < state.settings.minBet)
                            }
                            onClick={() => sendGameAction("toggle_ready")}
                            className={cn(
                              "inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold shadow-lg transition hover:scale-[1.02] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40",
                              mySeat.betReady
                                ? "border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                                : "bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 text-zinc-950 shadow-amber-500/25 hover:brightness-110"
                            )}
                          >
                            <Check className="h-4 w-4" />
                            {mySeat.betReady
                              ? "Listo (Editar apuesta)"
                              : "Confirmar Apuesta"}
                          </button>

                          {canForceStart && waitingHumans.length > 0 && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                sendGameAction("start_round", { force: true })
                              }
                              title={`Esperando a: ${waitingHumans
                                .map((w) => w.name)
                                .join(", ")}`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-40"
                            >
                              <Crown className="h-3.5 w-3.5 text-amber-400" />
                              Iniciar sin {waitingHumans.length}
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !canStartSolo}
                          onClick={() => sendGameAction("start_round")}
                          className="relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 px-6 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-amber-500/25 transition hover:scale-[1.02] hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <span className="animate-light-sweep pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
                          Repartir Ronda
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* INSURANCE PHASE */}
              {mySeat &&
                state.phase === "insurance" &&
                isMyTurn &&
                myActiveHand && (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                      <Shield className="h-4 w-4 text-amber-400" />
                      ¿Seguro por{" "}
                      {formatChips(Math.floor(myActiveHand.bet / 2))}? (Paga
                      2:1)
                    </div>
                    <button
                      type="button"
                      disabled={
                        busy ||
                        mySeat.chips < Math.floor(myActiveHand.bet / 2)
                      }
                      onClick={() => sendGameAction("insurance_accept")}
                      className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-40"
                    >
                      Tomar Seguro
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => sendGameAction("insurance_decline")}
                      className="rounded-xl border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/15"
                    >
                      No, gracias
                    </button>
                  </div>
                )}

              {/* PLAYING PHASE */}
              {mySeat && state.phase === "playing" && (
                <>
                  {isMyTurn && myActiveHand ? (
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => sendGameAction("hit")}
                        className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-emerald-500/25 transition hover:scale-[1.03] hover:bg-emerald-400 active:scale-95 disabled:opacity-40"
                      >
                        Pedir{" "}
                        <span className="ml-1 text-[10px] opacity-70">[H]</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => sendGameAction("stand")}
                        className="rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-rose-500/25 transition hover:scale-[1.03] hover:bg-rose-400 active:scale-95 disabled:opacity-40"
                      >
                        Plantarse{" "}
                        <span className="ml-1 text-[10px] opacity-80">[S]</span>
                      </button>
                      <button
                        type="button"
                        disabled={
                          busy || !canDoubleHand(myActiveHand, mySeat)
                        }
                        onClick={() => sendGameAction("double")}
                        className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-amber-400/20 transition hover:scale-[1.03] hover:bg-amber-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        Doblar{" "}
                        <span className="ml-1 text-[10px] opacity-70">[D]</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy || !canSplitHand(myActiveHand, mySeat)}
                        onClick={() => sendGameAction("split")}
                        className="rounded-xl border border-purple-400/50 bg-purple-500/25 px-5 py-2.5 text-sm font-extrabold text-purple-100 transition hover:scale-[1.03] hover:bg-purple-500/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        Dividir{" "}
                        <span className="ml-1 text-[10px] opacity-80">[P]</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-sm font-medium text-zinc-400">
                      Esperando el turno de{" "}
                      <span className="font-bold text-amber-300">
                        {state.activeSeatIndex !== null
                          ? state.seats[state.activeSeatIndex]?.name
                          : "la mesa"}
                      </span>
                      ...
                    </div>
                  )}
                </>
              )}

              {/* SETTLEMENT PHASE */}
              {state.phase === "settlement" && (
                <button
                  type="button"
                  disabled={busy || isAnimatingDealer}
                  onClick={() => sendGameAction("next_round")}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500 px-6 py-2.5 text-sm font-extrabold text-zinc-950 shadow-lg shadow-amber-500/25 transition hover:scale-[1.02] hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <RefreshCw
                    className={cn("h-4 w-4", isAnimatingDealer && "animate-spin")}
                  />
                  {isAnimatingDealer
                    ? "Resolviendo mesa..."
                    : "Siguiente Ronda"}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-amber-500/25 bg-[#0e1614] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-amber-200">
                Reglas de Blackjack 21
              </h2>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-300">
              <li>
                • <strong className="text-white">Objetivo:</strong> Sumar más
                que el crupier sin pasarse de 21.
              </li>
              <li>
                •{" "}
                <strong className="text-amber-300">
                  Blackjack Natural (3:2):
                </strong>{" "}
                As + carta de 10 en las dos primeras cartas.
              </li>
              <li>
                • <strong className="text-white">Doblar (Double):</strong>{" "}
                Duplica tu apuesta en tus 2 primeras cartas y recibe exactamente
                una carta más.
              </li>
              <li>
                • <strong className="text-white">Dividir (Split):</strong> Si
                tus 2 cartas iniciales tienen el mismo valor, sepáralas en dos
                manos independientes.
              </li>
              <li>
                • <strong className="text-purple-300">Modo Entre Amigos (Pozo 21):</strong>{" "}
                Sin crupier; todas las apuestas van al pozo central y quien quede
                más cerca de 21 sin pasarse se lleva el pozo completo (empate lo
                divide).
              </li>
              <li>
                • <strong className="text-emerald-300">Anti-trampa:</strong> El
                zapato de 6 mazos y la carta oculta del crupier se guardan solo
                en el servidor.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Session Leaderboard Modal */}
      {showLeaderboard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-amber-500/25 bg-[#0e1614] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-400" />
                <h2 className="font-display text-xl font-bold text-amber-200">
                  Ranking de la Mesa
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowLeaderboard(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {seatedPlayers.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-400">
                Aún no hay jugadores sentados en la mesa.
              </p>
            ) : (
              <div className="space-y-2">
                {[...seatedPlayers]
                  .sort((a, b) => b.sessionNet - a.sessionNet)
                  .map((p, idx) => (
                    <div
                      key={p.playerId}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-black/35 px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-bold text-amber-400">
                          #{idx + 1}
                        </span>
                        <span className="text-xl">{p.avatar}</span>
                        <div>
                          <p className="text-sm font-bold text-white">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            {p.stats.handsPlayed} manos · {p.stats.wins}{" "}
                            victorias · {p.stats.blackjacks} BJ
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold text-amber-300">
                          {formatChips(p.chips)}
                        </p>
                        <p
                          className={cn(
                            "font-mono text-xs font-semibold",
                            p.sessionNet >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          )}
                        >
                          {p.sessionNet >= 0 ? "+" : ""}
                          {formatChips(p.sessionNet)}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
