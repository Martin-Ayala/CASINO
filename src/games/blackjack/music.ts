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
  // Showdown Suspense: Deep cinematic minor pulse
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
    [130.81, 261.63, 329.63, 392.0, 523.25],
  ],
};

// Gentle electric-piano melody notes per mood (0 = rest)
const MELODY: Record<CasinoMusicMood, number[]> = {
  lounge: [523.25, 0, 659.25, 587.33, 493.88, 0, 523.25, 0, 440.0, 523.25, 587.33, 0, 493.88, 0, 392.0, 0],
  groove: [523.25, 622.25, 0, 587.33, 523.25, 0, 466.16, 523.25, 587.33, 0, 622.25, 587.33, 523.25, 466.16, 392.0, 0],
  tension: [440.0, 0, 0, 415.3, 440.0, 0, 466.16, 0, 440.0, 0, 0, 392.0, 349.23, 0, 329.63, 0],
  victory: [523.25, 659.25, 783.99, 1046.5, 987.77, 783.99, 880.0, 1046.5],
};

const MOOD_STEP_MS: Record<CasinoMusicMood, number> = {
  lounge: 560,
  groove: 400,
  tension: 360,
  victory: 340,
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
      this.masterGain.gain.value = 0.48;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 2800;
      this.masterGain.connect(filter);
      filter.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getMood(): CasinoMusicMood {
    return this.mood;
  }

  async setEnabled(on: boolean) {
    if (this.enabled === on) return;
    this.enabled = on;
    if (on) {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch {
          // ignore autoplay block
        }
      }
      if (this.enabled) {
        this.restartLoop();
      }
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
    type: OscillatorType = "triangle",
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
    gain.gain.linearRampToValueAtTime(volume, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private playSoftHat(volume = 0.09) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.04);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 4500;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(master);
    src.start(now);
  }

  private tick() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
      return;
    }

    const chordIdx = Math.floor(this.step / 4) % 4;
    const beatInBar = this.step % 4;
    const chord = CHORDS[this.mood][chordIdx];
    const bassFreq = chord[0];
    const melodyArr = MELODY[this.mood];
    const melodyNote = melodyArr[this.step % melodyArr.length];

    if (this.mood === "lounge") {
      if (beatInBar === 0) {
        chord.slice(1).forEach((f, i) => {
          this.playWarmTone(f, 1.9, 0.22, "sine", i * 0.025);
        });
      }
      if (beatInBar === 0 || beatInBar === 2) {
        this.playWarmTone(
          beatInBar === 0 ? bassFreq : bassFreq * 1.5,
          0.75,
          0.38,
          "triangle"
        );
      }
      if (melodyNote > 0) {
        this.playWarmTone(melodyNote, 0.52, 0.24, "triangle", 0.02);
      }
      if (beatInBar === 1 || beatInBar === 3) {
        this.playSoftHat(0.07);
      }
    } else if (this.mood === "groove") {
      if (beatInBar === 0 || beatInBar === 2) {
        chord.slice(1).forEach((f, i) => {
          this.playWarmTone(f, 0.72, 0.18, "triangle", i * 0.015);
        });
      }
      this.playWarmTone(
        beatInBar % 2 === 0 ? bassFreq : bassFreq * 1.25,
        0.38,
        0.36,
        "triangle"
      );
      if (melodyNote > 0) {
        this.playWarmTone(melodyNote, 0.36, 0.26, "sine");
      }
      this.playSoftHat(beatInBar % 2 === 1 ? 0.1 : 0.05);
    } else if (this.mood === "tension") {
      if (beatInBar === 0 || beatInBar === 1) {
        this.playWarmTone(bassFreq, 0.34, 0.5, "sine");
      }
      if (beatInBar === 0) {
        chord.slice(1).forEach((f) => {
          this.playWarmTone(f, 1.2, 0.16, "sine");
        });
      }
      if (melodyNote > 0) {
        this.playWarmTone(melodyNote, 0.45, 0.2, "triangle");
      }
    } else if (this.mood === "victory") {
      if (melodyNote > 0) {
        this.playWarmTone(melodyNote, 0.48, 0.28, "triangle");
      }
      if (beatInBar === 0) {
        this.playWarmTone(bassFreq, 1.1, 0.38, "triangle");
        chord.slice(1).forEach((f) => {
          this.playWarmTone(f, 1.1, 0.18, "sine");
        });
      }
    }

    this.step++;
  }
}

export const casinoMusic = new CasinoMusicEngine();
