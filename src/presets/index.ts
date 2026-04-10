/**
 * Preset definitions.
 *
 * Each preset maps to a carefully tuned set of EngineParams that produce
 * a coherent musical character suitable for its use case.
 *
 * Tuning notes (for future customisation):
 *  - Increase `density` to add more melodic activity
 *  - Increase `variation` for more phrase mutation and register shifts
 *  - `brightness` 0.3–0.5 = warm/dark; 0.6–0.8 = open/airy
 *  - `bpm` below 60 feels meditatively slow; 65–75 has a gentle forward motion
 */

import type { Preset } from '../types';

export const PRESETS: Preset[] = [
  {
    id: 'deepFocus',
    label: 'Deep Focus',
    description:
      'Sustained drones in Dorian mode. Minimal activity, cool tone, ' +
      'optimised to enter and maintain a flow state.',
    params: {
      key: 'A',
      scale: 'dorian',
      bpm: 62,
      energy: 0.45,
      density: 0.3,
      variation: 0.3,
      brightness: 0.4,
      volume: 0.8,
      layers: { pad: true, texture: true, motif: false, sub: true, noise: true },
    },
  },
  {
    id: 'calmStudy',
    label: 'Calm Study',
    description:
      'Warm major-pentatonic pads with soft arpeggiated motifs. ' +
      'Friendly, open sound for reading and light focus work.',
    params: {
      key: 'C',
      scale: 'majorPentatonic',
      bpm: 56,
      energy: 0.55,
      density: 0.5,
      variation: 0.4,
      brightness: 0.6,
      volume: 0.8,
      layers: { pad: true, texture: true, motif: true, sub: false, noise: true },
    },
  },
  {
    id: 'nightFlow',
    label: 'Night Flow',
    description:
      'Dark natural-minor pads with very low density — ideal for late-night ' +
      'sessions or winding down without fully losing focus.',
    params: {
      key: 'D',
      scale: 'naturalMinor',
      bpm: 48,
      energy: 0.35,
      density: 0.25,
      variation: 0.2,
      brightness: 0.25,
      volume: 0.75,
      layers: { pad: true, texture: false, motif: false, sub: true, noise: true },
    },
  },
  {
    id: 'relaxWindDown',
    label: 'Relax / Wind Down',
    description:
      'Lydian mode has a naturally floating, dreamlike quality. ' +
      'Very sparse, very slow — for rest, meditation, or sleep preparation.',
    params: {
      key: 'F',
      scale: 'lydian',
      bpm: 42,
      energy: 0.25,
      density: 0.15,
      variation: 0.15,
      brightness: 0.5,
      volume: 0.7,
      layers: { pad: true, texture: false, motif: false, sub: false, noise: true },
    },
  },
  {
    id: 'pomodoroFocus',
    label: 'Pomodoro Focus',
    description:
      'Slightly higher tempo with rhythmic texture pulses to maintain ' +
      'alertness across 25-minute work blocks. Dorian provides a focused ' +
      'but not anxious energy.',
    params: {
      key: 'E',
      scale: 'dorian',
      bpm: 70,
      energy: 0.65,
      density: 0.6,
      variation: 0.5,
      brightness: 0.55,
      volume: 0.82,
      layers: { pad: true, texture: true, motif: true, sub: true, noise: false },
    },
  },
];

export const DEFAULT_PRESET = PRESETS[0];

export function getPresetById(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}
