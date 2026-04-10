/**
 * Long-form Evolution System.
 *
 * Manages macro-level parameter changes over the course of a session to
 * prevent the static, loop-like feel that plagues simple ambient generators.
 *
 * Evolution operates on three time-scales:
 *
 * 1. **Micro** (bars): probabilistic note-level variation handled per-layer.
 * 2. **Meso** (minutes): chord changes and density fluctuations — this module.
 * 3. **Macro** (full session): slow arc of energy from sparse → build → peak
 *    → gradual wind-down, controlled by the `evolutionPhase` (0 → 1).
 *
 * The scheduler calls `tick()` on each bar and `updatePhase()` on each second.
 */

import type { SeededRng } from './seed';
import { getChordProgression } from './harmony';
import type { ScaleName } from '../types';

export interface EvolutionState {
  /** Index into the chord progression array. */
  chordIndex: number;
  /** Full chord degree array for the current chord. */
  chordDegrees: number[];
  /** Number of bars remaining before next chord change. */
  barsUntilChange: number;
  /** Slow-drifting density multiplier [0.6, 1.2]. */
  densityMultiplier: number;
  /** Slow-drifting brightness multiplier [0.8, 1.2]. */
  brightnessMultiplier: number;
  /** 0–1 macro phase of the session. */
  phase: number;
}

export class EvolutionEngine {
  private state: EvolutionState;
  private progression: number[][];
  private rng: SeededRng;

  // Smooth multiplier targets
  private targetDensityMult = 1.0;
  private targetBrightnessMult = 1.0;

  constructor(scale: ScaleName, rng: SeededRng) {
    this.rng = rng;
    this.progression = getChordProgression(scale);

    this.state = {
      chordIndex: 0,
      chordDegrees: this.progression[0],
      barsUntilChange: this.nextChordDuration(),
      densityMultiplier: 1.0,
      brightnessMultiplier: 1.0,
      phase: 0,
    };
  }

  getState(): Readonly<EvolutionState> {
    return this.state;
  }

  /** Call on each bar tick. Returns true if the chord changed this bar. */
  barTick(): boolean {
    this.state.barsUntilChange -= 1;

    // Smooth-step the multipliers toward their targets
    this.state.densityMultiplier = lerp(
      this.state.densityMultiplier,
      this.targetDensityMult,
      0.08,
    );
    this.state.brightnessMultiplier = lerp(
      this.state.brightnessMultiplier,
      this.targetBrightnessMult,
      0.06,
    );

    if (this.state.barsUntilChange <= 0) {
      this.advanceChord();
      return true;
    }
    return false;
  }

  /**
   * Update macro phase [0, 1] and trigger slow parameter drifts.
   * Should be called roughly once per second.
   */
  updatePhase(phase: number): void {
    this.state.phase = phase;

    // Energy arc: sparse start → build to 0.5 → slightly reduced at end
    const arc = Math.sin(phase * Math.PI); // 0 → 1 → 0 over session

    // Density follows the energy arc (±20% variation)
    this.targetDensityMult = 0.8 + arc * 0.4;

    // Brightness: slightly warmer at start and end, brighter in mid session
    this.targetBrightnessMult = 0.9 + arc * 0.3;

    // Occasionally drift chord progression speed
    if (this.rng.chance(0.003)) {
      // Rare slow "breath" event: jump to a resting chord
      this.state.chordIndex = 0;
      this.state.chordDegrees = this.progression[0];
      this.state.barsUntilChange = this.nextChordDuration() * 2;
    }
  }

  /** Change the scale (e.g. when user updates parameters). */
  setScale(scale: ScaleName): void {
    this.progression = getChordProgression(scale);
    this.state.chordIndex = 0;
    this.state.chordDegrees = this.progression[0];
    this.state.barsUntilChange = this.nextChordDuration();
  }

  private advanceChord(): void {
    this.state.chordIndex =
      (this.state.chordIndex + 1) % this.progression.length;
    this.state.chordDegrees = this.progression[this.state.chordIndex];
    this.state.barsUntilChange = this.nextChordDuration();

    // Occasionally mutate targets for variety
    this.targetDensityMult = 0.75 + this.rng.next() * 0.5;
    this.targetBrightnessMult = 0.85 + this.rng.next() * 0.35;
  }

  /**
   * Returns how many bars until the next chord change.
   * Longer durations at low energy, shorter at high energy.
   */
  private nextChordDuration(): number {
    // 4–12 bars, weighted toward longer holds for ambient feel
    return 4 + this.rng.nextInt(0, 9);
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
