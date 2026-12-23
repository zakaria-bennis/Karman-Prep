/*
 * The forest: fold after fold of wooded hills, seen from above the treetops on a flight that never ends.
 *
 * One square of land repeats for ever both ways, and the camera crosses it at a slant, so it is more than forty minutes
 * before it passes the same tree again (land.ts). Near by, every tree stands by itself (plant.ts): a picture
 * of a real crown, turned to the eye. Further off fewer and fewer do, and the ground between them wears the
 * same trees seen from above, until only that is left. What it looks like is in shader.ts.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DataTexture,
  DynamicDrawUsage,
  FloatType,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OneFactor,
  PerspectiveCamera,
  RGBAFormat,
  RawShaderMaterial,
  RedFormat,
  RepeatWrapping,
  Scene,
  Sphere,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
  ZeroFactor,
  type Texture,
  type WebGLRenderer,
} from "three";
import {
  makeRenderer,
  picture,
  placeFile,
  texture,
  type LoadPlace,
  type Place,
  type PlaceMoment,
} from "@/lib/places/kit";
import {
  AHEAD,
  GRID,
  RIGHT,
  ROUND,
  SIDE,
  flightAt,
  flightPath,
  groundAt,
  noisePicture,
  readHeights,
  wrap,
} from "./land";
import { PLOTS, plant, type Forest } from "./plant";
import { MOON_AT, HILL_VERT, SKY_FRAG, SKY_VERT, TREE_VERT, hillFrag, treeFrag } from "./shader";
import TREES from "./trees.json";

/** Metres a second. */
const PACE = 2.8;
/** Where on the way round it begins: a good first view. */
const START = ROUND - 40;
const PLOT = SIDE / PLOTS;
const WIDE = 200;
/** How finely the ground is drawn: squares along a 200 m plot, and out to how far. */
const FINE = [
  [32, 500],
  [16, 1500],
  [8, 3600],
  [4, 6000],
  [2, 10500],
] as const;

async function loadGround(): Promise<Float32Array<ArrayBuffer>> {
  const res = await fetch(placeFile("forest", "height.bin"));
  if (!res.ok || !res.body) throw new Error(`forest: ${res.status}`);
  const raw = res.body.pipeThrough(new DecompressionStream("deflate"));
  return readHeights(new Uint8Array(await new Response(raw).arrayBuffer()));
}

function dots(data: Uint8Array<ArrayBuffer>, size: number): DataTexture {
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** A plot of ground `n` squares a side, with a hem hanging from its edge that hides the joins. */
function plotGeometry(n: number, most: number): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  const w = n + 3;
  const pos = new Float32Array(w * w * 3);
  for (let j = 0, k = 0; j < w; j++)
    for (let i = 0; i < w; i++) {
      const [a, b] = [Math.min(n, Math.max(0, i - 1)), Math.min(n, Math.max(0, j - 1))];
      pos[k++] = a / n;
      pos[k++] = b / n;
      pos[k++] = i === 0 || j === 0 || i === w - 1 || j === w - 1 ? 1 : 0;
    }
  const index: number[] = [];
  for (let j = 0; j < w - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const a = j * w + i;
      index.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
    }
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(index);
  g.setAttribute("plot", new InstancedBufferAttribute(new Float32Array(most * 3), 3));
  g.instanceCount = 0;
  return g;
}

class ForestScene implements Place {
  private scene = new Scene();
  private camera = new PerspectiveCamera(44, 1, 20, 16000);
  private path: Float32Array;
  private sky: Mesh;
  private moon = new Vector3();
  private trees = new InstancedBufferGeometry();
  private spots: InstancedInterleavedBuffer;
  private looks: InstancedInterleavedBuffer;
  /** The next choice of trees, while it is being made. */
  private nextSpots: Float32Array;
  private nextLooks: Uint32Array;
  private hills: InstancedBufferGeometry[];
  /** How far along the way the trees and the ground were last gathered. */
  private gathered = Infinity;
  private uniforms;
  /** Every tree stands out to `near`; fewer and fewer do, out to `far`. */
  private near: number;
  private far: number;

