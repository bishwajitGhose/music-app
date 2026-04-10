/**
 * Sub Bass Layer — deep root support for harmonic grounding.
 *
 * Pure sine wave at the root of the current chord, one to two octaves below
 * the pad. Very long notes (held for the full chord duration). Strictly
 * low-pass filtered at 120 Hz — completely inaudible on laptop speakers but
 * adds warmth and body on headphones or speakers.
 *
 * Signal chain: synth → lowpass(120Hz) → gain → master bus
 */

import * as Tone from 'tone';
import { buildNoteSet, getChordNotes, filterRegister, midiToNote } from '../harmony';
import type { NoteName, ScaleName } from '../../types';
import type { SeededRng } from '../seed';

export class SubLayer {
  private synth: Tone.Synth;
  private filter: Tone.Filter;
  private gain: Tone.Gain;
  private currentNote: string | null = null;

  constructor(outputNode: Tone.ToneAudioNode) {
    this.synth = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: {
        attack: 2.5,
        decay: 0.5,
        sustain: 0.9,
        release: 4,
      },
      volume: -8,
    });

    // Steep low-pass — only the fundamental passes through
    this.filter = new Tone.Filter({
      type: 'lowpass',
      frequency: 120,
      rolloff: -48,
    });

    this.gain = new Tone.Gain(0.85);
    this.synth.chain(this.filter, this.gain, outputNode);
  }

  updateHarmony(
    key: NoteName,
    scale: ScaleName,
    chordDegrees: number[],
    rng: SeededRng,
  ): void {
    const noteSet = buildNoteSet(key, scale, 1, 3);
    const chordNotes = getChordNotes(chordDegrees, noteSet, key, scale);
    // Sub register: C1–B2 (MIDI 24–47)
    const subNotes = filterRegister(chordNotes, 24, 47);

    const targetNote = subNotes.length > 0
      ? midiToNote(rng.pick(subNotes))
      : midiToNote(noteSet[0] ?? 36);

    if (targetNote === this.currentNote) return;

    if (this.currentNote) {
      this.synth.triggerRelease();
    }
    this.currentNote = targetNote;
    // Small delay before attack so pad has time to establish chord
    this.synth.triggerAttack(targetNote, '+0.5');
  }

  setGain(value: number): void {
    this.gain.gain.rampTo(value, 2);
  }

  stop(): void {
    if (this.currentNote) {
      this.synth.triggerRelease();
      this.currentNote = null;
    }
  }

  dispose(): void {
    this.stop();
    this.filter.dispose();
    this.synth.dispose();
    this.gain.dispose();
  }
}
