export type LaneIndex = 0 | 1 | 2 | 3;

export interface ChartNote {
  id: number;
  time: number; // seconds from song start
  lane: LaneIndex;
  pitch: number; // Hz for BF synth voice
}

export interface FnfSongDefinition {
  id: string;
  weekLabel: string;
  title: string;
  bossName: string;
  bossAvatar: string;
  difficulty: "Fácil" | "Normal" | "Difícil" | "Extremo";
  bpm: number;
  scrollSpeed: number; // pixels per second
  accentClass: string;
  durationSec: number;
  audioUrl?: string;
  bassline: number[]; // Hz per beat
  notes: ChartNote[];
}

// 4-lane pitched synth notes (C minor / F minor funky scales)
const LANE_PITCHES_EASY = [392.0, 466.16, 523.25, 587.33]; // G4, Bb4, C5, D5
const LANE_PITCHES_MED = [440.0, 523.25, 587.33, 659.25]; // A4, C5, D5, E5
const LANE_PITCHES_HARD = [466.16, 554.37, 622.25, 739.99]; // Bb4, Db5, Eb5, Gb5

function buildNotesFromPattern(
  bpm: number,
  pattern: Array<[number, LaneIndex]>, // [beatOffset, lane]
  pitches: number[],
  leadInBeats = 4
): ChartNote[] {
  const secPerBeat = 60 / bpm;
  return pattern.map(([beat, lane], idx) => ({
    id: idx + 1,
    time: Number(((leadInBeats + beat) * secPerBeat).toFixed(3)),
    lane,
    pitch: pitches[lane],
  }));
}

// Week 1: Pochutla Groove (112 BPM · Fácil)
const WEEK1_PATTERN: Array<[number, LaneIndex]> = [];
{
  const motifs: Array<Array<[number, LaneIndex]>> = [
    [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 2],
      [5, 1],
      [6, 0],
      [7, 2],
    ],
    [
      [0, 1],
      [1, 2],
      [2, 3],
      [2.5, 2],
      [3, 1],
      [4, 0],
      [5, 2],
      [6, 3],
      [7, 1],
    ],
    [
      [0, 0],
      [0.5, 1],
      [1.5, 2],
      [2, 3],
      [3, 2],
      [4, 1],
      [4.5, 0],
      [5.5, 2],
      [6, 3],
      [7, 2],
    ],
  ];
  let beatCursor = 0;
  for (let section = 0; section < 7; section++) {
    const motif = motifs[section % motifs.length];
    for (const [b, lane] of motif) {
      WEEK1_PATTERN.push([beatCursor + b, lane]);
    }
    beatCursor += 8;
  }
}

// Week 2: Casino Neon Nights (130 BPM · Normal)
const WEEK2_PATTERN: Array<[number, LaneIndex]> = [];
{
  const motifs: Array<Array<[number, LaneIndex]>> = [
    [
      [0, 0],
      [0.5, 2],
      [1, 1],
      [1.5, 3],
      [2, 2],
      [3, 0],
      [3.5, 1],
      [4, 3],
      [4.5, 2],
      [5, 1],
      [6, 0],
      [6.5, 2],
      [7, 3],
    ],
    [
      [0, 3],
      [0.5, 2],
      [1, 1],
      [1.5, 0],
      [2, 1],
      [2.5, 2],
      [3, 3],
      [4, 0],
      [4.5, 3],
      [5, 1],
      [5.5, 2],
      [6, 3],
      [7, 2],
    ],
  ];
  let beatCursor = 0;
  for (let section = 0; section < 9; section++) {
    const motif = motifs[section % motifs.length];
    for (const [b, lane] of motif) {
      WEEK2_PATTERN.push([beatCursor + b, lane]);
    }
    beatCursor += 8;
  }
}

