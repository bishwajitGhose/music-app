/**
 * AudioEngine — central orchestrator for the Focus Music generative engine.
 *
 * Responsibilities:
 *  - Initialise and connect all synthesis layers and the master bus FX chain
 *  - Drive the Tone.js Transport clock for stable, low-jitter scheduling
 *  - Dispatch bar/beat ticks to each layer
 *  - Apply EngineParams changes in real-time with smooth automation
 *  - Manage the EvolutionEngine for long-form session variation
 *  - Expose a clean API to the React UI
 *
 * Typical call sequence:
 *   engine.init()          // one-time: creates audio graph
 *   engine.applyParams()   // load initial params / preset
 *   engine.start()         // begin playback
 *   ...
 *   engine.stop()
 *   engine.dispose()       // clean up audio nodes
 */

import * as Tone from 'tone';
import { buildMasterBus, applyBrightness } from './fx';
import { PadLayer } from './layers/pad';
import { TextureLayer } from './layers/texture';
import { MotifLayer } from './layers/motif';
import { SubLayer } from './layers/sub';
import { NoiseLayer } from './layers/noise';
import { EvolutionEngine } from './evolution';
import { SeededRng } from './seed';
import type { EngineParams } from '../types';

export { buildMasterBus };

export class AudioEngine {
  private initialized = false;

  // Master bus
  private masterInputNode!: Tone.Gain;
  private masterBus!: ReturnType<typeof buildMasterBus>['bus'];

  // Layers
  private pad!: PadLayer;
  private texture!: TextureLayer;
  private motif!: MotifLayer;
  private sub!: SubLayer;
  private noise!: NoiseLayer;

  // Evolution & RNG
  private evolution!: EvolutionEngine;
  private rng!: SeededRng;

  // State
  private params!: EngineParams;
  private barCounter = 0;
  private sessionStartTime = 0;
  private sessionDuration = 90 * 60; // seconds

  // Scheduler handles (kept so we can dispose them)
  private barLoop!: Tone.Loop;
  private phaseInterval: ReturnType<typeof setInterval> | null = null;

  // Callbacks for UI updates
  onElapsedUpdate?: (seconds: number) => void;
  onPhaseUpdate?: (phase: number) => void;

  // -----------------------------------------------------------------------
  // Lifecycle
  // -----------------------------------------------------------------------

  async init(): Promise<void> {
    if (this.initialized) return;

    // Start Tone.js audio context (requires user gesture on first call)
    await Tone.start();
    Tone.getContext().lookAhead = 0.1; // 100ms lookahead for stable scheduling

    // Master bus
    const { bus, inputNode } = buildMasterBus();
    this.masterBus = bus;
    this.masterInputNode = inputNode;

    // Layers — all connect to master bus input
    this.pad = new PadLayer(this.masterInputNode);
    this.texture = new TextureLayer(this.masterInputNode);
    this.motif = new MotifLayer(this.masterInputNode);
    this.sub = new SubLayer(this.masterInputNode);
    this.noise = new NoiseLayer(this.masterInputNode);

    // Start noise immediately (it's a constant atmospheric bed)
    this.noise.start();

    // Bar-level scheduler loop — fires on every downbeat
    this.barLoop = new Tone.Loop((time) => {
      void time; // Tone.js passes context time; we use Transport position
      this.onBar();
    }, '1m');

    this.initialized = true;
  }

  /**
   * Apply a full set of engine parameters. Safe to call while playing.
   * Smoothly ramps time-varying parameters; immediate for structural changes.
   */
  applyParams(params: EngineParams): void {
    this.params = { ...params };

    if (!this.initialized) return;

    const transport = Tone.getTransport();
    transport.bpm.rampTo(params.bpm, 4);

    // Master volume
    this.masterInputNode.gain.rampTo(params.volume * 0.9, 2);

    // Brightness → master bus EQ + per-layer filter shift
    applyBrightness(this.masterBus, params.brightness);
    this.pad.setBrightness(params.brightness);
    this.texture.setBrightness(params.brightness);

    // Layer gains — scaled by energy and individual enable flags
    const e = params.energy;
    const { layers } = params;
    this.pad.setGain(layers.pad ? 0.7 + e * 0.3 : 0);
    this.texture.setGain(layers.texture ? 0.4 + e * 0.2 : 0);
    this.motif.setGain(layers.motif ? 0.5 + e * 0.25 : 0);
    this.sub.setGain(layers.sub ? 0.6 + e * 0.2 : 0);
    this.noise.setGain(layers.noise ? 0.4 + e * 0.1 : 0);

    // Update evolution engine scale
    if (this.evolution) {
      this.evolution.setScale(params.scale);
    }

    // Re-seed RNG if seed changed
    if (this.rng) {
      this.rng.reseed(params.seed);
    }
  }

