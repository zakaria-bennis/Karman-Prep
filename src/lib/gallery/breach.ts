/*
 * What is seen on the way through the roof and nowhere else (plan.ts, landing and rising): the clouds, the round museum
 * from above, the torn edge of the hole, the pieces of the ceiling and the dust. The museum and the pieces come from
 * Blender with their light on them, and so does the way every piece falls (scripts/dev/museum/plunge.py). Clouds and dust
 * are drawn here.
 */
import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
  type IUniform,
  type Texture,
} from "three";
import { sheet, solid, track, type Solid, type Track } from "./files";
import { CLOUD_FRAG, CLOUD_VERT, DUST_FRAG, DUST_VERT } from "./paint-breach";
import { HOLE, RADIUS } from "./plan";

type Uniforms = Record<string, IUniform>;

/** One moment of the broken ceiling. */
export interface Broken {
  /** Above the roof. */
  sky: boolean;
  /** How far the pieces have come, in seconds of their film, and which film: they fall, or fly up. */
  film: number;
  up: boolean;
  /** Seconds since the blow, and since the feet touched the floor, for the dust; negative before. */
  blow: number;
  floor: number;
}

/** What the museum lends (scene.ts). */
export interface Lent {
  shared: Uniforms;
  signal: AbortSignal;
  lit: () => Uniforms;
  light: (name: string, into: Uniforms) => Promise<void>;
  stand: (s: Solid, uniforms: Uniforms, defines: Record<string, string>) => Mesh;
}

const FPS = 30;
const PUFFS = 46;

