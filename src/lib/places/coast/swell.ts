/*
 * The small waves of the coast's sea: a square of open water, worked out afresh for every picture from the
 * way real waves of each length travel (each at its own speed), so it never repeats in time. The long swell
 * that breaks on the rocks is separate (sea.ts), because it has to know where the shore is.
 */
import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from "three";

const N = 128;
const BITS = 7;

/** Turns `lines` rows of N complex numbers from waves into heights, in place. */
function transform(re: Float32Array, im: Float32Array, stride: number, step: number) {
  for (let line = 0; line < N; line++) {
    const o = line * stride;
    for (let i = 0; i < N; i++) {
      const j = FLIP[i];
      if (j <= i) continue;
      const a = o + i * step;
      const b = o + j * step;
      const r = re[a];
      const m = im[a];
      re[a] = re[b];
      im[a] = im[b];
      re[b] = r;
      im[b] = m;
    }
    for (let len = 2; len <= N; len <<= 1) {
      const half = len >> 1;
      const jump = N / len;
      for (let k = 0; k < half; k++) {
        const wr = COS[k * jump];
        const wi = SIN[k * jump];
        for (let i = k; i < N; i += len) {
          const a = o + i * step;
          const b = a + half * step;
          const r = re[b] * wr - im[b] * wi;
          const m = re[b] * wi + im[b] * wr;
          re[b] = re[a] - r;
          im[b] = im[a] - m;
          re[a] += r;
          im[a] += m;
        }
      }
    }
  }
}

const FLIP = Uint8Array.from({ length: N }, (_, i) => {
  let r = 0;
  for (let b = 0; b < BITS; b++) r |= ((i >> b) & 1) << (BITS - 1 - b);
  return r;
});
const COS = Float32Array.from({ length: N }, (_, i) => Math.cos((2 * Math.PI * i) / N));
const SIN = Float32Array.from({ length: N }, (_, i) => Math.sin((2 * Math.PI * i) / N));

export class SmallWaves {
  readonly texture: DataTexture;
  private data = new Uint16Array(N * N * 4);
  private grids = Array.from({ length: 4 }, () => new Float32Array(N * N));
  private kx = new Float32Array(N * N);
  private kz = new Float32Array(N * N);
  private speed = new Float64Array(N * N);
  private h0 = new Float32Array(N * N * 2);

  /** `side`: metres across. `toward`: the way the wind blows, x and z. */
  constructor(side: number, toward: [number, number], steepness: number) {
    let seed = 41;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let slopes = 0;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const at = j * N + i;
        const kx = ((i < N / 2 ? i : i - N) * 2 * Math.PI) / side;
        const kz = ((j < N / 2 ? j : j - N) * 2 * Math.PI) / side;
        const k = Math.hypot(kx, kz);
        const size = Math.sqrt(-2 * Math.log(next() + 1e-9));
        const turn = next() * 2 * Math.PI;
        if (k === 0 || i === N / 2 || j === N / 2) continue;
        this.kx[at] = kx;
        this.kz[at] = kz;
        this.speed[at] = Math.sqrt(9.81 * k);
        const along = (kx * toward[0] + kz * toward[1]) / k;
        // wind waves about 30 metres long at most, spread wide, a little of them running back
        const peak = (2 * Math.PI) / 30;
        const power = Math.exp(-1.25 * (peak / k) ** 2) / k ** 3.7;
        const spread = along > 0 ? 0.12 + along * along : 0.12 * (1 - along * along) + 0.02;
        const a = Math.sqrt(power * spread) * size;
        this.h0[at * 2] = a * Math.cos(turn);
        this.h0[at * 2 + 1] = a * Math.sin(turn);
        slopes += 2 * a * a * k * k;
      }
    const scale = steepness / Math.sqrt(slopes);
    for (let i = 0; i < this.h0.length; i++) this.h0[i] *= scale;
    const t = new DataTexture(this.data, N, N, RGBAFormat, HalfFloatType);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    this.texture = t;
  }

  /** Red: height. Green: how pinched the crest is. Blue and alpha: the slope along x and z. */
  update(time: number) {
    const [ar, ai, br, bi] = this.grids;
    const { h0, kx, kz, speed } = this;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const at = j * N + i;
        const op = ((N - j) % N) * N + ((N - i) % N);
        const c = Math.cos(speed[at] * time);
        const s = -Math.sin(speed[at] * time);
        const hr = (h0[at * 2] + h0[op * 2]) * c - (h0[at * 2 + 1] + h0[op * 2 + 1]) * s;
        const hi = (h0[at * 2] - h0[op * 2]) * s + (h0[at * 2 + 1] - h0[op * 2 + 1]) * c;
        const k = Math.hypot(kx[at], kz[at]);
        // two real fields in one complex one: height and pinch, then the two slopes
        ar[at] = hr - hi * k;
        ai[at] = hi + hr * k;
        br[at] = -hi * kx[at] - hr * kz[at];
        bi[at] = hr * kx[at] - hi * kz[at];
      }
    transform(ar, ai, N, 1);
    transform(ar, ai, 1, N);
    transform(br, bi, N, 1);
    transform(br, bi, 1, N);
    const { data } = this;
    for (let i = 0, k = 0; i < N * N; i++) {
      data[k++] = DataUtils.toHalfFloat(ar[i]);
      data[k++] = DataUtils.toHalfFloat(ai[i]);
      data[k++] = DataUtils.toHalfFloat(br[i]);
      data[k++] = DataUtils.toHalfFloat(bi[i]);
    }
    this.texture.needsUpdate = true;
  }
}
