// Real Web Audio API energy & onset detector to auto-sync arrows to actual song dynamics!
// Quiet parts -> few melodic arrows; Loud guitar/action drops -> dense fast streams & doubles!

import type { ChartNote, LaneIndex } from "./songs";

const PITCHES = [466.16, 554.37, 622.25, 739.99];

export async function generateSyncedBeatmapFromAudio(
  audioUrl: string,
  maxDurationSec = 202
): Promise<{ notes: ChartNote[]; durationSec: number } | null> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    const response = await fetch(audioUrl);
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();

    const ctx = new AudioCtx();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    await ctx.close().catch(() => {});

    const sampleRate = audioBuffer.sampleRate;
    const channelData = audioBuffer.getChannelData(0);
    const totalDuration = Math.min(audioBuffer.duration, maxDurationSec);

    // Analyze energy in 50ms windows (20 slices/sec)
    const windowSec = 0.05;
    const windowSamples = Math.floor(sampleRate * windowSec);
    const totalWindows = Math.floor((totalDuration * sampleRate) / windowSamples);

    const rms: number[] = new Array(totalWindows);
    let maxRms = 0.0001;

    for (let w = 0; w < totalWindows; w++) {
      let sumSq = 0;
      const start = w * windowSamples;
      const end = Math.min(channelData.length, start + windowSamples);
      for (let i = start; i < end; i += 4) {
        const v = channelData[i];
        sumSq += v * v;
      }
      const val = Math.sqrt(sumSq / Math.max(1, (end - start) / 4));
      rms[w] = val;
      if (val > maxRms) maxRms = val;
    }

    // Normalize RMS 0..1 and compute local 1.5s moving average to know quiet vs action sections
    const norm = rms.map((v) => v / maxRms);
    const notes: ChartNote[] = [];
    let id = 1;
    let lastNoteTime = 1.2;
    let patternCursor = 0;

    // Fun musical FNF patterns (staircases, trills, crossovers)
    const patterns: LaneIndex[][] = [
      [0, 1, 2, 3, 2, 1],
      [0, 2, 1, 3, 2, 0, 3, 1],
      [3, 2, 1, 0, 1, 2],
      [0, 3, 1, 2, 0, 2, 3, 1],
    ];

    for (let w = 28; w < totalWindows - 20; w++) {
      const t = w * windowSec;

      // Local section intensity (average energy around +-1.5s = +-30 windows)
      let secSum = 0;
      let secCount = 0;
      for (let k = Math.max(0, w - 30); k < Math.min(totalWindows, w + 30); k++) {
        secSum += norm[k];
        secCount++;
      }
      const sectionEnergy = secSum / Math.max(1, secCount);

      // Instantaneous onset flux (did energy jump sharply right here?)
      const prevEnergy = norm[w - 1] ?? 0;
      const prev2Energy = norm[w - 2] ?? 0;
      const flux = norm[w] - (prevEnergy + prev2Energy) * 0.5;

      // Dynamic spacing & sensitivity driven directly by real song intensity!
      let minGap = 0.52; // quiet intro / piano solo -> sparse & chill
      let fluxThreshold = 0.045;
      let allowDouble = false;

      if (sectionEnergy > 0.62) {
        // FULL ACTION / HEAVY GUITARS / CLIMAX -> lots of fast arrows!
        minGap = 0.17;
        fluxThreshold = 0.022;
        allowDouble = true;
      } else if (sectionEnergy > 0.42) {
        // Medium groove / build-up
        minGap = 0.28;
        fluxThreshold = 0.032;
        allowDouble = false;
      }

      const timeSinceLast = t - lastNoteTime;
      const isStrongPeak = flux > fluxThreshold && norm[w] > 0.14;
      const isSustainedActionBeat =
        sectionEnergy > 0.58 && timeSinceLast >= minGap * 1.45 && norm[w] > 0.45;

      if (timeSinceLast >= minGap && (isStrongPeak || isSustainedActionBeat)) {
        const activePattern = patterns[Math.floor(t / 12) % patterns.length];
        const lane = activePattern[patternCursor % activePattern.length];
        patternCursor++;

        notes.push({
          id: id++,
          time: Number(t.toFixed(3)),
          lane,
          pitch: PITCHES[lane],
        });

        // Add double chord on massive impact peaks during high-energy action!
        if (allowDouble && flux > 0.12 && patternCursor % 4 === 0) {
          const secondLane = ((lane + 2) % 4) as LaneIndex;
          notes.push({
            id: id++,
            time: Number(t.toFixed(3)),
            lane: secondLane,
            pitch: PITCHES[secondLane],
          });
        }

        lastNoteTime = t;
      }
    }

    return {
      notes,
      durationSec: Math.max(30, Math.floor(totalDuration) - 1),
    };
  } catch {
    return null;
  }
}
