/**
 * Pad Layer — sustained, slow-evolving harmonic foundation.
 *
 * Uses FM synthesis for a warm, organic pad sound with:
 *  - Very long attack (3–6s) and release (5–8s) to avoid harsh transients
 *  - Slight detuning between voices for natural beating and width
 *  - Chord changes every 4–8 bars, smoothly voiced (minimal movement)
 *  - Subtle LFO on filter cutoff for slow timbral evolution
 *
 * The pad sits in the mid-low register (C2–C5) with a low-pass filter
 * to stay out of the way of higher texture layers.
 */

import * as Tone from 'tone';
import { buildNoteSet, getChordNotes, filterRegister, midiToNote } from '../harmony';
import type { NoteName, ScaleName } from '../../types';
import type { SeededRng } from '../seed';

export class PadLayer {
  private synth: Tone.PolySynth;
  private filter: Tone.Filter;
  private lfo: Tone.LFO;
  private reverb: Tone.Reverb;
  private gain: Tone.Gain;
  private loop: Tone.Loop | null = null;

  // Current harmonic state
  private currentNotes: string[] = [];
  private noteSet: number[] = [];

  constructor(outputNode: Tone.ToneAudioNode) {
    // FM-based poly synth — warm, slightly modulated timbre
    this.synth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 1.5,
      modulationIndex: 3,
      oscillator: { type: 'sine' },
      envelope: {
        attack: 4,
        decay: 1,
        sustain: 0.85,
        release: 6,
      },
      modulation: { type: 'triangle' },
      modulationEnvelope: {
        attack: 5,
        decay: 2,
        sustain: 0.6,
        release: 5,
      },
      volume: -12,
    });

    // Low-pass filter for warmth — modulated slowly by LFO
    this.filter = new Tone.Filter({
      type: 'lowpass',
      frequency: 1200,
      rolloff: -24,
      Q: 0.5,
    });

    // Very slow LFO (0.03 Hz ≈ one cycle per 33 s) on filter cutoff
    this.lfo = new Tone.LFO({
      type: 'sine',
      frequency: 0.03,
      min: 800,
      max: 1800,
    });
    this.lfo.connect(this.filter.frequency);
    this.lfo.start();

    // Pad-specific long reverb for wash
    this.reverb = new Tone.Reverb({ decay: 8, preDelay: 0.06, wet: 0.35 });

    // Layer gain (fader)
    this.gain = new Tone.Gain(0.9);

    // Signal path: synth → filter → reverb → gain → master bus
    this.synth.chain(this.filter, this.reverb, this.gain, outputNode);
  }

  /**
   * Update harmony context and schedule a chord change.
   */
  updateHarmony(
    key: NoteName,
    scale: ScaleName,
    chordDegrees: number[],
    rng: SeededRng,
  ): void {
    this.noteSet = buildNoteSet(key, scale, 2, 5);

    // Get chord-tones in pad register (C2–B4)
    const chordNotes = getChordNotes(chordDegrees, this.noteSet, key, scale);
    const padNotes = filterRegister(chordNotes, 36, 64); // C2–E4

    if (padNotes.length === 0) return;

    // Release current chord gently then play new one
    const prevNotes = [...this.currentNotes];
    const nextNotes = padNotes
      .slice(0, 4) // max 4 voices
      .map(midiToNote);

    // Probabilistic inversion: sometimes omit root for open voicing
    const voicedNotes = rng.chance(0.3) && nextNotes.length >= 3
      ? nextNotes.slice(1)
      : nextNotes;

    this.currentNotes = voicedNotes;

    if (prevNotes.length > 0) {
      this.synth.releaseAll();
    }

    // Small stagger on chord attack for natural feel
    voicedNotes.forEach((note, i) => {
      this.synth.triggerAttack(note, `+${i * 0.15}`);
    });
  }

  start(): void {
    if (this.loop) return;
    // The loop is driven externally via updateHarmony calls
  }

  stop(): void {
    this.synth.releaseAll();
    if (this.loop) {
      this.loop.stop();
      this.loop.dispose();
      this.loop = null;
    }
  }

  setGain(value: number): void {
    this.gain.gain.rampTo(value, 2);
  }

  setBrightness(brightness: number): void {
    // Shift filter cutoff with brightness
    const freq = 600 + brightness * 1600; // 600–2200 Hz
    this.filter.frequency.rampTo(freq, 4);
  }

  dispose(): void {
    this.stop();
    this.lfo.stop().dispose();
    this.reverb.dispose();
    this.filter.dispose();
    this.synth.dispose();
    this.gain.dispose();
  }
}
