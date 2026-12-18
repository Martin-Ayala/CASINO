"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Flame,
  Mic2,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
} from "lucide-react";
import type { FnfScoreEntry } from "@/app/api/fnf/scores/route";
import { ConfettiBurst } from "@/components/blackjack/ConfettiBurst";
import { Navbar } from "@/components/Navbar";
import { FnfAudioEngine } from "@/games/fnf/audio";
import {
  FNF_SONGS,
  LANE_CONFIG,
  type FnfSongDefinition,
  type LaneIndex,
} from "@/games/fnf/songs";
import { loadPlayerProfile, type LocalPlayerProfile } from "@/lib/storage";
import { cn } from "@/lib/utils";

type GamePhase = "select" | "playing" | "victory" | "gameover";
type Judgment = "SICK!!" | "GOOD!" | "BAD" | "MISS";

const RECEPTOR_Y = 58; // px from top of playfield
const PLAYFIELD_HEIGHT = 440;

const KEY_TO_LANE: Record<string, LaneIndex> = {
  arrowleft: 0,
  d: 0,
  a: 0,
  arrowdown: 1,
  f: 1,
  s: 1,
  arrowup: 2,
  j: 2,
  w: 2,
  arrowright: 3,
  k: 3,
};

function computeGrade(accuracy: number): string {
  if (accuracy >= 96) return "S+";
  if (accuracy >= 90) return "S";
  if (accuracy >= 80) return "A";
  if (accuracy >= 68) return "B";
  return "C";
}

