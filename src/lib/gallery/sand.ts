/*
 * The recall sculpture: two trays of sand, a rake that draws perfect rings, a ball that wears a path, and a leaf that
 * fans them both. How it moves, and the shapes it leaves in the sand, are scripts/dev/gallery/sand.py. The sand is
 * raised here from those height pictures: which of them a place shows depends on what has passed over it.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Points,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
  type Texture,
} from "three";
import { numbers, solid, unzip } from "./files";
import {
  Automaton,
  placed,
  read,
  unpackRun,
  type PartsRun,
  type Site,
  type Spot,
  type Uniforms,
} from "./machine";
import { GRAINS_FRAG, GRAINS_VERT, SAND_FRAG, SAND_VERT } from "./paint-sand";

export interface SandRun extends PartsRun {
  /** Where the rake and the ball set out, the sand's radius, and when the leaf starts, stops and how long it beats. */
  notes: { from: [number, number]; tray: number; gust: [number, number, number] };
}

const MESHES = ["rake", "rod", "sleeve", "ball", "leaf"] as const;

function raised(size: number, layers: Float32Array[]): Texture {
  const all = new Uint16Array(size * size * 4);
  layers.forEach((a, k) => {
    /* kept in centimeters: half numbers are finest near one */
    for (let i = 0; i < a.length; i++) all[i * 4 + k] = DataUtils.toHalfFloat(a[i] * 100);
  });
  const t = new DataTexture(all, size, size, RGBAFormat, HalfFloatType);
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export class Sand extends Automaton {
  private trays: Uniforms[] = [];
  private grains: Points | null = null;
  private pictures: Texture[] = [];

  private constructor(
    site: Site,
    protected run: SandRun
  ) {
    super(site, run, run.light.leaf);
  }

  static async load(site: Site) {
    const { signal } = site;
    const [raw, high, bed, ...solids] = await Promise.all([
      unzip("retrieval-run", signal),
      unzip("retrieval-heights", signal),
      solid("retrieval-sand", signal),
      ...MESHES.map((n) => solid(`retrieval-${n}`, signal)),
    ]);
    const run = unpackRun<SandRun>(raw);
    const it = new Sand(site, run);
    await Promise.all(MESHES.map((n, i) => it.part(n, solids[i], run.light[run.parts[n].lit])));
    const { size, maps } = numbers(high);
    it.pictures = [
      raised(size, [maps.raked, maps.blown_rings]),
      raised(size, [maps.first, maps.deep, maps.blown_path]),
    ];
    (["sand-left", "sand-right"] as const).forEach((name, k) => {
      const light = run.light[run.parts[name].lit];
      const own: Uniforms = {
        ...site.hall,
        ...it.shared,
        uTurn: { value: new Matrix3() },
        uSkyDay: { value: light.day.map((c) => new Vector3(...c)) },
        uSkyDusk: { value: light.dusk.map((c) => new Vector3(...c)) },
        uHigh: { value: it.pictures[k] },
        uTray: { value: run.notes.tray },
        uFrom: { value: run.notes.from[k] },
        uTurned: { value: 0 },
        uWind: { value: 0 },
        uTool: { value: new Vector3() },
        uPath: { value: k },
      };
      it.trays.push(own);
      it.stand(
        name,
        bed,
        [
          new ShaderMaterial({
            uniforms: own,
            vertexShader: SAND_VERT,
            fragmentShader: SAND_FRAG,
          }),
        ],
        false
      );
    });
    it.scatter(site.small ? 500 : 1100);
    it.pose(0);
    return it;
  }

  /** The grains the wind lifts. */
  private scatter(count: number) {
    const seed = new Float32Array(count * 4);
    let r = 11;
    for (let i = 0; i < seed.length; i++) {
      r = (r * 16807) % 2147483647;
      seed[i] = r / 2147483647;
    }
    const [left, right] = ["sand-left", "sand-right"].map((n) => this.run.parts[n].at[0]);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("seed", new BufferAttribute(seed, 4));
    this.grains = new Points(
      g,
      new ShaderMaterial({
        uniforms: {
          ...this.site.hall,
          uTray: { value: this.run.notes.tray },
          uApart: { value: (right - left) / 2 },
          uDrift: { value: 0 },
          uGust: { value: 0 },
          uSec: { value: 0 },
        },
        vertexShader: GRAINS_VERT,
        fragmentShader: GRAINS_FRAG,
        transparent: true,
        depthWrite: false,
      })
    );
    this.grains.frustumCulled = false;
    this.grains.renderOrder = 3;
    /* they fly where the sand lies: both trays tilt the same way */
    const [, y, z, ...q] = this.run.parts["sand-left"].at;
    this.grains.position.set((left + right) / 2, y, z);
    this.grains.quaternion.set(q[0], q[1], q[2], q[3]);
    this.group.add(this.grains);
  }

  protected pose(sec: number) {
    super.pose(sec);
    const { run, trays, grains } = this;
    if (!trays.length) return;
    const wind = read(run, "wind", sec);
    ["raked", "rolled"].forEach((name, k) => {
      const u = trays[k];
      const turned = read(run, name, sec);
      u.uTurned.value = turned;
      u.uWind.value = wind;
      const tool = u.uTool.value as Vector3;
      if (k === 0)
        tool.set(
          Math.cos(run.notes.from[0] + turned),
          Math.sin(run.notes.from[0] + turned),
          read(run, "raised", sec)
        );
      else {
        const [x, y, z] = placed(run, "ball", sec);
        const at: Spot = [x + this.group.position.x, y, z];
        tool.set(...at);
      }
    });
    if (grains) {
      const own = (grains.material as ShaderMaterial).uniforms;
      own.uDrift.value = read(run, "drift", sec);
      own.uGust.value = read(run, "gust", sec);
      own.uSec.value = sec;
      grains.visible = own.uGust.value > 0.01;
    }
  }

  dispose() {
    super.dispose();
    for (const t of this.pictures) t.dispose();
  }
}