  constructor(
    private renderer: WebGLRenderer,
    private ground: Float32Array<ArrayBuffer>,
    sheet: Texture,
    noise: Uint8Array<ArrayBuffer>,
    forest: Forest,
    small: boolean
  ) {
    this.forest = forest;
    this.path = flightPath(ground);
    this.near = small ? 640 : 1000;
    this.far = small ? 2300 : 3200;
    this.most = small ? 30000 : 78000;
    sheet.minFilter = LinearMipmapLinearFilter;
    const heights = new DataTexture(ground, GRID, GRID, RedFormat, FloatType);
    heights.needsUpdate = true;
    const uniforms = {
      uTime: { value: 0 },
      uDay: { value: 0 },
      uBreath: { value: 1 },
      uPx: { value: 1 },
      uCam: { value: this.camera.position },
      uMoon: { value: new Vector2() },
      uAnchor: { value: new Vector2() },
      uFar: { value: new Vector2(this.near * 0.8, this.far * 0.9) },
      uNoise: { value: dots(noise, 256) },
      uTrees: { value: sheet },
      uGround: { value: heights },
      uAbove: { value: dots(forest.fromAbove, forest.size) },
      uAbove2: { value: dots(forest.fromAbove2, forest.size) },
      uKind: {
        value: TREES.kinds.map((k) => new Vector4(k.side, k.middle, k.wide, 0)),
      },
    };
    this.uniforms = uniforms;
    const paint = (vertexShader: string, fragmentShader: string) =>
      new RawShaderMaterial({ uniforms, vertexShader, fragmentShader, glslVersion: GLSL3 });

    this.trees.setAttribute(
      "position",
      new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)
    );
    this.trees.setIndex([0, 1, 2, 0, 2, 3]);
    this.trees.boundingSphere = new Sphere();
    this.spots = new InstancedInterleavedBuffer(new Float32Array(this.most * 4), 4);
    this.looks = new InstancedInterleavedBuffer(new Uint8Array(this.most * 8), 8);
    this.spots.setUsage(DynamicDrawUsage);
    this.looks.setUsage(DynamicDrawUsage);
    this.nextSpots = new Float32Array(this.most * 4);
    this.nextLooks = new Uint32Array(this.most * 2);
    this.trees.setAttribute("spot", new InterleavedBufferAttribute(this.spots, 4, 0));
    this.trees.setAttribute("tint", new InterleavedBufferAttribute(this.looks, 4, 0, true));
    this.trees.setAttribute("more", new InterleavedBufferAttribute(this.looks, 4, 4));
    const crowns = paint(TREE_VERT, treeFrag(small));
    crowns.alphaToCoverage = !small;
    // a crown's see-through edge thins the crown, never the canvas itself
    crowns.blending = CustomBlending;
    crowns.blendSrc = OneFactor;
    crowns.blendDst = ZeroFactor;
    crowns.blendSrcAlpha = ZeroFactor;
    crowns.blendDstAlpha = OneFactor;
    const wood = new Mesh(this.trees, crowns);

    this.hills = FINE.map(([n], k) =>
      plotGeometry(small ? n / 2 : n, [60, 260, 900, 1600, 3600][k])
    );
    const cover = paint(HILL_VERT, hillFrag(small ? 7 : 10));
    const land = this.hills.map((g) => new Mesh(g, cover));