  async start(): Promise<void> {
    if (!this.initialized) await this.init();

    const transport = Tone.getTransport();
    if (transport.state === 'started') return;

    // Initialise RNG and evolution
    this.rng = new SeededRng(this.params?.seed ?? Date.now());
    this.evolution = new EvolutionEngine(this.params?.scale ?? 'dorian', this.rng);

    // Set initial BPM
    transport.bpm.value = this.params?.bpm ?? 60;

    // Push first chord to all layers
    this.pushHarmonyUpdate();

    this.sessionStartTime = Date.now();
    this.barCounter = 0;

    this.barLoop.start(0);
    transport.start();

    // Phase update interval (every 1 second wall-clock)
    this.phaseInterval = setInterval(() => {
      const elapsed = (Date.now() - this.sessionStartTime) / 1000;
      const phase = Math.min(elapsed / this.sessionDuration, 1);
      this.evolution.updatePhase(phase);
      this.onElapsedUpdate?.(elapsed);
      this.onPhaseUpdate?.(phase);
    }, 1000);
  }

  pause(): void {
    Tone.getTransport().pause();
    if (this.phaseInterval) clearInterval(this.phaseInterval);
  }

  resume(): void {
    Tone.getTransport().start();
    this.phaseInterval = setInterval(() => {
      const elapsed = (Date.now() - this.sessionStartTime) / 1000;
      const phase = Math.min(elapsed / this.sessionDuration, 1);
      this.evolution.updatePhase(phase);
      this.onElapsedUpdate?.(elapsed);
      this.onPhaseUpdate?.(phase);
    }, 1000);
  }

  stop(): void {
    const transport = Tone.getTransport();
    transport.stop();
    transport.cancel();
    this.barLoop.stop();

    if (this.phaseInterval) {
      clearInterval(this.phaseInterval);
      this.phaseInterval = null;
    }

    this.pad.stop();
    this.texture.stop();
    this.motif.stop();
    this.sub.stop();
    this.barCounter = 0;
  }

  dispose(): void {
    this.stop();
    this.noise.dispose();
    this.motif.dispose();
    this.texture.dispose();
    this.pad.dispose();
    this.sub.dispose();
    this.barLoop.dispose();
    this.masterBus.reverb.dispose();
    this.masterBus.chorus.dispose();
    this.masterBus.eq.dispose();
    this.masterBus.compressor.dispose();
    this.masterBus.limiter.dispose();
    this.masterInputNode.dispose();
    this.initialized = false;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  getTransportState(): Tone.PlaybackState {
    return Tone.getTransport().state;
  }

  // -----------------------------------------------------------------------
  // Internal scheduling
  // -----------------------------------------------------------------------

  private onBar(): void {
    this.barCounter += 1;
    const evState = this.evolution.barTick();
    const transportSeconds = Tone.getTransport().seconds;

    // Re-push harmony if chord changed
    if (evState) {
      this.pushHarmonyUpdate();
    }

    // Texture tick: every bar
    const density = this.params?.density ?? 0.5;
    const variation = this.params?.variation ?? 0.4;
    const evoState = this.evolution.getState();
    const effectiveDensity = Math.min(1, density * evoState.densityMultiplier);

    this.texture.tick(this.rng, effectiveDensity);
    this.motif.tick(this.rng, effectiveDensity, variation, transportSeconds);
  }

  private pushHarmonyUpdate(): void {
    const { key, scale } = this.params ?? { key: 'A', scale: 'dorian' };
    const chordDegrees = this.evolution.getState().chordDegrees;

    this.pad.updateHarmony(key, scale, chordDegrees, this.rng);
    this.texture.updateHarmony(key, scale, chordDegrees, this.rng);
    this.motif.updateHarmony(key, scale, chordDegrees, this.rng);
    this.sub.updateHarmony(key, scale, chordDegrees, this.rng);
  }
}
