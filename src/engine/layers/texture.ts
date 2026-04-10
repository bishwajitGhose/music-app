/**
 * Texture Layer — high-register harmonic shimmer.
 *
 * Creates a soft upper-frequency texture that complements the pad.
 * Uses a PolySynth with triangle oscillators — pure, airy, non-fatiguing.
 *
 * Notes are triggered probabilistically on beat subdivisions, staying within
 * the current chord voicing in the C4–C6 register.
 *
 * Signal chain: synth → highpass → tremolo → reverb → gain → master bus
 */

import * as Tone from 'tone';
import {
  buildNoteSet,
  getChordNotes,
  filterRegister,
  midiToNote,
} from '../harmony';
import type { NoteName, ScaleName } from '../../types';
import type { SeededRng } from '../seed';

export class TextureLayer {
  private synth: Tone.PolySynth;
  private hpFilter: Tone.Filter;
  private tremolo: Tone.Tremolo;
  private reverb: Tone.Reverb;
  private gain: Tone.Gain;
  private loop: Tone.Loop | null = null;

  private noteSet: number[] = [];
  private chordNotes: number[] = [];

  constructor(outputNode: Tone.ToneAudioNode) {
    this.synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: {
        attack: 0.5,
        decay: 0.3,
        sustain: 0.6,
        release: 3.0,
      },
      volume: -18,
    });

    // High-pass to keep texture airy and out of pad territory
    this.hpFilter = new Tone.Filter({
      type: 'highpass',
      frequency: 400,
      rolloff: -12,
    });

    // Slow tremolo for natural amplitude flutter
    this.tremolo = new Tone.Tremolo({
      frequency: 0.08,
      depth: 0.15,
      wet: 0.5,
    });
    this.tremolo.start();

    this.reverb = new Tone.Reverb({ decay: 6, preDelay: 0.05, wet: 0.45 });
    this.gain = new Tone.Gain(0.6);

    this.synth.chain(this.hpFilter, this.tremolo, this.reverb, this.gain, outputNode);
  }

  updateHarmony(
    key: NoteName,
    scale: ScaleName,
    chordDegrees: number[],
    _rng: SeededRng,
  ): void {
    this.noteSet = buildNoteSet(key, scale, 3, 6);
    const allChordNotes = getChordNotes(chordDegrees, this.noteSet, key, scale);
    // Focus on upper register: C4–C6 (MIDI 60–84)
    this.chordNotes = filterRegister(allChordNotes, 60, 84);
  }

  /**
   * Tick called every bar from the scheduler.
   * Stochastically trigger a small cluster of upper notes.
   */
  tick(rng: SeededRng, density: number): void {
    if (this.chordNotes.length === 0) return;

    // Number of simultaneous notes scales with density
    const maxNotes = 1 + Math.round(density * 2); // 1–3

    const noteCount = rng.chance(density * 0.8) ? rng.nextInt(1, maxNotes + 1) : 0;
    if (noteCount === 0) return;

    const available = [...this.chordNotes];
    rng.shuffle(available);
    const chosen = available.slice(0, noteCount).map(midiToNote);

    // Duration: short to medium (4 beats typical)
    const dur = `${rng.nextInt(2, 6)}n`;

    chosen.forEach((note, i) => {
      this.synth.triggerAttackRelease(note, dur, `+${i * 0.08}`);
    });
  }

  setGain(value: number): void {
    this.gain.gain.rampTo(value, 2);
  }

  setBrightness(brightness: number): void {
    // Lower hp cutoff when dark (let more through), raise when bright
    const freq = 200 + (1 - brightness) * 400; // 200–600 Hz
    this.hpFilter.frequency.rampTo(freq, 4);
  }

  stop(): void {
    if (this.loop) {
      this.loop.stop();
      this.loop.dispose();
      this.loop = null;
    }
    this.synth.releaseAll();
  }

  dispose(): void {
    this.stop();
    this.tremolo.stop().dispose();
    this.reverb.dispose();
    this.hpFilter.dispose();
    this.synth.dispose();
    this.gain.dispose();
  }
}
