/**
 * Noise Bed Layer — atmospheric texture / room noise.
 *
 * A very quiet pink noise source filtered to a narrow band between 200 Hz
 * and 3 kHz. At the default gain (-30 dB) it is barely perceptible but adds
 * "air" and masks digital silence, which helps long-session listening comfort.
 *
 * The noise is amplitude-modulated by a very slow LFO (≈ 0.02 Hz) to give
 * a natural "breathing" quality.
 *
 * Signal chain: noise → bandpass → gain (LFO) → master bus
 */

import * as Tone from 'tone';

export class NoiseLayer {
  private noise: Tone.Noise;
  private filter: Tone.Filter;
  private lfo: Tone.LFO;
  private gain: Tone.Gain;

  constructor(outputNode: Tone.ToneAudioNode) {
    // Pink noise has a natural 1/f spectral profile that is perceptually
    // flatter than white noise — much less fatiguing for long sessions.
    this.noise = new Tone.Noise({ type: 'pink', volume: -38 });

    // Band-pass around 800 Hz — present but not intrusive
    this.filter = new Tone.Filter({
      type: 'bandpass',
      frequency: 800,
      Q: 0.4,
      rolloff: -12,
    });

    // Slow amplitude modulation for breathing feel
    this.gain = new Tone.Gain(0.4);
    this.lfo = new Tone.LFO({
      type: 'sine',
      frequency: 0.02,
      min: 0.25,
      max: 0.55,
    });
    this.lfo.connect(this.gain.gain);
    this.lfo.start();

    this.noise.chain(this.filter, this.gain, outputNode);
  }

  start(): void {
    this.noise.start();
  }

  stop(): void {
    this.noise.stop();
  }

  setGain(value: number): void {
    this.lfo.min = value * 0.25;
    this.lfo.max = value * 0.55;
    this.gain.gain.rampTo(value * 0.4, 2);
  }

  dispose(): void {
    this.stop();
    this.lfo.stop().dispose();
    this.filter.dispose();
    this.noise.dispose();
    this.gain.dispose();
  }
}