// Week 3: Royale Boss Rush (152 BPM · Difícil)
const WEEK3_PATTERN: Array<[number, LaneIndex]> = [];
{
  const motifs: Array<Array<[number, LaneIndex]>> = [
    [
      [0, 0],
      [0.5, 1],
      [1, 2],
      [1.5, 3],
      [2, 2],
      [2.5, 1],
      [3, 0],
      [3.5, 3],
      [4, 1],
      [4.5, 2],
      [5, 3],
      [5.5, 2],
      [6, 1],
      [6.5, 0],
      [7, 2],
      [7.5, 3],
    ],
    [
      [0, 0],
      [0, 3], // double chord!
      [1, 1],
      [1.5, 2],
      [2, 3],
      [2.5, 0],
      [3, 1],
      [3.5, 2],
      [4, 1],
      [4, 2], // double chord!
      [5, 0],
      [5.5, 3],
      [6, 2],
      [6.5, 1],
      [7, 0],
      [7.5, 3],
    ],
  ];
  let beatCursor = 0;
  for (let section = 0; section < 10; section++) {
    const motif = motifs[section % motifs.length];
    for (const [b, lane] of motif) {
      WEEK3_PATTERN.push([beatCursor + b, lane]);
    }
    beatCursor += 8;
  }
}

// Week 4: Boss Final (Real Audio Track · /music/boss-final.m4a · 176 BPM · ~3:22)
// Section-matched beatmap: Synth Intro -> Guitar Drop -> Funk Break -> Chorus -> Piano Solo -> Build -> Final Climax -> Outro
function buildBossFinalNotes(): ChartNote[] {
  const notes: ChartNote[] = [];
  let id = 1;
  const beat = 60 / 176; // ~0.3409s per beat

  const pushAt = (sec: number, lane: LaneIndex) => {
    notes.push({
      id: id++,
      time: Number(sec.toFixed(3)),
      lane,
      pitch: LANE_PITCHES_HARD[lane],
    });
  };

  // 1. Synth Intro (1.5s - 9.8s): Groovy warm-up
  const introLanes: LaneIndex[] = [0, 1, 2, 3, 2, 1, 0, 2];
  for (let t = 1.6, i = 0; t < 9.6; t += beat * 1.5, i++) {
    pushAt(t, introLanes[i % introLanes.length]);
  }

  // 2. First Guitar Explosion (10.2s - 39.0s): Driving rock pattern
  const rockPattern: LaneIndex[] = [0, 2, 1, 3, 2, 0, 3, 1, 0, 1, 2, 3];
  for (let t = 10.2, i = 0; t < 38.8; t += beat, i++) {
    pushAt(t, rockPattern[i % rockPattern.length]);
    if (i % 8 === 0) pushAt(t, ((rockPattern[i % rockPattern.length] + 2) % 4) as LaneIndex);
  }

  // 3. Funky Synth Break (40.2s - 50.0s): Bouncy syncopation
  const funkPattern: LaneIndex[] = [0, 3, 1, 2, 3, 0, 2, 1];
  for (let t = 40.2, i = 0; t < 49.8; t += beat * 1.25, i++) {
    pushAt(t, funkPattern[i % funkPattern.length]);
  }

  // 4. Full High-Octane Chorus (51.0s - 100.5s): Intense staircases & bursts
  const chorusPattern: LaneIndex[] = [0, 1, 2, 3, 2, 1, 0, 3, 1, 2, 3, 0, 2, 1, 3, 2];
  for (let t = 51.0, i = 0; t < 100.2; t += beat * 0.85, i++) {
    pushAt(t, chorusPattern[i % chorusPattern.length]);
    if (i % 12 === 0) pushAt(t, 3);
  }

  // 5. Dramatic Piano Solo Bridge (102.5s - 120.5s): Melodic flowing notes
  const pianoPattern: LaneIndex[] = [0, 1, 2, 3, 2, 1, 0, 1, 3, 2];
  for (let t = 102.5, i = 0; t < 120.0; t += beat * 1.6, i++) {
    pushAt(t, pianoPattern[i % pianoPattern.length]);
  }

  // 6. Rising Synth Arpeggio Build-up (121.5s - 140.5s): Accelerating climb
  const buildPattern: LaneIndex[] = [0, 1, 2, 3, 0, 1, 2, 3, 3, 2, 1, 0];
  for (let t = 121.5, i = 0; t < 140.2; t += beat, i++) {
    pushAt(t, buildPattern[i % buildPattern.length]);
  }

  // 7. Final Epic Guitar Climax (141.5s - 181.5s): Boss Rush finale!
  const climaxPattern: LaneIndex[] = [0, 2, 3, 1, 0, 1, 2, 3, 3, 2, 1, 0, 1, 3, 2, 0];
  for (let t = 141.5, i = 0; t < 181.0; t += beat * 0.78, i++) {
    const lane = climaxPattern[i % climaxPattern.length];
    pushAt(t, lane);
    if (i % 10 === 0) pushAt(t, ((lane + 3) % 4) as LaneIndex);
  }

  // 8. Epic Cooldown Outro (183.0s - 198.0s)
  const outroPattern: LaneIndex[] = [0, 1, 2, 3, 2, 1, 0];
  for (let t = 183.0, i = 0; t < 197.0; t += beat * 2.2, i++) {
    pushAt(t, outroPattern[i % outroPattern.length]);
  }

  return notes;
}

