// The figures sand makes on a humming plate (Ernst Chladni, 1787). A plate rings in waves that cross it many ways at
// once; sand jumps off every part that shakes and comes to rest on the lines that stay still. A figure here is a list
// of such waves: as many ways as it has petals, and one or two lengths.

interface Tone {
  /** How loud it rings. */
  loud: number;
  /** How short its waves are: turns of the wave for each unit of the plate. */
  short: number;
  /** How many ways it crosses the plate, and how far the first is turned. */
  ways: number;
  turn: number;
  /** How much its loudness swells and falls as time goes, so the figure keeps passing into its neighbors. */
  swell: number;
}

interface Figure {
  /** How near exam day is when the plate rings this one alone. */
  near: number;
  tones: readonly Tone[];
}

const tone = (loud: number, short: number, ways: number, turn = 0, swell = 0): Tone => ({
  loud,
  short,
  ways,
  turn,
  swell,
});

const FIGURES: readonly Figure[] = [
  { near: 0.14, tones: [tone(1, 3.7, 4), tone(0.42, 2.1, 6, 0, 0.3)] },
  { near: 0.43, tones: [tone(1, 6, 4), tone(0.8, 3.2, 4, 0.3927, 0.28)] },
  { near: 0.71, tones: [tone(1, 7.6, 5), tone(0.8, 4.6, 5, 0.314, 0.25)] },
  {
    near: 1,
    tones: [tone(1, 9.8, 6), tone(-0.8, 5.1, 6, 0.2618, 0.2), tone(0.3, 2.6, 6, 0, 0.5)],
  },
];

export const WAVES = 34;

/** The waves of this moment: for each its way over the plate (two numbers) and its loudness. A `scale` under 1 draws
 *  the figure larger. */
export function wavesAt(t: number, near: number, scale: number, out: Float32Array) {
  out.fill(0);
  let i = 0;
  FIGURES.forEach((figure, k) => {
    const before = FIGURES[k - 1]?.near ?? -9;
    const after = FIGURES[k + 1]?.near ?? 9;
    const side =
      near < figure.near
        ? (near - before) / (figure.near - before)
        : (after - near) / (after - figure.near);
    const part = near < FIGURES[0].near && k === 0 ? 1 : Math.min(1, Math.max(0, side));
    if (part === 0) return;
    figure.tones.forEach((one, n) => {
      const loud = one.loud * (1 + one.swell * Math.sin(t * 0.17 + n * 1.9 + k)) * part;
      // the whole figure turns, too slowly to see it go
      const turn = one.turn + 0.05 * Math.sin(t * 0.041 + k);
      for (let j = 0; j < one.ways && i < WAVES; j++, i++) {
        const a = (Math.PI * j) / one.ways + turn;
        const short = one.short * scale;
        out.set([short * Math.cos(a), short * Math.sin(a), loud / one.ways, 0], i * 4);
      }
    });
  });
}
