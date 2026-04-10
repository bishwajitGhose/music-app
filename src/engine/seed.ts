/**
 * Seeded pseudo-random number generator — mulberry32 algorithm.
 *
 * Using a PRNG seeded with a user-supplied value ensures that sessions are
 * reproducible: the same seed + same parameters always generate the same
 * evolving musical texture.
 *
 * All probabilistic decisions in the engine (note selection, event density,
 * parameter drift) draw from this single PRNG so the seed fully captures the
 * session.
 */

export class SeededRng {
  private state: number;

  constructor(seed: number) {
    // Ensure non-zero state
    this.state = (seed >>> 0) || 0x12345678;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    this.state |= 0;
    this.state = this.state + 0x6d2b79f5 | 0;
    let z = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    z = z + Math.imul(z ^ (z >>> 7), 61 | z) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns an integer in [lo, hi) (exclusive upper bound). */
  nextInt(lo: number, hi: number): number {
    return lo + Math.floor(this.next() * (hi - lo));
  }

  /** Picks a random element from an array. */
  pick<T>(arr: T[]): T {
    return arr[this.nextInt(0, arr.length)];
  }

  /** Returns true with the given probability [0, 1]. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Shuffles an array in-place using Fisher-Yates. */
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /** Re-seed (e.g. at the start of a new evolution phase). */
  reseed(seed: number): void {
    this.state = (seed >>> 0) || 0x12345678;
  }
}
