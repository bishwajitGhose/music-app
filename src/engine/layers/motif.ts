/**
 * Motif Layer — soft melodic fragments and gentle arpeggios.
 *
 * Generates scale-constrained melodic motifs with:
 *  - Phrase-based generation (4–8 note cells, then silence)
 *  - Chord-aware note selection (chord tones prioritised, passing tones optional)
 *  - Probabilistic density: at low density, long pauses between phrases
 *  - Variation parameter drives motif mutation (register shift, retrograde, inversion)
 *
 * Signal chain: synth → lowpass → delay → reverb → gain → master bus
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

export class MotifLayer {
  private synth: Tone.Synth;
  private lpFilter: Tone.Filter;
  private delay: Tone.FeedbackDelay;
  private reverb: Tone.Reverb;
  private gain: Tone.Gain;

  private noteSet: number[] = [];
  private chordNotes: number[] = [];

  // Phrase state
  private lastPhraseTime = 0; // Transport time of last phrase start

  constructor(outputNode: Tone.ToneAudioNode) {
    this.synth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: {
        attack: 0.04,
        decay: 0.2,
        sustain: 0.5,
        release: 1.5,
      },
      volume: -16,
    });

    // Warm low-pass — rolls off harsh overtones
    this.lpFilter = new Tone.Filter({
      type: 'lowpass',
      frequency: 3500,
      rolloff: -12,
    });

    // Dotted-eighth delay for musical echo that reinforces rhythm
    this.delay = new Tone.FeedbackDelay({
      delayTime: '8n.',
      feedback: 0.35,
      wet: 0.3,
    });

    this.reverb = new Tone.Reverb({ decay: 4, preDelay: 0.03, wet: 0.3 });
    this.gain = new Tone.Gain(0.7);

    this.synth.chain(this.lpFilter, this.delay, this.reverb, this.gain, outputNode);
  }

  updateHarmony(
    key: NoteName,
    scale: ScaleName,
    chordDegrees: number[],
    _rng: SeededRng,
  ): void {
    this.noteSet = buildNoteSet(key, scale, 3, 6);
    const allChordNotes = getChordNotes(chordDegrees, this.noteSet, key, scale);
    // Mid-high register: C4–G5 (MIDI 60–79)
    this.chordNotes = filterRegister(allChordNotes, 60, 79);
    if (this.chordNotes.length === 0) {
      this.chordNotes = filterRegister(this.noteSet, 60, 79);
    }
  }

  /**
   * Tick called on each beat. Decides whether to start a new phrase
   * based on density, and schedules notes within the current beat window.
   */
  tick(
    rng: SeededRng,
    density: number,
    variation: number,
    transportTime: number,
  ): void {
    if (this.chordNotes.length === 0) return;

    // Minimum silence between phrases (longer at low density)
    const minSilenceBars = 2 + Math.round((1 - density) * 6); // 2–8 bars
    const secondsPerBeat = 60 / (Tone.getTransport().bpm.value || 60);
    const minSilence = minSilenceBars * 4 * secondsPerBeat;

    if (transportTime - this.lastPhraseTime < minSilence) return;
    if (!rng.chance(density * 0.6)) return;

    this.lastPhraseTime = transportTime;
    this.generatePhrase(rng, density, variation);
  }

  private generatePhrase(rng: SeededRng, density: number, variation: number): void {
    // Phrase length: 3–7 notes
    const length = rng.nextInt(3, 7 + Math.round(variation * 2));
    // Note durations: mostly 8th and quarter notes
    const durOptions: Tone.Unit.Time[] = ['8n', '8n', '4n', '4n.', '2n'];

    let offset = 0;
    for (let i = 0; i < length; i++) {
      // Pick note: mostly chord tones, occasionally scale passing tones
      const useChordTone = rng.chance(0.72 - variation * 0.2);
      const pool = useChordTone ? this.chordNotes : this.noteSet.filter(
        (n) => n >= 60 && n <= 79,
      );

      if (pool.length === 0) continue;

      // Variation: occasional register jump
      let candidates = [...pool];
      if (variation > 0.5 && rng.chance(0.25)) {
        const shift = rng.chance(0.5) ? 12 : -12;
        candidates = this.noteSet
          .filter((n) => n >= 48 && n <= 84)
          .map((n) => n + shift)
          .filter((n) => n >= 36 && n <= 96);
      }

      const midiNote = rng.pick(candidates);
      const note = midiToNote(midiNote);

      // Duration with variation-driven mutation
      const durIdx = rng.nextInt(0, durOptions.length);
      const dur = durOptions[durIdx];
      const durSec = Tone.Time(dur).toSeconds();

      this.synth.triggerAttackRelease(note, dur, `+${offset}`);

      // Occasional rest (silence) between notes
      const restChance = (1 - density) * 0.4;
      const rest = rng.chance(restChance) ? durSec * rng.next() : 0;
      offset += durSec + rest;
    }
  }

  setGain(value: number): void {
    this.gain.gain.rampTo(value, 2);
  }

  setFilterFreq(freq: number): void {
    this.lpFilter.frequency.rampTo(freq, 3);
  }

  stop(): void {
    this.synth.triggerRelease();
  }

  dispose(): void {
    this.stop();
    this.delay.dispose();
    this.reverb.dispose();
    this.lpFilter.dispose();
    this.synth.dispose();
    this.gain.dispose();
  }
}