    this.sky = new Mesh(new SphereGeometry(12000, 32, 20), paint(SKY_VERT, SKY_FRAG));
    (this.sky.material as RawShaderMaterial).side = BackSide;
    (this.sky.material as RawShaderMaterial).depthWrite = false;
    [wood, ...land, this.sky].forEach((thing, k) => {
      thing.frustumCulled = false;
      thing.renderOrder = k;
      this.scene.add(thing);
    });
  }

  private work: Generator<void, void> | null = null;
  private forest: Forest;
  private most: number;

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = width < height ? 56 : 42;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.gathered = Infinity;
    this.work = null;
  }

  draw({ time, day, lean }: PlaceMoment) {
    const along = wrap(time * PACE + START, ROUND);
    const since = wrap(along - this.gathered, ROUND);
    // gathering again takes a moment, so it is shared out over the next few pictures
    if (!(since < 16)) {
      this.work = this.gather(along);
      while (!this.work.next().done);
      this.work = null;
    } else if ((this.work ??= since > 7 ? this.gather(along) : null)) {
      if (this.work.next().done) this.work = null;
    }
    const on = wrap(along - this.gathered, ROUND);
    const tall = this.camera.aspect < 1;
    const breath = (rate: number, turn = 0) => Math.sin(((time * rate) % 1) * 2 * Math.PI + turn);
    this.camera.position.set(
      6 * breath(1 / 97),
      flightAt(this.path, along) + 1.2 * breath(1 / 41, 1),
      -on
    );
    // on a tall phone the view turns a little toward the moon
    const turn = (tall ? 0.17 : 0) + 0.03 * breath(1 / 173, 2) + lean[0] * 0.02;
    const drop = (tall ? 0.2 : 0.155) + 0.006 * breath(1 / 67) + lean[1] * 0.012;
    this.camera.rotation.set(-drop, -turn, 0.004 * breath(1 / 89, 4), "YXZ");
    this.sky.position.copy(this.camera.position);
    this.camera.updateMatrixWorld();
    const at = this.moon
      .set(...MOON_AT)
      .multiplyScalar(9000)
      .add(this.camera.position);
    at.project(this.camera);
    const { width, height } = this.renderer.domElement;
    this.uniforms.uMoon.value.set(((at.x + 1) / 2) * width, ((at.y + 1) / 2) * height);
    this.uniforms.uTime.value = time;
    this.uniforms.uDay.value = day;
    this.uniforms.uBreath.value = 1 + 0.05 * breath(1 / 53);
    this.renderer.render(this.scene, this.camera);
  }

  /** Chooses the trees and the ground to draw from here, the nearest first. */
  private *gather(along: number): Generator<void, void> {
    const { forest, near, far } = this;
    const [ax, ay] = [wrap(AHEAD[0] * along, SIDE), wrap(AHEAD[1] * along, SIDE)];
    const eye = flightAt(this.path, along);
    const half = Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect);
    const turned = this.camera.aspect < 1 ? 0.17 : 0;
    // is a round thing at (right, ahead) anywhere in the picture?
    const [left, right] = [turned - half - 0.07, turned + half + 0.07];
    const inside = (r: number, a: number, wide: number) =>
      a > -wide &&
      r * Math.cos(right) - a * Math.sin(right) < wide &&
      a * Math.sin(left) - r * Math.cos(left) < wide;
    const place = (tx: number, ty: number) => {
      const [dx, dy] = [tx - ax, ty - ay];
      return [dx * RIGHT[0] + dy * RIGHT[1], dx * AHEAD[0] + dy * AHEAD[1]];
    };
    /** Does a hill stand between the eye and the top of something? */
    const hidden = (tx: number, ty: number, top: number, dist: number) => {
      for (let k = 1; k < 24; k++) {
        const s = (k / 24) ** 1.4;
        if (dist * (1 - s) < 110) break;
        const line = eye + (top - eye) * s;
        if (groundAt(this.ground, ax + (tx - ax) * s, ay + (ty - ay) * s) > line + 6) return true;
      }
      return false;
    };

    const plots: { p: number; ox: number; oy: number; ahead: number; dist: number }[] = [];
    const reach = Math.ceil(far / PLOT) + 1;
    const [ci, cj] = [Math.floor(ax / PLOT), Math.floor(ay / PLOT)];
    for (let j = cj - reach; j <= cj + reach; j++)
      for (let i = ci - reach; i <= ci + reach; i++) {
        const [tx, ty] = [(i + 0.5) * PLOT, (j + 0.5) * PLOT];
        const [r, a] = place(tx, ty);
        const dist = Math.hypot(r, a);
        if (dist > far + PLOT || !inside(r, a, PLOT * 0.8)) continue;
        const p = wrap(j, PLOTS) * PLOTS + wrap(i, PLOTS);
        if (dist > 260 && hidden(tx, ty, forest.high[p] + 28, dist)) continue;
        plots.push({
          p,
          ox: Math.floor(i / PLOTS) * SIDE,
          oy: Math.floor(j / PLOTS) * SIDE,
          ahead: a,
          dist,
        });
      }
    plots.sort((one, two) => one.ahead - two.ahead);
    yield;
    const spots = this.nextSpots;
    const looks = this.nextLooks;
    const lookFrom = new Uint32Array(forest.look.buffer);
    let n = 0;
    let rest = 6000;
    for (const { p, ox, oy, dist } of plots) {
      if (n > rest) {
        rest = n + 6000;
        yield;
      }
      const [bx, by] = [ox - ax, oy - ay];
      const all = dist < near - PLOT;
      for (let k = forest.start[p]; k < forest.start[p + 1] && n < this.most; k++) {
        const dx = forest.spot[k * 4] + bx;
        const dy = forest.spot[k * 4 + 1] + by;
        let size = forest.spot[k * 4 + 3];
        if (!all) {
          // each tree has its own distance at which it sinks into the canopy
          const rank = forest.look[k * 8 + 3] / 255;
          const last = near + (far - near) * rank * rank;
          const left = last - Math.hypot(dx, dy);
          if (left <= 0) continue;
          size *= Math.min(1, 0.45 + left / 260);
        }
        spots[n * 4] = dx * RIGHT[0] + dy * RIGHT[1];
        spots[n * 4 + 1] = forest.spot[k * 4 + 2];
        spots[n * 4 + 2] = -(dx * AHEAD[0] + dy * AHEAD[1]);
        spots[n * 4 + 3] = size;
        looks[n * 2] = lookFrom[k * 2];
        looks[n * 2 + 1] = lookFrom[k * 2 + 1];
        n++;
      }
    }
    yield;

    const counts = FINE.map(() => 0);
    const ground = FINE.map((): number[] => []);
    const farthest = FINE[FINE.length - 1][1];
    const wide = Math.ceil(farthest / WIDE);
    const [gi, gj] = [Math.floor(ax / WIDE), Math.floor(ay / WIDE)];
    for (let j = gj - wide; j <= gj + wide; j++) {
      if ((j - gj) % 24 === 0) yield;
      for (let i = gi - wide; i <= gi + wide; i++) {
        const [r, a] = place((i + 0.5) * WIDE, (j + 0.5) * WIDE);
        const dist = Math.hypot(r, a);
        if (dist > farthest || !inside(r, a, WIDE * 0.8)) continue;
        const [p, q] = [wrap(i, SIDE / WIDE) * 2, wrap(j, SIDE / WIDE) * 2];
        const top = Math.max(
          ...[0, 1, PLOTS, PLOTS + 1].map((d) => forest.high[q * PLOTS + p + d])
        );
        const [tx, ty] = [(i + 0.5) * WIDE, (j + 0.5) * WIDE];
        if (dist > 500 && hidden(tx, ty, top + 34, dist)) continue;
        const k = FINE.findIndex(([, to]) => dist <= to);
        if (counts[k] >= this.hills[k].getAttribute("plot").count) continue;
        counts[k]++;
        ground[k].push(i * WIDE, j * WIDE, WIDE);
      }
    }

    // all chosen: change over at once
    this.gathered = along;
    this.uniforms.uAnchor.value.set(ax, ay);
    (this.spots.array as Float32Array).set(spots.subarray(0, n * 4));
    new Uint32Array(this.looks.array.buffer).set(looks.subarray(0, n * 2));
    this.trees.instanceCount = n;
    for (const [buffer, each] of [
      [this.spots, 4],
      [this.looks, 8],
    ] as const) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, n * each);
      buffer.needsUpdate = true;
    }
    this.hills.forEach((g, k) => {
      g.instanceCount = counts[k];
      const plot = g.getAttribute("plot") as InstancedBufferAttribute;
      plot.array.set(ground[k]);
      plot.needsUpdate = true;
    });
    this.counted = { trees: n, triangles: 0 };
    this.counted.triangles =
      n * 2 + this.hills.reduce((s, g, k) => s + (counts[k] * (g.index?.count ?? 0)) / 3, 0);
  }

  /** What was last chosen, for the picture scripts. */
  counted = { trees: 0, triangles: 0 };

  finish() {
    this.renderer.getContext().finish();
  }

  dispose() {
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      (o.geometry as BufferGeometry).dispose();
      (o.material as RawShaderMaterial).dispose();
    });
    const { uNoise, uTrees, uGround, uAbove, uAbove2 } = this.uniforms;
    for (const t of [uNoise, uTrees, uGround, uAbove, uAbove2]) t.value.dispose();
    this.renderer.dispose();
  }
}

export const load: LoadPlace = async (canvas, small, soft) => {
  const renderer = makeRenderer(canvas, small, soft);
  const [ground, trees] = await Promise.all([
    loadGround(),
    picture(placeFile("forest", "trees.webp")),
  ]);
  const noise = noisePicture(256);
  const forest = await plant(ground, noise, 256, small ? 1024 : 2048);
  return new ForestScene(renderer, ground, texture(trees), noise, forest, small);
};
