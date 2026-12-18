"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Play, RotateCcw, Trophy, Volume2 } from "lucide-react";
import type { FnfScoreEntry } from "@/app/api/fnf/scores/route";
import { ConfettiBurst } from "@/components/blackjack/ConfettiBurst";
import { generateSyncedBeatmapFromAudio } from "@/games/fnf/analyzer";
import { FnfAudioEngine } from "@/games/fnf/audio";
import {
  FNF_SONGS,
  LANE_CONFIG,
  type ChartNote,
  type FnfSongDefinition,
  type LaneIndex,
} from "@/games/fnf/songs";
import { loadPlayerProfile, type LocalPlayerProfile } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { FnfArrow } from "./FnfArrow";
import { FnfStage } from "./FnfStage";
import { MicClashEvent } from "./MicClashEvent";
import { SansEventBox } from "./SansEventBox";

type GamePhase = "freeplay" | "countdown" | "playing" | "victory" | "gameover";
type Judgment = "SICK!!" | "GOOD!" | "BAD" | "MISS";

const RECEPTOR_Y = 66;
const HIGHWAY_HEIGHT = 480;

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

const BOSS_COLORS: Record<string, string> = {
  "boss-final-real": "#ef4444",
  "pochutla-groove": "#10b981",
  "casino-neon-nights": "#f59e0b",
  "royale-boss-rush": "#a855f7",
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
  const [phase, setPhase] = useState<GamePhase>("freeplay");
  const [countdownLabel, setCountdownLabel] = useState<string | null>(null);
  const [songTime, setSongTime] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [health, setHealth] = useState(50);
  const [lives, setLives] = useState(3);
  const [activeEvent, setActiveEvent] = useState<"sans" | "clash" | null>(null);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const [activeNotes, setActiveNotes] = useState<ChartNote[]>(
    FNF_SONGS[0].notes
  );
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
  const [bossPressedLanes, setBossPressedLanes] = useState<boolean[]>([
    false,
    false,
    false,
    false,
  ]);
  const [splashes, setSplashes] = useState<Array<{ id: number; lane: LaneIndex }>>(
    []
  );
  const [playerPose, setPlayerPose] = useState<LaneIndex | null>(null);
  const [bossPose, setBossPose] = useState<LaneIndex | null>(null);
  const [playerMiss, setPlayerMiss] = useState(false);
  const [beatPulse, setBeatPulse] = useState(false);
  const [beatCount, setBeatCount] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);

  const [leaderboard, setLeaderboard] = useState<FnfScoreEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(true);
  const [savingScore, setSavingScore] = useState(false);

  const audioRef = useRef<FnfAudioEngine | null>(null);
  const rafRef = useRef<number>(0);
  const countdownTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const consumedIdsRef = useRef<Set<number>>(new Set());
  const statsRef = useRef({
    score: 0,
    combo: 0,
    maxCombo: 0,
    health: 50,
    lives: 3,
    missStreak: 0,
    sick: 0,
    good: 0,
    bad: 0,
    miss: 0,
  });
  const activeEventRef = useRef<"sans" | "clash" | null>(null);
  const triggeredEventsRef = useRef<Set<string>>(new Set());
  const notesRef = useRef<ChartNote[]>(FNF_SONGS[0].notes);
  const durationRef = useRef<number>(FNF_SONGS[0].durationSec);
  const phaseRef = useRef<GamePhase>("freeplay");
  const songRef = useRef<FnfSongDefinition>(FNF_SONGS[0]);
  const lastBeatRef = useRef(-1);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    songRef.current = selectedSong;
  }, [selectedSong]);

  const clearTimers = useCallback(() => {
    countdownTimersRef.current.forEach((t) => clearTimeout(t));
    countdownTimersRef.current = [];
  }, []);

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
      clearTimers();
      cancelAnimationFrame(rafRef.current);
      audioRef.current?.stop();
    };
  }, [clearTimers]);

  useEffect(() => {
    fetchLeaderboard(selectedSong.id);
  }, [selectedSong.id, fetchLeaderboard]);

  const showJudgment = useCallback((label: Judgment) => {
    setJudgment({ id: Date.now() + Math.random(), label });
  }, []);

  const triggerSplash = useCallback((lane: LaneIndex) => {
    const id = Date.now() + Math.random();
    setSplashes((prev) => [...prev.slice(-4), { id, lane }]);
    setTimeout(() => {
      setSplashes((prev) => prev.filter((s) => s.id !== id));
    }, 280);
  }, []);

  const finishSong = useCallback(
    async (won: boolean) => {
      clearTimers();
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
    [clearTimers, profile, fetchLeaderboard]
  );

  const showEventBanner = useCallback((msg: string) => {
    setEventBanner(msg);
    setTimeout(() => {
      setEventBanner((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const loseOneLife = useCallback(() => {
    statsRef.current.lives = Math.max(0, statsRef.current.lives - 1);
    statsRef.current.missStreak = 0;
    setLives(statsRef.current.lives);
    setPlayerMiss(true);
    audioRef.current?.playMiss();
    setTimeout(() => setPlayerMiss(false), 360);

    if (statsRef.current.lives <= 0) {
      setActiveEvent(null);
      activeEventRef.current = null;
      finishSong(false);
    } else {
      statsRef.current.health = Math.max(45, statsRef.current.health);
      setHealth(statsRef.current.health);
      showEventBanner(`💔 ¡Perdiste 1 vida! Te quedan ${statsRef.current.lives}`);
    }
  }, [finishSong, showEventBanner]);

  const launchGameplay = useCallback(
    async (song: FnfSongDefinition) => {
      setPhase("playing");
      phaseRef.current = "playing";
      setCountdownLabel(null);

      if (!audioRef.current) {
        audioRef.current = new FnfAudioEngine();
      }
      await audioRef.current.start(song);

      const loop = () => {
        if (phaseRef.current !== "playing" || !audioRef.current) return;
        const t = audioRef.current.getSongTime();
        setSongTime(t);

        // Beat bounce + Opponent automatic singing animation
        const currentBeat = Math.floor(t / (60 / song.bpm));
        if (currentBeat > lastBeatRef.current && currentBeat >= 0) {
          lastBeatRef.current = currentBeat;
          setBeatCount(currentBeat);
          setBeatPulse(true);
          setTimeout(() => setBeatPulse(false), 115);

          const bossLane = (currentBeat % 4) as LaneIndex;
          setBossPose(bossLane);
          setBossPressedLanes([
            bossLane === 0,
            bossLane === 1,
            bossLane === 2,
            bossLane === 3,
          ]);
          setTimeout(() => {
            setBossPressedLanes([false, false, false, false]);
          }, 130);
        }

        // Surprise Boss Events mid-song!
        if (!activeEventRef.current) {
          if (t >= 18 && !triggeredEventsRef.current.has("sans_1")) {
            triggeredEventsRef.current.add("sans_1");
            activeEventRef.current = "sans";
            setActiveEvent("sans");
          } else if (
            durationRef.current >= 55 &&
            t >= 48 &&
            !triggeredEventsRef.current.has("clash_1")
          ) {
            triggeredEventsRef.current.add("clash_1");
            activeEventRef.current = "clash";
            setActiveEvent("clash");
          } else if (
            durationRef.current >= 110 &&
            t >= 92 &&
            !triggeredEventsRef.current.has("sans_2")
          ) {
            triggeredEventsRef.current.add("sans_2");
            activeEventRef.current = "sans";
            setActiveEvent("sans");
          }
        }

        // Check missed notes (silently auto-clear notes while inside a Boss Event so it's fair!)
        let missedAny = false;
        for (const note of notesRef.current) {
          if (consumedIdsRef.current.has(note.id)) continue;
          if (t - note.time > 0.19) {
            consumedIdsRef.current.add(note.id);
            if (!activeEventRef.current) {
              missedAny = true;
              statsRef.current.miss += 1;
              statsRef.current.missStreak += 1;
              statsRef.current.combo = 0;
              statsRef.current.health = Math.max(0, statsRef.current.health - 9);
            }
          }
        }

        if (missedAny) {
          audioRef.current.playMiss();
          showJudgment("MISS");
          setPlayerMiss(true);
          setTimeout(() => setPlayerMiss(false), 280);
          setCombo(0);
          setHealth(statsRef.current.health);
          setHits({
            sick: statsRef.current.sick,
            good: statsRef.current.good,
            bad: statsRef.current.bad,
            miss: statsRef.current.miss,
          });
          // Lose 1 Heart if health empties OR 5 misses in a row!
          if (statsRef.current.health <= 0 || statsRef.current.missStreak >= 5) {
            loseOneLife();
            if (statsRef.current.lives <= 0) return;
          }
        }

        if (t >= durationRef.current) {
          setActiveEvent(null);
          activeEventRef.current = null;
          finishSong(true);
          return;
        }

        rafRef.current = requestAnimationFrame(loop);
      };

      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(loop);
    },
    [finishSong, showJudgment, loseOneLife]
  );

  const startSongWithCountdown = async (song: FnfSongDefinition) => {
    clearTimers();
    cancelAnimationFrame(rafRef.current);
    audioRef.current?.stop();

    setSelectedSong(song);
    songRef.current = song;
    consumedIdsRef.current = new Set();
    triggeredEventsRef.current = new Set();
    activeEventRef.current = null;
    setActiveEvent(null);
    setEventBanner(null);
    lastBeatRef.current = -1;

    // Default chart first
    notesRef.current = song.notes;
    durationRef.current = song.durationSec;
    setActiveNotes(song.notes);

    statsRef.current = {
      score: 0,
      combo: 0,
      maxCombo: 0,
      health: 50,
      lives: 3,
      missStreak: 0,
      sick: 0,
      good: 0,
      bad: 0,
      miss: 0,
    };
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setHealth(50);
    setLives(3);
    setHits({ sick: 0, good: 0, bad: 0, miss: 0 });
    setJudgment(null);
    setSongTime(0);
    setPlayerPose(null);
    setBossPose(null);
    setPlayerMiss(false);
    setPhase("countdown");
    phaseRef.current = "countdown";

    // If real audio track -> analyze real loudness & onset peaks during countdown!
    if (song.audioUrl) {
      generateSyncedBeatmapFromAudio(song.audioUrl, song.durationSec).then(
        (analyzed) => {
          if (analyzed && analyzed.notes.length > 20) {
            notesRef.current = analyzed.notes;
            durationRef.current = analyzed.durationSec;
            setActiveNotes(analyzed.notes);
          }
        }
      );
    }

    // Classic FNF 3 - 2 - 1 - GO! countdown
    const steps = ["3", "2", "1", "GO!!"];
    steps.forEach((lbl, idx) => {
      const t = setTimeout(() => {
        setCountdownLabel(lbl);
        setBeatPulse(true);
        setTimeout(() => setBeatPulse(false), 120);
        if (idx === steps.length - 1) {
          const tStart = setTimeout(() => {
            launchGameplay(song);
          }, 380);
          countdownTimersRef.current.push(tStart);
        }
      }, idx * 480);
      countdownTimersRef.current.push(t);
    });
  };

  const triggerLaneHit = useCallback(
    (lane: LaneIndex) => {
      if (
        phaseRef.current !== "playing" ||
        !audioRef.current ||
        activeEventRef.current !== null
      ) {
        return;
      }
      const t = audioRef.current.getSongTime();

      setPressedLanes((prev) => {
        const next = [...prev];
        next[lane] = true;
        return next;
      });
      setPlayerPose(lane);
      setPlayerMiss(false);
      setTimeout(() => {
        setPressedLanes((prev) => {
          const next = [...prev];
          next[lane] = false;
          return next;
        });
      }, 120);

      let bestNote = null;
      let bestDelta = Infinity;
      for (const note of notesRef.current) {
        if (note.lane !== lane || consumedIdsRef.current.has(note.id)) continue;
        const delta = Math.abs(t - note.time);
        if (delta <= 0.19 && delta < bestDelta) {
          bestDelta = delta;
          bestNote = note;
        }
      }

      if (!bestNote) {
        audioRef.current.playMiss();
        setPlayerMiss(true);
        setTimeout(() => setPlayerMiss(false), 240);
        statsRef.current.health = Math.max(0, statsRef.current.health - 3);
        setHealth(statsRef.current.health);
        if (statsRef.current.health <= 0) loseOneLife();
        return;
      }

      consumedIdsRef.current.add(bestNote.id);
      audioRef.current.playVocalHit(bestNote.pitch);
      statsRef.current.missStreak = 0;

      let label: Judgment = "BAD";
      let pts = 75;
      let hpGain = 1;
      if (bestDelta <= 0.068) {
        label = "SICK!!";
        pts = 350;
        hpGain = 6;
        statsRef.current.sick += 1;
        triggerSplash(lane);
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
    [loseOneLife, showJudgment, triggerSplash]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        phaseRef.current !== "playing" ||
        activeEventRef.current !== null
      ) {
        return;
      }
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
    phase === "playing" && !activeEvent
      ? activeNotes.filter((n) => {
          if (consumedIdsRef.current.has(n.id)) return false;
          const y = RECEPTOR_Y + (n.time - songTime) * selectedSong.scrollSpeed;
          return y > -60 && y < HIGHWAY_HEIGHT + 60;
        })
      : [];

  const bossColor = BOSS_COLORS[selectedSong.id] || "#9333ea";

  // =========================================================================
  // 1. PURE FNF FREEPLAY MENU (Zero Casino Aesthetic!)
  // =========================================================================
  if (phase === "freeplay") {
    return (
      <div className="relative min-h-screen overflow-hidden bg-[#1a0b2e] text-white">
        {/* FNF Street-Graffiti Diagonal Background */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(236,72,153,0.35),transparent_50%),radial-gradient(circle_at_80%_80%,rgba(6,182,212,0.3),transparent_50%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-15 [background-image:repeating-linear-gradient(-35deg,#facc15_0px,#facc15_28px,transparent_28px,transparent_76px)]" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6">
          {/* Top FNF Header */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-2xl border-[3px] border-black bg-zinc-900 px-4 py-2 text-xs font-black uppercase tracking-wider text-white shadow-[4px_4px_0_#000] transition hover:-translate-y-0.5 hover:bg-fuchsia-600"
            >
              <ArrowLeft className="h-4 w-4" />
              Salir
            </Link>

            <div className="flex items-center gap-2 rounded-2xl border-[3px] border-black bg-yellow-400 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-black shadow-[4px_4px_0_#000]">
              <Volume2 className="h-4 w-4" />
              Teclas: ← ↓ ↑ → · D F J K · Táctil
            </div>
          </div>

          {/* Giant FNF Graffiti Title */}
          <div className="mb-8 text-center">
            <h1 className="fnf-comic-text font-display text-4xl font-black italic tracking-tight text-cyan-300 sm:text-6xl">
              FRIDAY NIGHT{" "}
              <span className="text-fuchsia-400">FUNKIN&apos;</span>
            </h1>
            <p className="fnf-comic-text-sm mt-2 text-sm font-black uppercase tracking-[0.25em] text-yellow-300">
              ★ FREEPLAY MODE · ELIGE TU CANCIÓN ★
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Freeplay Song List */}
            <div className="space-y-3 lg:col-span-7">
              {FNF_SONGS.map((song) => {
                const active = selectedSong.id === song.id;
                return (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() => setSelectedSong(song)}
                    className={cn(
                      "flex w-full items-center justify-between gap-4 rounded-2xl border-[4px] border-black p-4 text-left transition-all",
                      active
                        ? "translate-x-2 bg-gradient-to-r from-fuchsia-600 via-purple-600 to-cyan-500 shadow-[8px_8px_0_#000]"
                        : "bg-zinc-950/85 shadow-[4px_4px_0_#000] hover:translate-x-1 hover:bg-zinc-900"
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-[3px] border-black bg-black/40 text-3xl">
                        {song.bossAvatar}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-black px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-yellow-300">
                            {song.weekLabel}
                          </span>
                          {song.audioUrl && (
                            <span className="rounded-md bg-lime-400 px-2 py-0.5 text-[10px] font-black uppercase text-black">
                              🔊 AUDIO REAL
                            </span>
                          )}
                        </div>
                        <h2 className="fnf-comic-text-sm mt-1 text-xl font-black uppercase tracking-wide text-white sm:text-2xl">
                          {song.title}
                        </h2>
                        <p className="text-xs font-bold text-white/80">
                          VS {song.bossName} · {song.bpm} BPM ·{" "}
                          {song.notes.length} notas
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 rounded-xl border-[3px] border-black px-3 py-1 text-xs font-black uppercase shadow-[3px_3px_0_#000]",
                        song.difficulty === "Extremo"
                          ? "bg-rose-500 text-white"
                          : song.difficulty === "Difícil"
                          ? "bg-orange-400 text-black"
                          : song.difficulty === "Normal"
                          ? "bg-yellow-300 text-black"
                          : "bg-lime-400 text-black"
                      )}
                    >
                      {song.difficulty}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => startSongWithCountdown(selectedSong)}
                className="mt-4 flex w-full items-center justify-center gap-3 rounded-2xl border-[4px] border-black bg-lime-400 py-4 text-xl font-black uppercase tracking-wider text-black shadow-[8px_8px_0_#000] transition hover:-translate-y-1 hover:bg-yellow-300 active:translate-y-0.5"
              >
                <Play className="h-6 w-6 fill-black" />
                ¡JUGAR {selectedSong.title}!
              </button>
            </div>

            {/* Right: Freeplay Top 10 Friends Leaderboard */}
            <div className="rounded-3xl border-[4px] border-black bg-zinc-950/90 p-5 shadow-[8px_8px_0_#000] lg:col-span-5">
              <div className="mb-4 flex items-center justify-between border-b-2 border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-6 w-6 text-yellow-400" />
                  <div>
                    <h3 className="fnf-comic-text-sm text-lg font-black uppercase text-yellow-300">
                      HIGH SCORES
                    </h3>
                    <p className="text-xs font-bold text-cyan-300">
                      {selectedSong.title}
                    </p>
                  </div>
                </div>
              </div>

              {loadingBoard ? (
                <p className="py-12 text-center text-xs font-bold text-zinc-400">
                  Cargando puntajes...
                </p>
              ) : leaderboard.length === 0 ? (
                <p className="py-12 text-center text-xs font-bold text-zinc-400">
                  ¡Aún nadie ha completado esta pista! Sé el #1.
                </p>
              ) : (
                <div className="space-y-2">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={cn(
                        "flex items-center justify-between rounded-xl border-2 border-black px-3 py-2",
                        idx === 0
                          ? "bg-yellow-400/20 text-yellow-200"
                          : "bg-white/5 text-white"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 font-mono text-sm font-black text-yellow-300">
                          #{idx + 1}
                        </span>
                        <span className="text-lg">{entry.playerAvatar}</span>
                        <div>
                          <p className="text-xs font-black uppercase">
                            {entry.playerName}
                          </p>
                          <p className="text-[10px] font-bold text-zinc-400">
                            {entry.accuracy}% · Max {entry.maxCombo}x
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-black text-cyan-300">
                          {entry.score.toLocaleString()}
                        </p>
                        <span className="rounded bg-fuchsia-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                          {entry.grade}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. FULL-SCREEN FNF CONCERT STAGE GAMEPLAY & RESULTS
  // =========================================================================
  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#12091f] text-white select-none">
      {/* Authentic FNF Concert Stage + Animated Characters Behind Everything */}
      <FnfStage
        beatPulse={beatPulse}
        beatCount={beatCount}
        bossPose={bossPose}
        playerPose={playerPose}
        playerMiss={playerMiss}
        bossColor={bossColor}
        bossName={selectedSong.bossName}
        playerName={profile?.name || "BF"}
      />

      <ConfettiBurst triggerKey={confettiKey} intensity="blackjack" />

      {/* 3-2-1-GO! Countdown Overlay */}
      {phase === "countdown" && countdownLabel && (
        <div
          key={countdownLabel}
          className="animate-fnf-countdown pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
        >
          <span
            className={cn(
              "fnf-comic-text font-display text-7xl font-black italic sm:text-9xl",
              countdownLabel === "GO!!" ? "text-lime-400" : "text-yellow-300"
            )}
          >
            {countdownLabel}
          </span>
        </div>
      )}

      {/* Top HUD + Dual FNF Strumlines */}
      <div className="relative z-20 mx-auto w-full max-w-6xl px-3 pt-3 sm:px-6">
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              clearTimers();
              cancelAnimationFrame(rafRef.current);
              audioRef.current?.stop();
              setPhase("freeplay");
            }}
            className="rounded-xl border-[3px] border-black bg-zinc-900/90 px-3 py-1.5 text-xs font-black uppercase text-white shadow-[3px_3px_0_#000] hover:bg-rose-600"
          >
            ← Freeplay
          </button>

          <div className="fnf-comic-text-sm flex flex-wrap items-center gap-3 text-xs font-black uppercase sm:gap-4 sm:text-sm">
            {/* 3 Hearts Lives Display */}
            <div className="flex items-center gap-1 rounded-xl border-2 border-black bg-black/60 px-2.5 py-1">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={cn(
                    "text-base transition-transform",
                    i < lives ? "scale-100" : "scale-75 opacity-25 grayscale"
                  )}
                >
                  ❤️
                </span>
              ))}
            </div>
            <span className="text-yellow-300">
              SCORE: {score.toLocaleString()}
            </span>
            <span className="text-cyan-300">MISSES: {hits.miss}</span>
            <span className="text-lime-300">ACC: {accuracy}%</span>
          </div>
        </div>

        {/* Surprise Event Result Toast */}
        {eventBanner && (
          <div className="pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-2xl border-[3px] border-black bg-yellow-400 px-5 py-2 text-center text-sm font-black uppercase text-black shadow-[5px_5px_0_#000]">
            {eventBanner}
          </div>
        )}

        {/* Surprise Boss Event #1: Undertale-Style Sans PvP Box */}
        {activeEvent === "sans" && (
          <SansEventBox
            durationMs={6500}
            onHit={() => loseOneLife()}
            onComplete={(clean) => {
              setActiveEvent(null);
              activeEventRef.current = null;
              if (clean) {
                statsRef.current.score += 2000;
                setScore(statsRef.current.score);
                showEventBanner("💀 ¡SOBREVIVISTE A SANS! +2,000 PTS");
              } else {
                showEventBanner("💀 ¡Escapaste de Sans! Vuelve al ritmo");
              }
            }}
          />
        )}

        {/* Surprise Boss Event #2: Microphone Mash Clash */}
        {activeEvent === "clash" && (
          <MicClashEvent
            durationMs={4500}
            bossName={selectedSong.bossName}
            onComplete={(won) => {
              setActiveEvent(null);
              activeEventRef.current = null;
              if (won) {
                statsRef.current.score += 1500;
                setScore(statsRef.current.score);
                showEventBanner("⚡ ¡GANASTE EL CHOQUE! +1,500 PTS");
              } else {
                loseOneLife();
              }
            }}
          />
        )}

        {/* Dual Strumlines Row (Left: Boss Opponent, Right: Player Highway!) */}
        {(phase === "playing" || phase === "countdown") && (
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {/* LEFT: Opponent 4-Arrow Strumline (Visual Sync!) */}
            <div className="hidden justify-center pt-5 md:flex">
              <div className="flex items-center gap-2 rounded-2xl border-2 border-black/40 bg-black/25 px-3 py-2 backdrop-blur-[2px]">
                {LANE_CONFIG.map((cfg) => (
                  <FnfArrow
                    key={cfg.lane}
                    lane={cfg.lane}
                    size={54}
                    variant={bossPressedLanes[cfg.lane] ? "pressed" : "receptor"}
                  />
                ))}
              </div>
            </div>

            {/* RIGHT: Player 4-Lane Highway */}
            <div className="flex justify-center">
              <div
                style={{ height: HIGHWAY_HEIGHT }}
                className="relative w-full max-w-[320px] overflow-hidden rounded-2xl bg-black/20"
              >
                {/* Judgment Rating + Combo Counter */}
                {judgment && (
                  <div
                    key={judgment.id}
                    className="animate-fnf-rating pointer-events-none absolute inset-x-0 top-36 z-40 flex flex-col items-center"
                  >
                    <span
                      className={cn(
                        "fnf-comic-text font-display text-4xl font-black italic tracking-wide",
                        judgment.label === "SICK!!" && "text-cyan-300",
                        judgment.label === "GOOD!" && "text-lime-400",
                        judgment.label === "BAD" && "text-yellow-300",
                        judgment.label === "MISS" && "text-rose-500"
                      )}
                    >
                      {judgment.label}
                    </span>
                    {combo >= 3 && judgment.label !== "MISS" && (
                      <span className="fnf-comic-text-sm mt-0.5 font-mono text-2xl font-black text-white">
                        {combo}x
                      </span>
                    )}
                  </div>
                )}

                {/* 4 Player Receptors at Top */}
                <div
                  style={{ top: RECEPTOR_Y - 28 }}
                  className="absolute inset-x-2 z-20 grid grid-cols-4 place-items-center"
                >
                  {LANE_CONFIG.map((cfg) => (
                    <div key={cfg.lane} className="relative flex items-center justify-center">
                      <FnfArrow
                        lane={cfg.lane}
                        size={58}
                        variant={pressedLanes[cfg.lane] ? "pressed" : "receptor"}
                      />
                      {/* SICK!! Note Splash */}
                      {splashes
                        .filter((s) => s.lane === cfg.lane)
                        .map((s) => (
                          <div
                            key={s.id}
                            className="animate-fnf-splash pointer-events-none absolute inset-0 rounded-full border-4 border-white bg-cyan-300/40"
                          />
                        ))}
                    </div>
                  ))}
                </div>

                {/* Rising FNF Arrows */}
                {visibleNotes.map((note) => {
                  const y =
                    RECEPTOR_Y +
                    (note.time - songTime) * selectedSong.scrollSpeed;
                  const leftPct = note.lane * 25;
                  return (
                    <div
                      key={note.id}
                      style={{
                        top: y - 28,
                        left: `${leftPct}%`,
                        width: "25%",
                      }}
                      className="pointer-events-none absolute z-10 flex items-center justify-center"
                    >
                      <FnfArrow lane={note.lane} size={56} variant="note" />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Victory / Game Over Modal over the Stage */}
      {(phase === "victory" || phase === "gameover") && (
        <div className="relative z-40 mx-auto my-auto w-full max-w-md px-4">
          <div className="rounded-3xl border-[4px] border-black bg-zinc-950/95 p-7 text-center shadow-[10px_10px_0_#000]">
            <h2
              className={cn(
                "fnf-comic-text font-display text-4xl font-black italic",
                phase === "victory" ? "text-lime-400" : "text-rose-500"
              )}
            >
              {phase === "victory" ? "STAGE CLEAR!!" : "BLUEBALLED..."}
            </h2>
            <p className="mt-1 text-xs font-black uppercase tracking-widest text-yellow-300">
              {selectedSong.title}
            </p>

            <div className="mt-5 grid grid-cols-4 gap-2 rounded-2xl border-2 border-white/15 bg-black/60 p-3">
              <div>
                <p className="text-[10px] font-bold text-zinc-400">RANK</p>
                <p className="fnf-comic-text-sm text-2xl font-black text-yellow-300">
                  {phase === "victory" ? computeGrade(accuracy) : "F"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-zinc-400">SCORE</p>
                <p className="font-mono text-base font-black text-white">
                  {score.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-zinc-400">ACC</p>
                <p className="font-mono text-base font-black text-lime-300">
                  {accuracy}%
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-zinc-400">COMBO</p>
                <p className="font-mono text-base font-black text-cyan-300">
                  {maxCombo}x
                </p>
              </div>
            </div>

            {phase === "victory" && (
              <p className="mt-3 text-xs font-bold text-lime-300">
                {savingScore
                  ? "Guardando récord..."
                  : "★ Récord guardado en Freeplay High Scores ★"}
              </p>
            )}

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => startSongWithCountdown(selectedSong)}
                className="inline-flex items-center gap-2 rounded-xl border-[3px] border-black bg-lime-400 px-5 py-2.5 text-sm font-black uppercase text-black shadow-[4px_4px_0_#000] hover:bg-yellow-300"
              >
                <RotateCcw className="h-4 w-4" />
                Reintentar
              </button>
              <button
                type="button"
                onClick={() => setPhase("freeplay")}
                className="rounded-xl border-[3px] border-black bg-fuchsia-600 px-5 py-2.5 text-sm font-black uppercase text-white shadow-[4px_4px_0_#000] hover:bg-fuchsia-500"
              >
                Freeplay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Authentic FNF Health Bar + Mobile Touch Controls */}
      <div className="relative z-30 mx-auto w-full max-w-2xl px-4 pb-4">
        {/* Authentic FNF Tug-of-War Health Bar with Bouncing Sliding Icons */}
        <div className="relative mb-3">
          <div className="h-5 w-full overflow-hidden rounded-full border-[4px] border-black bg-rose-600 shadow-[0_4px_0_#000]">
            <div
              style={{ width: `${health}%` }}
              className="ml-auto h-full bg-lime-400 transition-all duration-150"
            />
          </div>
          {/* Sliding Head Icons at the Health Split Point */}
          <div
            style={{ right: `${Math.max(4, Math.min(96, health))}%` }}
            className={cn(
              "pointer-events-none absolute top-1/2 flex -translate-y-1/2 translate-x-1/2 items-center gap-1 transition-all duration-150",
              beatPulse && "scale-115"
            )}
          >
            <span
              title={selectedSong.bossName}
              className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-black bg-fuchsia-600 text-xl shadow-md"
            >
              {health > 80 ? "😵" : selectedSong.bossAvatar}
            </span>
            <span
              title={profile?.name || "BF"}
              className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-black bg-cyan-400 text-xl shadow-md"
            >
              {health < 20 ? "😰" : "🎤"}
            </span>
          </div>
        </div>

        {/* Touch Pads for Mobile / Click Players */}
        {phase === "playing" && (
          <div className="mx-auto grid max-w-md grid-cols-4 gap-2">
            {LANE_CONFIG.map((cfg) => (
              <button
                key={cfg.lane}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerLaneHit(cfg.lane);
                }}
                className={cn(
                  "flex flex-col items-center justify-center rounded-2xl border-[3px] border-black py-2 shadow-[3px_3px_0_#000] transition active:scale-90",
                  pressedLanes[cfg.lane]
                    ? "bg-white/30"
                    : "bg-black/65 hover:bg-black/80"
                )}
              >
                <FnfArrow
                  lane={cfg.lane}
                  size={34}
                  variant={pressedLanes[cfg.lane] ? "pressed" : "note"}
                />
                <span className="mt-0.5 text-[9px] font-black uppercase text-white/80">
                  {cfg.keyLabel}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
