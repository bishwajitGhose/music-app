/**
 * Central type definitions for the Focus Music engine.
 *
 * All parameter values are normalised to [0, 1] unless noted otherwise.
 * The AudioEngine maps these to musically meaningful ranges internally.
 */

// ---------------------------------------------------------------------------
// Harmony
// ---------------------------------------------------------------------------

export type NoteName =
  | 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F'
  | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B';

export type ScaleName =
  | 'major'
  | 'naturalMinor'
  | 'dorian'
  | 'phrygian'
  | 'lydian'
  | 'mixolydian'
  | 'minorPentatonic'
  | 'majorPentatonic';

// ---------------------------------------------------------------------------
// Engine parameters (all sliders map to these)
// ---------------------------------------------------------------------------

export interface EngineParams {
  /** Root note of current key. */
  key: NoteName;
  /** Scale/mode selection. */
  scale: ScaleName;
  /** Tempo in BPM (30–90 is focus-friendly range). */
  bpm: number;
  /** Overall energy / intensity [0, 1]. Raises density and dynamics. */
  energy: number;
  /** Note/event density across layers [0, 1]. */
  density: number;
  /** Amount of probabilistic variation / mutation [0, 1]. */
  variation: number;
  /** Warmth vs brightness of the mix [0, 1]. 0 = dark, 1 = bright. */
  brightness: number;
  /** Master output gain [0, 1]. */
  volume: number;
  /** Deterministic seed for reproducible sessions (integer ≥ 0). */
  seed: number;
  /** Which layers are active. */
  layers: {
    pad: boolean;
    texture: boolean;
    motif: boolean;
    sub: boolean;
    noise: boolean;
  };
}

// ---------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------

export interface Preset {
  id: string;
  label: string;
  description: string;
  params: Partial<EngineParams>;
}

// ---------------------------------------------------------------------------
// Export / recording
// ---------------------------------------------------------------------------

export type RecordingState = 'idle' | 'recording' | 'saving';

// ---------------------------------------------------------------------------
// UI state
// ---------------------------------------------------------------------------

export type TransportState = 'stopped' | 'playing' | 'paused';

export interface SessionState {
  transport: TransportState;
  elapsed: number; // seconds
  recording: RecordingState;
  evolutionPhase: number; // 0–1 over session duration
}