export function FnfGame() {
  const [profile, setProfile] = useState<LocalPlayerProfile | null>(null);
  const [selectedSong, setSelectedSong] = useState<FnfSongDefinition>(
    FNF_SONGS[0]
  );
  const [phase, setPhase] = useState<GamePhase>("select");
  const [songTime, setSongTime] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [health, setHealth] = useState(50); // 0..100 (player wins at >0)
  const [hits, setHits] = useState({ sick: 0, good: 0, bad: 0, miss: 0 });
  const [judgment, setJudgment] = useState<{
    id: number;
    label: Judgment;
  } | null>(null);
  const [pressedLanes, setPressedLanes] = useState<boolean[]>([
    false,
    false,
    false,
    false,
  ]);
  const [playerPose, setPlayerPose] = useState<LaneIndex | null>(null);
  const [beatPulse, setBeatPulse] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState<FnfScoreEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(true);
  const [savingScore, setSavingScore] = useState(false);

  const audioRef = useRef<FnfAudioEngine | null>(null);
  const rafRef = useRef<number>(0);
  const consumedIdsRef = useRef<Set<number>>(new Set());
  const statsRef = useRef({
    score: 0,
    combo: 0,
    maxCombo: 0,
    health: 50,
    sick: 0,
    good: 0,
    bad: 0,
    miss: 0,
  });
  const phaseRef = useRef<GamePhase>("select");
  const songRef = useRef<FnfSongDefinition>(FNF_SONGS[0]);
  const lastBeatRef = useRef(-1);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    songRef.current = selectedSong;
  }, [selectedSong]);

  const fetchLeaderboard = useCallback(async (songId: string) => {
    setLoadingBoard(true);
    try {
      const res = await fetch(
        `/api/fnf/scores?songId=${encodeURIComponent(songId)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok) setLeaderboard(data.scores || []);
    } finally {
      setLoadingBoard(false);
    }
  }, []);

  useEffect(() => {
    setProfile(loadPlayerProfile());
    return () => {
      cancelAnimationFrame(rafRef.current);
      audioRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    fetchLeaderboard(selectedSong.id);
  }, [selectedSong.id, fetchLeaderboard]);

  const showJudgment = useCallback((label: Judgment) => {
    const id = Date.now() + Math.random();
    setJudgment({ id, label });
  }, []);

  const finishSong = useCallback(
    async (won: boolean) => {
      cancelAnimationFrame(rafRef.current);
      audioRef.current?.stop();
      setPhase(won ? "victory" : "gameover");

      if (won) {
        setConfettiKey((k) => k + 1);
        const s = statsRef.current;
        const totalNotes = s.sick + s.good + s.bad + s.miss;
        const acc =
          totalNotes > 0
            ? Number(
                (
                  ((s.sick * 1 + s.good * 0.75 + s.bad * 0.4) / totalNotes) *
                  100
                ).toFixed(1)
              )
            : 100;
        const grade = computeGrade(acc);
        const p = profile || loadPlayerProfile();

        setSavingScore(true);
        try {
          await fetch("/api/fnf/scores", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              songId: songRef.current.id,
              playerId: p.playerId,
              playerName: p.name,
              playerAvatar: p.avatar,
              score: s.score,
              accuracy: acc,
              maxCombo: s.maxCombo,
              grade,
            }),
          });
          fetchLeaderboard(songRef.current.id);
        } finally {
          setSavingScore(false);
        }
      }
    },
    [profile, fetchLeaderboard]
  );

  const startSong = async (song: FnfSongDefinition) => {
    setSelectedSong(song);
    songRef.current = song;
    consumedIdsRef.current = new Set();
    lastBeatRef.current = -1;
    statsRef.current = {
      score: 0,
      combo: 0,
      maxCombo: 0,
      health: 50,
      sick: 0,
      good: 0,
      bad: 0,
      miss: 0,
    };
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setHealth(50);
    setHits({ sick: 0, good: 0, bad: 0, miss: 0 });
    setJudgment(null);
    setSongTime(0);
    setPhase("playing");
    phaseRef.current = "playing";

    if (!audioRef.current) {
      audioRef.current = new FnfAudioEngine();
    }
    await audioRef.current.start(song);

    const loop = () => {
      if (phaseRef.current !== "playing" || !audioRef.current) return;
      const t = audioRef.current.getSongTime();
      setSongTime(t);

      // Visual beat bounce
      const currentBeat = Math.floor(t / (60 / song.bpm));
      if (currentBeat > lastBeatRef.current && currentBeat >= 0) {
        lastBeatRef.current = currentBeat;
        setBeatPulse(true);
        setTimeout(() => setBeatPulse(false), 110);
      }

      // Check missed notes (passed > 0.19s after target time)
      let missedAny = false;
      for (const note of song.notes) {
        if (consumedIdsRef.current.has(note.id)) continue;
        if (t - note.time > 0.19) {
          consumedIdsRef.current.add(note.id);
          missedAny = true;
          statsRef.current.miss += 1;
          statsRef.current.combo = 0;
          statsRef.current.health = Math.max(0, statsRef.current.health - 9);
        }
      }

      if (missedAny) {
        audioRef.current.playMiss();
        showJudgment("MISS");
        setCombo(0);
        setHealth(statsRef.current.health);
        setHits({
          sick: statsRef.current.sick,
          good: statsRef.current.good,
          bad: statsRef.current.bad,
          miss: statsRef.current.miss,
        });
        if (statsRef.current.health <= 0) {
          finishSong(false);
          return;
        }
      }

      if (t >= song.durationSec) {
        finishSong(true);
        return;
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(loop);
  };

  const triggerLaneHit = useCallback(
    (lane: LaneIndex) => {
      if (phaseRef.current !== "playing" || !audioRef.current) return;
      const t = audioRef.current.getSongTime();
      const song = songRef.current;

      setPressedLanes((prev) => {
        const next = [...prev];
        next[lane] = true;
        return next;
      });
      setPlayerPose(lane);
      setTimeout(() => {
        setPressedLanes((prev) => {
          const next = [...prev];
          next[lane] = false;
          return next;
        });
      }, 120);

      // Find closest unconsumed note in this lane within 0.19s
      let bestNote = null;
      let bestDelta = Infinity;
      for (const note of song.notes) {
        if (note.lane !== lane || consumedIdsRef.current.has(note.id)) continue;
        const delta = Math.abs(t - note.time);
        if (delta <= 0.19 && delta < bestDelta) {
          bestDelta = delta;
          bestNote = note;
        }
      }

      if (!bestNote) {
        // Ghost tap penalty (light)
        audioRef.current.playMiss();
        statsRef.current.health = Math.max(0, statsRef.current.health - 3);
        setHealth(statsRef.current.health);
        if (statsRef.current.health <= 0) finishSong(false);
        return;
      }

      consumedIdsRef.current.add(bestNote.id);
      audioRef.current.playVocalHit(bestNote.pitch);

      let label: Judgment = "BAD";
      let pts = 75;
      let hpGain = 1;
      if (bestDelta <= 0.068) {
        label = "SICK!!";
        pts = 350;
        hpGain = 6;
        statsRef.current.sick += 1;
      } else if (bestDelta <= 0.125) {
        label = "GOOD!";
        pts = 200;
        hpGain = 3.5;
        statsRef.current.good += 1;
      } else {
        label = "BAD";
        pts = 75;
        hpGain = 1;
        statsRef.current.bad += 1;
      }

      statsRef.current.combo += 1;
      if (statsRef.current.combo > statsRef.current.maxCombo) {
        statsRef.current.maxCombo = statsRef.current.combo;
      }
      const comboBonus = Math.min(200, statsRef.current.combo * 5);
      statsRef.current.score += pts + comboBonus;
      statsRef.current.health = Math.min(100, statsRef.current.health + hpGain);

      showJudgment(label);
      setScore(statsRef.current.score);
      setCombo(statsRef.current.combo);
      setMaxCombo(statsRef.current.maxCombo);
      setHealth(statsRef.current.health);
      setHits({
        sick: statsRef.current.sick,
        good: statsRef.current.good,
        bad: statsRef.current.bad,
        miss: statsRef.current.miss,
      });
    },
    [finishSong, showJudgment]
  );

  // Keyboard bindings (Arrows / DFJK / WASD)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || phaseRef.current !== "playing") return;
      const lane = KEY_TO_LANE[e.key.toLowerCase()];
      if (lane !== undefined) {
        e.preventDefault();
        triggerLaneHit(lane);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerLaneHit]);

  const totalJudged = hits.sick + hits.good + hits.bad + hits.miss;
  const accuracy =
    totalJudged > 0
      ? Number(
          (
            ((hits.sick * 1 + hits.good * 0.75 + hits.bad * 0.4) /
              totalJudged) *
            100
          ).toFixed(1)
        )
      : 100;

  const visibleNotes =
    phase === "playing"
      ? selectedSong.notes.filter((n) => {
          if (consumedIdsRef.current.has(n.id)) return false;
          const y = RECEPTOR_Y + (n.time - songTime) * selectedSong.scrollSpeed;
          return y > -60 && y < PLAYFIELD_HEIGHT + 60;
        })
      : [];

  const poseTransform =
    playerPose === 0
      ? "-translate-x-2 -rotate-6"
      : playerPose === 1
      ? "translate-y-2 scale-95"
      : playerPose === 2
      ? "-translate-y-2 scale-105"
      : playerPose === 3
      ? "translate-x-2 rotate-6"
      : "";

  return (
    <div className="min-h-screen bg-[#070b0a] text-zinc-100">
      <Navbar onProfileChange={setProfile} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Top Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              onClick={() => audioRef.current?.stop()}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-300 transition hover:border-fuchsia-400/50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  Funkin&apos; Royale 4K
                </h1>
                <span className="rounded-full border border-fuchsia-400/40 bg-fuchsia-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-fuchsia-200">
                  Estilo FNF
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Usa <strong className="text-zinc-200">← ↓ ↑ →</strong>,{" "}
                <strong className="text-zinc-200">D F J K</strong> o toca los
                botones de abajo al ritmo del beat.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-300">
            <Volume2 className="h-4 w-4 text-fuchsia-400" />
            <span>Sube tu volumen para escuchar el beat</span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left/Center: Rhythm Stage */}
          <div className="relative overflow-hidden rounded-3xl border-2 border-fuchsia-500/30 bg-gradient-to-b from-[#130b1f] via-[#0b1016] to-[#070b0a] p-4 shadow-2xl sm:p-6 lg:col-span-8">
            <ConfettiBurst triggerKey={confettiKey} intensity="blackjack" />

            {/* Song Selector Screen */}
            {phase === "select" && (
              <div className="space-y-6 py-4">
                <div className="text-center">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-cyan-400 text-zinc-950 shadow-lg shadow-fuchsia-500/30">
                    <Mic2 className="h-7 w-7" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white">
                    Elige tu Batalla Musical
                  </h2>
                  <p className="mt-1 text-xs text-zinc-400">
                    Bate el récord de tus amigos y sube al Top 10 de cada pista.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {FNF_SONGS.map((song) => {
                    const active = selectedSong.id === song.id;
                    return (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => setSelectedSong(song)}
                        className={cn(
                          "flex flex-col justify-between rounded-2xl border p-4 text-left transition",
                          active
                            ? "scale-[1.02] border-fuchsia-400 bg-fuchsia-500/15 shadow-lg shadow-fuchsia-500/20"
                            : "border-white/10 bg-black/35 hover:border-white/25"
                        )}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-extrabold uppercase tracking-widest text-fuchsia-300">
                              {song.weekLabel}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                                song.difficulty === "Extremo"
                                  ? "bg-rose-500/30 text-rose-200"
                                  : "bg-white/10 text-zinc-200"
                              )}
                            >
                              {song.difficulty}
                            </span>
                          </div>
                          <div className="my-2.5 flex items-center justify-between">
                            <span className="text-3xl">{song.bossAvatar}</span>
                            {song.audioUrl && (
                              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                                🔊 Audio Real
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-lg font-bold text-white">
                            {song.title}
                          </h3>
                          <p className="text-xs text-zinc-400">
                            vs {song.bossName}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[11px] text-zinc-300">
                          <span>{song.bpm} BPM</span>
                          <span>{song.notes.length} notas</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => startSong(selectedSong)}
                    className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400 px-8 py-4 text-base font-extrabold text-zinc-950 shadow-xl shadow-fuchsia-500/30 transition hover:scale-105 active:scale-95"
                  >
                    <Play className="h-5 w-5 fill-zinc-950" />
                    ¡Empezar {selectedSong.title}!
                  </button>
                </div>
              </div>
            )}

            {/* Active 4-Key Rhythm Stage */}
            {phase === "playing" && (
              <div className="space-y-4">
                {/* HUD */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/50 px-4 py-2.5">
                  <div className="flex items-center gap-4">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                        Score
                      </p>
                      <p className="font-mono text-lg font-black text-amber-300">
                        {score.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                        Combo
                      </p>
                      <p className="flex items-center gap-1 font-mono text-lg font-black text-fuchsia-300">
                        {combo >= 5 && <Flame className="h-4 w-4 text-orange-400" />}
                        {combo}x
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                        Precisión
                      </p>
                      <p className="font-mono text-lg font-black text-emerald-300">
                        {accuracy}%
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      cancelAnimationFrame(rafRef.current);
                      audioRef.current?.stop();
                      setPhase("select");
                    }}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:bg-white/10"
                  >
                    Salir
                  </button>
                </div>

                {/* Stage: Boss + 4-Lane Highway + Player */}
                <div className="grid items-center gap-3 md:grid-cols-12">
                  {/* Boss Character */}
                  <div className="hidden flex-col items-center justify-center md:col-span-3 md:flex">
                    <div
                      className={cn(
                        "flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-rose-500/50 bg-rose-500/10 text-5xl shadow-lg transition-transform duration-100",
                        beatPulse && "scale-110 -translate-y-1"
                      )}
                    >
                      {selectedSong.bossAvatar}
                    </div>
                    <p className="mt-2 text-xs font-bold text-rose-300">
                      {selectedSong.bossName}
                    </p>
                  </div>

                  {/* 4-Lane Vertical Highway */}
                  <div
                    style={{ height: PLAYFIELD_HEIGHT }}
                    className="relative mx-auto w-full max-w-[340px] overflow-hidden rounded-2xl border border-fuchsia-400/30 bg-black/70 md:col-span-6"
                  >
                    {/* Judgment Popup */}
                    {judgment && (
                      <div
                        key={judgment.id}
                        className={cn(
                          "pointer-events-none absolute inset-x-0 top-32 z-30 text-center font-display text-3xl font-black tracking-wider drop-shadow-lg",
                          judgment.label === "SICK!!" && "text-cyan-300",
                          judgment.label === "GOOD!" && "text-emerald-300",
                          judgment.label === "BAD" && "text-amber-300",
                          judgment.label === "MISS" && "text-rose-500"
                        )}
                      >
                        {judgment.label}
                      </div>
                    )}

                    {/* 4 Receptor Targets at Top */}
                    <div
                      style={{ top: RECEPTOR_Y - 26 }}
                      className="absolute inset-x-2 z-20 grid grid-cols-4 gap-2"
                    >
                      {LANE_CONFIG.map((cfg) => (
                        <div
                          key={cfg.lane}
                          className={cn(
                            "flex h-14 items-center justify-center rounded-xl border-2 text-2xl font-black transition-all duration-75",
                            pressedLanes[cfg.lane]
                              ? cn(
                                  "scale-110 border-white bg-gradient-to-b text-white",
                                  cfg.bg,
                                  cfg.glow
                                )
                              : cn(
                                  "border-white/25 bg-white/5",
                                  cfg.color
                                )
                          )}
                        >
                          {cfg.arrow}
                        </div>
                      ))}
                    </div>

                    {/* Rising Notes */}
                    {visibleNotes.map((note) => {
                      const cfg = LANE_CONFIG[note.lane];
                      const y =
                        RECEPTOR_Y +
                        (note.time - songTime) * selectedSong.scrollSpeed;
                      const leftPct = note.lane * 25 + 2.5;
                      return (
                        <div
                          key={note.id}
                          style={{
                            top: y - 24,
                            left: `${leftPct}%`,
                            width: "20%",
                          }}
                          className={cn(
                            "pointer-events-none absolute z-10 flex h-12 items-center justify-center rounded-xl bg-gradient-to-b text-2xl font-black text-white shadow-lg",
                            cfg.bg,
                            cfg.glow
                          )}
                        >
                          {cfg.arrow}
                        </div>
                      );
                    })}
                  </div>

                  {/* Player Character */}
                  <div className="hidden flex-col items-center justify-center md:col-span-3 md:flex">
                    <div
                      className={cn(
                        "flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-emerald-400/60 bg-emerald-500/15 text-5xl shadow-lg transition-transform duration-100",
                        beatPulse && "scale-105",
                        poseTransform
                      )}
                    >
                      {profile?.avatar || "🎤"}
                    </div>
                    <p className="mt-2 text-xs font-bold text-emerald-300">
                      {profile?.name || "Tú"}
                    </p>
                  </div>
                </div>

                {/* Clickable / Tappable 4-Lane Pads (Mobile + Desktop) */}
                <div className="mx-auto grid max-w-[360px] grid-cols-4 gap-2">
                  {LANE_CONFIG.map((cfg) => (
                    <button
                      key={cfg.lane}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        triggerLaneHit(cfg.lane);
                      }}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-2xl border py-3 font-black transition active:scale-90",
                        pressedLanes[cfg.lane]
                          ? cn("border-white bg-gradient-to-b text-white", cfg.bg)
                          : "border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"
                      )}
                    >
                      <span className="text-2xl leading-none">{cfg.arrow}</span>
                      <span className="mt-1 text-[10px] font-semibold opacity-70">
                        {cfg.keyLabel}
                      </span>
                    </button>
                  ))}
                </div>

                {/* FNF Tug-of-War Health Bar */}
                <div className="mx-auto max-w-md space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-rose-400">
                      {selectedSong.bossAvatar} {selectedSong.bossName}
                    </span>
                    <span className="text-emerald-300">
                      {profile?.avatar || "🎤"} {profile?.name || "Tú"}
                    </span>
                  </div>
                  <div className="relative h-4 w-full overflow-hidden rounded-full border border-white/20 bg-rose-600/80">
                    <div
                      style={{ width: `${health}%` }}
                      className="ml-auto h-full bg-gradient-to-l from-emerald-400 to-lime-400 transition-all duration-150"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Victory / Game Over Screen */}
            {(phase === "victory" || phase === "gameover") && (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="mb-3 text-5xl">
                  {phase === "victory" ? "🏆" : "💀"}
                </div>
                <h2 className="font-display text-3xl font-extrabold text-white">
                  {phase === "victory"
                    ? "¡BATALLA GANADA!"
                    : "TE QUEDASTE SIN RITMO"}
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  {selectedSong.title} · vs {selectedSong.bossName}
                </p>

                <div className="mt-6 grid w-full max-w-md grid-cols-4 gap-2 rounded-2xl border border-white/10 bg-black/45 p-4">
                  <div>
                    <p className="text-[10px] uppercase text-zinc-400">Rango</p>
                    <p className="font-display text-2xl font-black text-amber-300">
                      {phase === "victory" ? computeGrade(accuracy) : "F"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-zinc-400">Score</p>
                    <p className="font-mono text-lg font-extrabold text-white">
                      {score.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-zinc-400">
                      Precisión
                    </p>
                    <p className="font-mono text-lg font-extrabold text-emerald-300">
                      {accuracy}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-zinc-400">
                      Max Combo
                    </p>
                    <p className="font-mono text-lg font-extrabold text-fuchsia-300">
                      {maxCombo}x
                    </p>
                  </div>
                </div>

                {phase === "victory" && (
                  <p className="mt-3 text-xs text-emerald-300">
                    {savingScore
                      ? "Guardando tu récord en el ranking..."
                      : "✨ ¡Puntaje guardado en el Top de Amigos!"}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => startSong(selectedSong)}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-6 py-3 text-sm font-extrabold text-zinc-950"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Jugar de nuevo
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase("select")}
                    className="rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-bold text-zinc-200 hover:bg-white/10"
                  >
                    Elegir otra canción
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar: Top 10 Friends Leaderboard */}
          <aside className="rounded-3xl border border-amber-500/20 bg-[#0c1412] p-5 lg:col-span-4">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-400" />
                <div>
                  <h2 className="font-display text-lg font-bold text-amber-100">
                    Top Amigos
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    {selectedSong.title}
                  </p>
                </div>
              </div>
              <Sparkles className="h-4 w-4 text-fuchsia-400" />
            </div>

            {loadingBoard ? (
              <p className="py-10 text-center text-xs text-zinc-500">
                Cargando récords...
              </p>
            ) : leaderboard.length === 0 ? (
              <p className="py-10 text-center text-xs text-zinc-500">
                Aún no hay puntajes en esta pista. ¡Sé el #1!
              </p>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className={cn(
                      "flex items-center justify-between rounded-xl border px-3 py-2.5",
                      idx === 0
                        ? "border-amber-400/40 bg-amber-400/10"
                        : "border-white/10 bg-black/35"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 font-mono text-xs font-black text-amber-300">
                        #{idx + 1}
                      </span>
                      <span className="text-lg">{entry.playerAvatar}</span>
                      <div>
                        <p className="text-xs font-bold text-white">
                          {entry.playerName}
                        </p>
                        <p className="text-[10px] text-zinc-400">
                          {entry.accuracy}% · Combo {entry.maxCombo}x
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-xs font-extrabold text-amber-300">
                        {entry.score.toLocaleString()}
                      </p>
                      <span className="rounded bg-fuchsia-500/25 px-1.5 py-0.5 text-[10px] font-black text-fuchsia-200">
                        {entry.grade}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
