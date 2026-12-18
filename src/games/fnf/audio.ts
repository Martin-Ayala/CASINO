// Synchronized Web Audio API + Real Audio Track (.m4a/.mp3) Engine for Funkin' Royale 4K

import type { FnfSongDefinition } from "./songs";

export class FnfAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private beatTimer: ReturnType<typeof setInterval> | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private startTime = 0;
  private lastScheduledStep = -1;
  private song: FnfSongDefinition | null = null;
  private running = false;
  private usingRealAudio = false;

  private ensureWebAudio(): AudioContext | null {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  async start(song: FnfSongDefinition): Promise<number> {
    this.stop();
    const ctx = this.ensureWebAudio();
    if (ctx && ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }

    this.song = song;
    this.running = true;
    this.lastScheduledStep = -1;

    // Mode 1: Real Audio Track (.m4a / .mp3) driven directly by HTMLAudioElement.currentTime
    if (song.audioUrl) {
      this.usingRealAudio = true;
      const audio = new Audio(song.audioUrl);
      audio.volume = 0.85;
      audio.preload = "auto";
      this.htmlAudio = audio;
      try {
        await audio.play();
      } catch {
        // Autoplay fallback handled by user click
      }
      return 0;
    }

    // Mode 2: Procedural Web Audio Synth Track
    this.usingRealAudio = false;
    if (!ctx) return 0;
    this.startTime = ctx.currentTime + 0.08;
    this.beatTimer = setInterval(() => this.scheduleAhead(), 40);
    this.scheduleAhead();
    return this.startTime;
  }

  getSongTime(): number {
    if (!this.running) return 0;
    if (this.usingRealAudio && this.htmlAudio) {
      return this.htmlAudio.currentTime;
    }
    if (!this.ctx) return 0;
    return this.ctx.currentTime - this.startTime;
  }

  stop() {
    this.running = false;
    this.usingRealAudio = false;
    if (this.beatTimer) {
      clearInterval(this.beatTimer);
      this.beatTimer = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.currentTime = 0;
      this.htmlAudio = null;
    }
  }

  private scheduleAhead() {
    if (!this.ctx || !this.master || !this.song || !this.running) return;
    const stepSec = 60 / this.song.bpm / 2;
    const now = this.ctx.currentTime;
    const lookahead = 0.16;

    while (true) {
      const nextStep = this.lastScheduledStep + 1;
      const stepTime = this.startTime + nextStep * stepSec;
      if (stepTime > now + lookahead) break;
      if (stepTime - this.startTime > this.song.durationSec) {
        this.stop();
        break;
      }

      this.playBeatStep(nextStep, stepTime);
      this.lastScheduledStep = nextStep;
    }
  }

  private playBeatStep(step: number, time: number) {
    if (!this.ctx || !this.master || !this.song) return;
    const beatInBar = step % 8;

    if (beatInBar === 0 || beatInBar === 4) {
      this.triggerKick(time);
    }
    if (beatInBar === 2 || beatInBar === 6) {
      this.triggerSnare(time);
    }
    this.triggerHat(time, beatInBar % 2 === 1 ? 0.14 : 0.07);

    if (step % 2 === 0) {
      const bassIdx = Math.floor(step / 2) % this.song.bassline.length;
      const freq = this.song.bassline[bassIdx];
      this.triggerBass(time, freq, (60 / this.song.bpm) * 0.85);
    }
  }

  private triggerKick(time: number) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    gain.gain.setValueAtTime(0.65, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + 0.17);
  }

  private triggerSnare(time: number) {
    if (!this.ctx || !this.master) return;
    const len = Math.floor(this.ctx.sampleRate * 0.11);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(time);
  }

  private triggerHat(time: number, vol: number) {
    if (!this.ctx || !this.master) return;
    const len = Math.floor(this.ctx.sampleRate * 0.035);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 6000;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.master);
    src.start(time);
  }

  private triggerBass(time: number, freq: number, dur: number) {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, time);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(520, time);
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  // Hit sound: full BF vocal on synth tracks, crisp subtle tactile click on real audio tracks so it doesn't clash with the music
  playVocalHit(pitch: number) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;

    if (this.usingRealAudio) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1100, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.035);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.045);
      return;
    }

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(pitch * 0.94, now);
    osc.frequency.exponentialRampToValueAtTime(pitch, now + 0.025);
    filter.type = "bandpass";
    filter.frequency.value = pitch * 2.2;
    filter.Q.value = 2.4;
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // Miss buzz + brief FNF-style track dip on real audio!
  playMiss() {
    if (this.usingRealAudio && this.htmlAudio) {
      this.htmlAudio.volume = 0.4;
      setTimeout(() => {
        if (this.htmlAudio) this.htmlAudio.volume = 0.85;
      }, 180);
    }
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(92, now + 0.14);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.16);
  }
}