export const FNF_SONGS: FnfSongDefinition[] = [
  {
    id: "boss-final-real",
    weekLabel: "★ Especial · Audio Real",
    title: "Overdrive Boss Final",
    bossName: "Rey del Casino",
    bossAvatar: "🔥",
    difficulty: "Extremo",
    bpm: 176,
    scrollSpeed: 520,
    accentClass: "from-amber-400 via-rose-500 to-fuchsia-600",
    durationSec: 202,
    audioUrl: "/music/boss-final.m4a",
    bassline: [116.54],
    notes: buildBossFinalNotes(),
  },
  {
    id: "pochutla-groove",
    weekLabel: "Week 1",
    title: "Pochutla Groove",
    bossName: "DJ Pochutla",
    bossAvatar: "🕶️",
    difficulty: "Fácil",
    bpm: 112,
    scrollSpeed: 330,
    accentClass: "from-emerald-400 to-cyan-400",
    durationSec: 34,
    bassline: [98.0, 98.0, 116.54, 130.81, 87.31, 87.31, 98.0, 116.54],
    notes: buildNotesFromPattern(112, WEEK1_PATTERN, LANE_PITCHES_EASY, 4),
  },
  {
    id: "casino-neon-nights",
    weekLabel: "Week 2",
    title: "Casino Neon Nights",
    bossName: "Crupier Dorado",
    bossAvatar: "👑",
    difficulty: "Normal",
    bpm: 130,
    scrollSpeed: 410,
    accentClass: "from-amber-400 to-fuchsia-500",
    durationSec: 37,
    bassline: [110.0, 130.81, 146.83, 130.81, 98.0, 110.0, 130.81, 164.81],
    notes: buildNotesFromPattern(130, WEEK2_PATTERN, LANE_PITCHES_MED, 4),
  },
  {
    id: "royale-boss-rush",
    weekLabel: "Week 3",
    title: "Royale Boss Rush",
    bossName: "Dragón 21",
    bossAvatar: "🐉",
    difficulty: "Difícil",
    bpm: 152,
    scrollSpeed: 495,
    accentClass: "from-rose-500 to-purple-500",
    durationSec: 36,
    bassline: [116.54, 138.59, 155.56, 138.59, 103.83, 116.54, 138.59, 174.61],
    notes: buildNotesFromPattern(152, WEEK3_PATTERN, LANE_PITCHES_HARD, 4),
  },
];

export const LANE_CONFIG: Array<{
  lane: LaneIndex;
  arrow: string;
  keyLabel: string;
  color: string;
  glow: string;
  bg: string;
}> = [
  {
    lane: 0,
    arrow: "←",
    keyLabel: "← / D",
    color: "text-fuchsia-300",
    glow: "shadow-[0_0_22px_rgba(232,121,249,0.7)]",
    bg: "from-fuchsia-500 to-purple-600",
  },
  {
    lane: 1,
    arrow: "↓",
    keyLabel: "↓ / F",
    color: "text-cyan-300",
    glow: "shadow-[0_0_22px_rgba(34,211,238,0.7)]",
    bg: "from-cyan-400 to-sky-600",
  },
  {
    lane: 2,
    arrow: "↑",
    keyLabel: "↑ / J",
    color: "text-emerald-300",
    glow: "shadow-[0_0_22px_rgba(74,222,128,0.7)]",
    bg: "from-emerald-400 to-green-600",
  },
  {
    lane: 3,
    arrow: "→",
    keyLabel: "→ / K",
    color: "text-rose-300",
    glow: "shadow-[0_0_22px_rgba(251,113,133,0.7)]",
    bg: "from-rose-500 to-red-600",
  },
];