/** Soft noise that repeats, 256 points a side: the one picture all clouds and dust are made of. */
function noise(): DataTexture {
  const n = 256;
  const out = new Float32Array(n * n);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let cells = 8, high = 0.5; cells <= 128; cells *= 2, high /= 2) {
    const at = Float32Array.from({ length: cells * cells }, rand);
    const step = cells / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const [u, v] = [x * step, y * step];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [a, b] = [u - i, v - j].map((t) => t * t * (3 - 2 * t));
        const p = (k: number, l: number) => at[((j + l) % cells) * cells + ((i + k) % cells)];
        const top = p(0, 0) + (p(1, 0) - p(0, 0)) * a;
        const low = p(0, 1) + (p(1, 1) - p(0, 1)) * a;
        out[y * n + x] += high * (top + (low - top) * b);
      }
  }
  const t = new DataTexture(
    Uint8Array.from(out, (v) => v * 256),
    n,
    n,
    RedFormat
  );
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export class Breach {
  /** What is in the hall; its frame lies on the floor right below the visitor. */
  readonly group = new Group();
  /** What is above the roof. */
  readonly sky = new Group();
  private noise = noise();
  private frame = { value: 0 };
  private poses = { value: null as Texture | null };
  private under = { value: null as Texture | null };
  private grain = { value: null as Texture | null };
  private age = { value: -1 };
  private floor = { value: -1 };
  private rim: Mesh | null = null;
  private rubble: Mesh | null = null;
  private films: { fall?: Promise<Track>; burst?: Promise<Track> } = {};
  private tracks: { fall?: Track; burst?: Track } = {};
  private pieces: Promise<void> | null = null;
  private roof: Promise<void> | null = null;

  constructor(private lent: Lent) {
    this.group.visible = this.sky.visible = false;
    const cloud = (over: boolean) => {
      const g = new BufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      const m = new Mesh(
        g,
        new ShaderMaterial({
          defines: over ? { OVER: "" } : {},
          uniforms: { ...lent.shared, uNoise: { value: this.noise } },
          vertexShader: CLOUD_VERT,
          fragmentShader: CLOUD_FRAG,
          transparent: over,
          depthTest: false,
          depthWrite: false,
        })
      );
      m.frustumCulled = false;
      /* the sea of cloud behind everything, the clouds passed on the way in front of it */
      m.renderOrder = over ? 20 : -20;
      return m;
    };
    this.sky.add(cloud(false), cloud(true));
    this.group.add(this.dust());
    lent.shared.uUnder = this.under;
  }

  private dust(): Mesh {
    const g = new InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const own = Float32Array.from({ length: PUFFS * 4 }, (_, i) => {
      const x = Math.sin(i * 91.7 + 3) * 43758.5;
      return x - Math.floor(x);
    });
    g.setAttribute("own", new InstancedBufferAttribute(own, 4));
    g.instanceCount = PUFFS;
    const m = new Mesh(
      g,
      new ShaderMaterial({
        uniforms: {
          ...this.lent.shared,
          uNoise: { value: this.noise },
          uBlow: this.age,
          uFloor: this.floor,
        },
        vertexShader: DUST_VERT,
        fragmentShader: DUST_FRAG,
        transparent: true,
        depthWrite: false,
      })
    );
    m.frustumCulled = false;
    m.renderOrder = 10;
    return m;
  }

  /** The pieces and the hole they leave, with one of their two films. */
  async bring(film: "fall" | "burst") {
    const { lent } = this;
    this.pieces ??= (async () => {
      const [stays, moves] = [lent.lit(), lent.lit()];
      const [a, b, under, grain] = await Promise.all([
        solid("rim", lent.signal),
        solid("rubble", lent.signal),
        sheet("rubble-under"),
        sheet("rubble-grain"),
        lent.light("rim", stays),
        lent.light("rubble", moves),
      ]);
      this.under.value = under;
      grain.wrapS = grain.wrapT = RepeatWrapping;
      this.grain.value = grain;
      this.rim = lent.stand(a, { ...stays, uCasts: { value: 0 } }, { BREACH: "" });
      this.rubble = lent.stand(
        b,
        { ...moves, uPoses: this.poses, uFrame: this.frame, uGrain: this.grain },
        { MOVES: "", GRAIN: "" }
      );
      this.group.add(this.rim, this.rubble);
    })();
    this.films[film] ??= track(`${film}-track`, lent.signal);
    [, this.tracks[film]] = await Promise.all([this.pieces, this.films[film]]);
    this.poses.value ??= this.tracks[film]!.poses;
  }

  /** The museum from above. */
  bringRoof(): Promise<void> {
    const { lent } = this;
    this.roof ??= (async () => {
      const own = lent.lit();
      const [s] = await Promise.all([solid("roof", lent.signal), lent.light("roof", own)]);
      this.sky.add(lent.stand(s, { ...own, uCasts: { value: 0 } }, { ROOF: "" }));
    })();
    return this.roof;
  }

  /** Puts everything where it is at one moment, or away. */
  show(now: Broken | null, turn: number, out: number) {
    const { uHole, uSettled } = this.lent.shared;
    const run = now && this.tracks[now.up ? "burst" : "fall"];
    const open = !!run && now!.film > 0;
    this.sky.visible = !!now?.sky;
    this.group.visible = open;
    const r = RADIUS - out;
    const [x, z] = [Math.sin(turn) * r, -Math.cos(turn) * r];
    this.group.position.set(x, 0, z);
    this.group.rotation.y = -turn;
    uHole.value.set(x, z, open ? HOLE + 0.12 : 0, turn);
    /* the rubble's shadow on the floor comes and goes with it */
    uSettled.value = open && !now!.up ? Math.min(1, Math.max(0, (now!.film - 0.42) / 0.25)) : 0;
    if (!now || !run) return;
    if (this.rim) this.rim.visible = !now.sky;
    this.poses.value = run.poses;
    this.frame.value = Math.min(now.film * FPS, run.frames - 1.001);
    this.age.value = now.blow;
    this.floor.value = now.floor;
  }

  dispose() {
    for (const t of [
      this.noise,
      this.under.value,
      this.grain.value,
      this.tracks.fall?.poses,
      this.tracks.burst?.poses,
    ])
      t?.dispose();
    for (const g of [this.group, this.sky])
      g.traverse((m) => m instanceof Mesh && (m.geometry as BufferGeometry).dispose());
  }
}
