// Adaptive procedural Web Audio API Casino Lounge Music Engine
// Dynamically shifts mood between: "lounge" (betting), "groove" (playing), "tension" (showdown), "victory" (winner!)

export type CasinoMusicMood = "lounge" | "groove" | "tension" | "victory";

const CHORDS: Record<CasinoMusicMood, number[][]> = {
  // Warm Monte Carlo Jazz: Cmaj9 -> Am9 -> Dm9 -> G13
  lounge: [
    [130.81, 246.94, 293.66, 329.63, 392.0],
    [110.0, 220.0, 261.63, 329.63, 392.0],
    [146.83, 261.63, 329.63, 349.23, 440.0],
    [98.0, 246.94, 293.66, 329.63, 349.23],
  ],
  // Upbeat Vegas Groove: Fm9 -> Bb13 -> Ebmaj9 -> C7
  groove: [
    [87.31, 207.65, 261.63, 311.13, 392.0],
    [116.54, 207.65, 293.66, 349.23, 392.0],
    [77.78, 196.0, 233.08, 293.66, 349.23],
    [130.81, 233.08, 293.66, 329.63, 415.3],
  ],
  // Showdown Suspense: Deep minor pulse
  tension: [
    [73.42, 174.61, 220.0, 261.63],
    [69.3, 174.61, 207.65, 261.63],
    [73.42, 174.61, 220.0, 277.18],
    [82.41, 185.0, 220.0, 293.66],
  ],
  // Celebratory Golden Fanfare: Fmaj9 -> G6 -> Cmaj9 -> Cmaj9
  victory: [
    [174.61, 261.63, 329.63, 392.0, 440.0],
    [196.0, 293.66, 329.63, 392.0, 493.88],
    [130.81, 261.63, 329.63, 392.0, 523.25],
    [130.81, 293.66, 329.63, 392.0, 523.25],
  ],
};

const MOOD_STEP_MS: Record<CasinoMusicMood, number> = {
  lounge: 680,
  groove: 480,
  tension: 390,
  victory: 420,
};

class CasinoMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = false;
  private mood: CasinoMusicMood = "lounge";
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.16;

      // Warm lounge low-pass filter so tones stay silky and never harsh
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1400;
      this.masterGain.connect(filter);
      filter.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getMood(): CasinoMusicMood {
    return this.mood;
  }

  setEnabled(on: boolean) {
    if (this.enabled === on) return;
    this.enabled = on;
    if (on) {
      this.ensureContext();
      this.restartLoop();
    } else {
      this.stopLoop();
    }
  }

  setMood(nextMood: CasinoMusicMood) {
    if (this.mood === nextMood) return;
    this.mood = nextMood;
    if (this.enabled) {
      this.restartLoop();
    }
  }

  private stopLoop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private restartLoop() {
    this.stopLoop();
    if (!this.enabled) return;
    this.tick();
    this.timer = setInterval(() => this.tick(), MOOD_STEP_MS[this.mood]);
  }

  private playWarmTone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType = "sine",
    delay = 0
  ) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private playSoftHat(volume = 0.045) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.035);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 5000;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(master);
    src.start(now);
  }

  private tick() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== "running") return;

    const chordIdx = Math.floor(this.step / 4) % 4;
    const beatInBar = this.step % 4;
    const chord = CHORDS[this.mood][chordIdx];
    const bassFreq = chord[0];

    if (this.mood === "lounge") {
      // Soft Rhodes chord on beat 0, walking bass on 0 and 2
      if (beatInBar === 0) {
        chord.slice(1).forEach((f, i) => {
          this.playWarmTone(f, 2.2, 0.14, "sine", i * 0.03);
        });
      }
      if (beatInBar === 0 || beatInBar === 2) {
        this.playWarmTone(
          beatInBar === 0 ? bassFreq : bassFreq * 1.5,
          0.9,
          0.28,
          "triangle"
        );
      }
      if (beatInBar === 1 || beatInBar === 3) {
        this.playSoftHat(0.03);
      }
    } else if (this.mood === "groove") {
      if (beatInBar === 0 || beatInBar === 2) {
        chord.slice(1).forEach((f, i) => {
          this.playWarmTone(f, 0.85, 0.11, "triangle", i * 0.015);
        });
      }
      this.playWarmTone(
        beatInBar % 2 === 0 ? bassFreq : bassFreq * 1.25,
        0.42,
        0.26,
        "triangle"
      );
      this.playSoftHat(beatInBar % 2 === 1 ? 0.055 : 0.025);
    } else if (this.mood === "tension") {
      // Heartbeat bass pulse + eerie high shimmer
      if (beatInBar === 0 || beatInBar === 1) {
        this.playWarmTone(bassFreq, 0.34, 0.38, "sine");
      }
      if (beatInBar === 0) {
        chord.slice(1).forEach((f) => {
          this.playWarmTone(f, 1.4, 0.08, "sine");
        });
      }
    } else if (this.mood === "victory") {
      // Celebratory sparkling arpeggio
      const note = chord[1 + (this.step % (chord.length - 1))];
      this.playWarmTone(note * 1.5, 0.55, 0.16, "triangle");
      if (beatInBar === 0) {
        this.playWarmTone(bassFreq, 1.2, 0.28, "triangle");
        chord.slice(1).forEach((f) => {
          this.playWarmTone(f, 1.2, 0.11, "sine");
        });
      }
    }

    this.step++;
  }
}

export const casinoMusic = new CasinoMusicEngine();
