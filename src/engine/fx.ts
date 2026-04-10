/**
 * FX Chain module.
 *
 * The master bus runs:
 *   Reverb → Chorus → EQ3 → Compressor → Limiter → Destination
 *
 * Design goals:
 *  - Stereo width from subtle chorus
 *  - Warmth from gentle low-mid boost and high roll-off
 *  - Headroom from transparent compression + soft limiting
 *  - Long reverb tail gives depth without muddiness (pre-delay separates source)
 *
 * Each synthesis layer builds its own internal EQ/filter/reverb chain and
 * connects directly to the master bus inputNode.
 */

import * as Tone from 'tone';

// ---------------------------------------------------------------------------
// Master bus
// ---------------------------------------------------------------------------

export interface MasterBus {
  reverb: Tone.Reverb;
  chorus: Tone.Chorus;
  eq: Tone.EQ3;
  compressor: Tone.Compressor;
  limiter: Tone.Limiter;
}

/**
 * Build the master bus chain and connect it to Tone.Destination.
 *
 * All layers should connect their output to the returned `inputNode`.
 * The returned `inputNode` is the entry point of the master bus.
 */
export function buildMasterBus(): { bus: MasterBus; inputNode: Tone.Gain } {
  const inputNode = new Tone.Gain(0.85); // master fader (headroom margin)

  // Long plate reverb — glues layers together
  const reverb = new Tone.Reverb({
    decay: 6,
    preDelay: 0.08,
    wet: 0.28,
  });

  // Very subtle chorus for stereo width (slow, shallow)
  const chorus = new Tone.Chorus({
    frequency: 0.15,
    delayTime: 3.5,
    depth: 0.25,
    wet: 0.4,
  });
  chorus.start();

  // Master EQ: gentle low-end warmth, subtle high-end air
  const eq = new Tone.EQ3({
    low: 1.5,
    mid: 0,
    high: -1,
    lowFrequency: 250,
    highFrequency: 3500,
  });

  // Transparent bus compressor (2:1, slow attack to preserve transients)
  const compressor = new Tone.Compressor({
    ratio: 2,
    threshold: -18,
    attack: 0.08,
    release: 0.25,
    knee: 6,
  });

  // Soft brickwall limiter — prevents any clip
  const limiter = new Tone.Limiter(-0.5);

  // Chain: input → reverb → chorus → eq → compressor → limiter → destination
  inputNode.chain(reverb, chorus, eq, compressor, limiter, Tone.getDestination());

  return {
    bus: { reverb, chorus, eq, compressor, limiter },
    inputNode,
  };
}

/**
 * Update master bus parameters based on brightness [0,1].
 * brightness 0 = dark/warm, 1 = bright/airy.
 */
export function applyBrightness(bus: MasterBus, brightness: number): void {
  // Tilt EQ: more high when bright, more low when dark
  bus.eq.high.rampTo(-3 + brightness * 5, 4);  // -3dB → +2dB
  bus.eq.low.rampTo(3 - brightness * 3, 4);    //  3dB → 0dB
  // Reverb wet: darker mix = slightly more reverb for density
  bus.reverb.wet.rampTo(0.22 + (1 - brightness) * 0.12, 4);
}
