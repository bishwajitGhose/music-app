/**
 * Harmony module — scales, note sets, chord progressions.
 *
 * All pitch operations are expressed in MIDI note numbers so that Tone.js
 * `.triggerAttack(Tone.Frequency(midi, "midi").toNote())` works cleanly.
 *
 * Design philosophy:
 *  - Keep everything scale-constrained so random selection never sounds wrong.
 *  - Chord progressions are curated for calm / focus listening.
 *  - Provide register-aware note selection (low / mid / high) for layer separation.
 */

import type { NoteName, ScaleName } from '../types';

// ---------------------------------------------------------------------------
// Scale interval tables (semitones above root, per octave)
// ---------------------------------------------------------------------------

export const SCALE_INTERVALS: Record<ScaleName, number[]> = {
  major:           [0, 2, 4, 5, 7, 9, 11],
  naturalMinor:    [0, 2, 3, 5, 7, 8, 10],
  dorian:          [0, 2, 3, 5, 7, 9, 10],
  phrygian:        [0, 1, 3, 5, 7, 8, 10],
  lydian:          [0, 2, 4, 6, 7, 9, 11],
  mixolydian:      [0, 2, 4, 5, 7, 9, 10],
  minorPentatonic: [0, 3, 5, 7, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
};

// Root note MIDI values (octave 4 as reference — middle C = 60)
const ROOT_MIDI: Record<NoteName, number> = {
  C: 60, 'C#': 61, D: 62, 'D#': 63, E: 64, F: 65,
  'F#': 66, G: 67, 'G#': 68, A: 69, 'A#': 70, B: 71,
};

// ---------------------------------------------------------------------------
// Build a note set across octaves for a given key/scale
// ---------------------------------------------------------------------------

/**
 * Returns an array of MIDI note numbers spanning octaves [loOct, hiOct]
 * that belong to the given key and scale.
 */
export function buildNoteSet(
  key: NoteName,
  scale: ScaleName,
  loOct = 2,
  hiOct = 6,
): number[] {
  const rootMidi = ROOT_MIDI[key];
  const intervals = SCALE_INTERVALS[scale];
  const notes: number[] = [];

  for (let oct = loOct; oct <= hiOct; oct++) {
    const octaveRoot = rootMidi - 60 + oct * 12; // MIDI root in this octave
    for (const interval of intervals) {
      notes.push(octaveRoot + interval);
    }
  }
  return notes.sort((a, b) => a - b);
}

/**
 * Returns the closest scale note to a given MIDI value.
 */
export function snapToScale(
  midi: number,
  noteSet: number[],
): number {
  let closest = noteSet[0];
  let minDist = Math.abs(midi - closest);
  for (const n of noteSet) {
    const d = Math.abs(midi - n);
    if (d < minDist) { minDist = d; closest = n; }
  }
  return closest;
}

// ---------------------------------------------------------------------------
// Chord progressions
// ---------------------------------------------------------------------------

/**
 * Returns scale-degree indices for a curated chord progression suitable for
 * the given scale.  Each chord is an array of 3–4 scale-degree indices.
 *
 * Scale degrees are zero-indexed (0 = tonic, 1 = supertonic, …).
 */
export function getChordProgression(scale: ScaleName): number[][] {
  switch (scale) {
    case 'major':
      // I – IV – vi – V  (warm, resolved)
      return [[0, 2, 4], [3, 5, 0], [5, 0, 2], [4, 6, 1]];

    case 'lydian':
      // I – II – I – V  (dreamy, floating)
      return [[0, 2, 4], [1, 3, 5], [0, 2, 4], [4, 6, 1]];

    case 'mixolydian':
      // I – VII – IV – I  (earthy groove)
      return [[0, 2, 4], [6, 1, 3], [3, 5, 0], [0, 2, 4]];

    case 'majorPentatonic':
      // I – IV – V – I  (open, simple)
      return [[0, 2], [2, 3], [3, 4], [0, 2]];

    case 'naturalMinor':
      // i – VII – VI – VII  (classic minor flow)
      return [[0, 2, 4], [6, 1, 3], [5, 0, 2], [6, 1, 3]];

    case 'dorian':
      // i – IV – i – VII  (modal, focus-friendly)
      return [[0, 2, 4], [3, 5, 0], [0, 2, 4], [6, 1, 3]];

    case 'phrygian':
      // i – II – i – VII  (mysterious, meditative)
      return [[0, 2, 4], [1, 3, 5], [0, 2, 4], [6, 1, 3]];

    case 'minorPentatonic':
      // i – III – IV – VII  (stripped, minimal)
      return [[0, 2], [1, 3], [2, 4], [3, 0]];

    default:
      return [[0, 2, 4], [3, 5, 0], [5, 0, 2], [4, 6, 1]];
  }
}

// ---------------------------------------------------------------------------
// Chord-note extraction
// ---------------------------------------------------------------------------

/**
 * Given a chord (as scale-degree indices), return the actual MIDI notes for
 * a given key/scale in the target octave range.
 */
export function chordToMidi(
  chordDegrees: number[],
  key: NoteName,
  scale: ScaleName,
  baseOctave: number,
): number[] {
  const rootMidi = ROOT_MIDI[key];
  const intervals = SCALE_INTERVALS[scale];
  const octRoot = rootMidi - 60 + baseOctave * 12;

  return chordDegrees.map((deg) => {
    const octOffset = Math.floor(deg / intervals.length);
    const scaleDeg = deg % intervals.length;
    return octRoot + intervals[scaleDeg] + octOffset * 12;
  });
}

/**
 * Returns all MIDI notes belonging to a chord within a note set.
 * Used by layers to stay chord-aware during phrase generation.
 */
export function getChordNotes(
  chordDegrees: number[],
  noteSet: number[],
  key: NoteName,
  scale: ScaleName,
): number[] {
  // Get the chord intervals relative to root
  const intervals = SCALE_INTERVALS[scale];
  const rootMidi = ROOT_MIDI[key];
  const chordIntervals = chordDegrees.map((d) => intervals[d % intervals.length]);

  // Filter noteSet to those whose pitch class matches a chord interval
  return noteSet.filter((midi) => {
    const pc = ((midi - rootMidi) % 12 + 12) % 12;
    return chordIntervals.includes(pc);
  });
}

// ---------------------------------------------------------------------------
// Register helpers
// ---------------------------------------------------------------------------

/** Returns notes from noteSet in [loMidi, hiMidi] range. */
export function filterRegister(
  noteSet: number[],
  loMidi: number,
  hiMidi: number,
): number[] {
  return noteSet.filter((n) => n >= loMidi && n <= hiMidi);
}

/** Convert MIDI to Tone.js note string, e.g. 60 → "C4". */
export function midiToNote(midi: number): string {
  const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const oct = Math.floor(midi / 12) - 1;
  const name = noteNames[midi % 12];
  return `${name}${oct}`;
}
