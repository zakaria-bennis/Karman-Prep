/*
 * The lake: a still alpine lake under a real mountain range, seen from just above the water near one shore.
 * At night the northern lights stand behind the range and lie on the water; by day it is early morning. The
 * camera drifts along the shore for ever: the range repeats every 19.8 kilometres (a full day's drift), and the
 * boulders at its feet never do.
 *
 * Each picture is drawn in three steps: the northern lights, into two small pictures (sky.ts); what the water
 * reflects, seen from under the surface; and then the place itself.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SrcAlphaFactor,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type WebGLRenderer,
} from "three";
import { makeRenderer, type LoadPlace, type Place, type PlaceMoment } from "@/lib/places/kit";
import { loadLand, loadPaint, loadStones, loadTrees, SPAN, stretches } from "./land";
import * as paint from "./paint";
import { Boulders, fan, makeNoise, makeWaves } from "./shore";
import * as sky from "./sky";
import { WATER_VERT, waterFrag } from "./water";

/** Metres a second along the shore, and where the first picture is taken. */
const SPEED = 0.2;
const START = 12300;
const EYE = 2.7;
const RAD = Math.PI / 180;
/** What the mirror sees, from under the water: from just below level to high up. */
const MIRROR = { fov: 52, tilt: 20 };
const NEAR_TURN = 112;

const wrap = (v: number, by = 1) => ((v % by) + by) % by;
const fours = (n: number) => Array.from({ length: n }, () => new Vector4());

/** Something seen in the place itself (0), in the water (1), or in both. */
function shownIn(thing: Mesh | Points, ...layers: number[]) {
  thing.layers.disableAll();
  for (const l of layers) thing.layers.enable(l);
}

function starField(count: number): BufferGeometry {
  let seed = 5;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pos = new Float32Array(count * 3);
  const star = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const y = 0.02 + 0.85 * next();
    const a = (next() - 0.5) * 2.5;
    const s = Math.sqrt(1 - y * y);
    pos.set([s * Math.sin(a), y, -s * Math.cos(a)], i * 3);
    // a few bright ones among very many faint
    star.set([0.05 + 0.95 * Math.pow(next(), 9), next()], i * 2);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("star", new BufferAttribute(star, 2));
  return g;
}

/** The sheets of mist: how far, how high. */
const SHEETS = [
  [230, 7],
  [430, 13],
  [760, 24],
  [1200, 38],
  [1750, 60],
] as const;

function sheets(): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  // the farthest first: each lies over the one behind
  const list = SHEETS.map(([far, tall], i) => [far, tall, i]).reverse();
  g.setAttribute("sheet", new InstancedBufferAttribute(new Float32Array(list.flat()), 3));
  g.instanceCount = SHEETS.length;
  return g;
}

class Lake implements Place {
  private scene = new Scene();
  private lines = new Scene();
  private lights = new Scene();
  private camera = new PerspectiveCamera(44, 1, 0.8, 24000);
  private below = new PerspectiveCamera(MIRROR.fov, 1, 0.8, 24000);
  private boulders: Boulders;
  private land: { mesh: Mesh; x: number }[] = [];
  private linesAt = new WebGLRenderTarget(896, 64, { type: HalfFloatType, depthBuffer: false });
  private lightsAt: WebGLRenderTarget;
  private mirrorAt = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
  });
  private uniforms: Record<string, IUniform>;
  private tall = false;

  constructor(
    private renderer: WebGLRenderer,
    private small: boolean,
    data: {
      land: Awaited<ReturnType<typeof loadLand>>;
      paint: Awaited<ReturnType<typeof loadPaint>>;
      stones: Awaited<ReturnType<typeof loadStones>>;
      trees: Awaited<ReturnType<typeof loadTrees>>;
    }
  ) {
    this.lightsAt = new WebGLRenderTarget(small ? 448 : 896, small ? 128 : 192, {
      type: HalfFloatType,
      depthBuffer: false,
      minFilter: LinearMipmapLinearFilter,
      generateMipmaps: true,
    });
    const uniforms: Record<string, IUniform> = {
      uTime: { value: 0 },
      uDay: { value: 0 },
      uMirror: { value: 0 },
      uGlow: { value: 1 },
      uPx: { value: 1 },
      uFar: { value: 0 },
      uNear: { value: 0 },
      uDrift: { value: fours(4) },
      uFold: { value: fours(4) },
      uWave: { value: fours(3) },
      uPaw: { value: fours(2) },
      uMist: { value: fours(SHEETS.length) },
      uMirrorView: { value: new Matrix4() },
      uNoise: { value: makeNoise() },
      uWaves: { value: makeWaves() },
      uSlopes: { value: data.paint.slopes },
      uOpen: { value: data.paint.open },
      uStones: { value: data.stones },
      uTrees: { value: data.trees },
      uLines: { value: this.linesAt.texture },
      uAurora: { value: this.lightsAt.texture },
      uMirrored: { value: this.mirrorAt.texture },
    };
    this.uniforms = uniforms;
    const paintOf = (vertexShader: string, fragmentShader: string, more = {}) =>
      new ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...more });

    const screen = new BufferGeometry();
    screen.setAttribute(
      "position",
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
    );
    const flat = { depthTest: false, depthWrite: false };
    for (const [scene, frag] of [
      [this.lines, sky.LINES_FRAG],
      [this.lights, sky.auroraFrag(small ? 36 : 56)],
    ] as const) {
      const m = new Mesh(screen, paintOf(sky.SCREEN_VERT, frag, flat));
      m.frustumCulled = false;
      scene.add(m);
    }

    const put = (thing: Mesh | Points, order: number, ...layers: number[]) => {
      thing.renderOrder = order;
      shownIn(thing, ...layers);
      this.scene.add(thing);
      return thing;
    };
    const ground = paintOf(paint.LAND_VERT, paint.LAND_FRAG);
    const leaves = paintOf(paint.TREE_VERT, paint.TREE_FRAG, { alphaToCoverage: !small });
    for (const s of stretches(data.land, data.paint.forest, small)) {
      for (const mesh of [
        put(new Mesh(s.fine, ground), 1, 0),
        put(new Mesh(s.coarse, ground), 1, 1),
        put(new Mesh(s.trees, leaves), 0, 0, 1),
      ])
        this.land.push({ mesh: mesh as Mesh, x: s.x });
    }
    this.boulders = new Boulders(
      paintOf(paint.ROCK_VERT, paint.ROCK_FRAG),
      paintOf(paint.SHADE_VERT, paint.SHADE_FRAG, { transparent: true, depthWrite: false }),
      small
    );
    put(this.boulders.shade, 2.5, 0);
    for (const m of this.boulders.meshes) put(m, 0, 0, 1);
    const always = (thing: Mesh | Points) => {
      thing.frustumCulled = false;
      return thing;
    };
    put(
      always(
        new Mesh(fan(9000, small ? 40 : 90, 0.35), paintOf(paint.SHORE_VERT, paint.SHORE_FRAG))
      ),
      2,
      0
    );
    put(
      always(
        new Mesh(
          new SphereGeometry(1, 48, 32),
          paintOf(sky.SKY_VERT, sky.SKY_FRAG, { side: BackSide, depthWrite: false })
        )
      ),
      3,
      0,
      1
    );
    put(
      always(
        new Points(
          starField(small ? 1100 : 2600),
          paintOf(sky.STAR_VERT, sky.STAR_FRAG, {
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
          })
        )
      ),
      4,
      0,
      1
    );
    // the water keeps its own strength in alpha, and lies over what is under it
    const over = {
      transparent: true,
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor as typeof SrcAlphaFactor | typeof OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    };
    put(
      always(
        new Mesh(
          fan(9000, 24, 0.8),
          paintOf(WATER_VERT, waterFrag(small ? 5 : 8), { ...over, blendSrc: OneFactor })
        )
      ),
      5,
      0
    );
    put(
      always(
        new Mesh(
          sheets(),
          paintOf(paint.MIST_VERT, paint.MIST_FRAG, { ...over, depthWrite: false })
        )
      ),
      6,
      0,
      1
    );
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    const shape = width / height;
    this.tall = shape < 0.8;
    const half = this.tall
      ? Math.tan(29 * RAD)
      : Math.min(Math.tan(22 * RAD), Math.tan(42 * RAD) / shape);
    this.camera.fov = (2 * Math.atan(half)) / RAD;
    this.camera.aspect = shape;
    this.camera.updateProjectionMatrix();
    const up = Math.tan((MIRROR.fov / 2) * RAD);
    this.below.aspect = (half * shape * 1.22 + 0.08) / up;
    this.below.updateProjectionMatrix();
    const h = Math.round(((height * up) / half) * (this.small ? 0.5 : 0.52));
    this.mirrorAt.setSize(Math.max(8, Math.round(h * this.below.aspect)), Math.max(8, h));
    this.uniforms.uPx.value = height;
  }

  /** Everything that moves, worked out here in full numbers and handed over already wrapped, so nothing
   *  loses its fineness after hours. */
  private move(t: number, x: number) {
    const n = t + 170; // the northern lights begin on a good moment
    const u = this.uniforms;
    u.uTime.value = wrap(t, 7200 * Math.PI);
    u.uFar.value = wrap(x, SPAN);
    u.uNear.value = wrap(x, NEAR_TURN);
    u.uGlow.value = 1 + 0.12 * Math.sin(t * 0.071) + 0.08 * Math.sin(t * 0.173 + 1);
    const set = (v: Vector4, a: number, b: number, c: number, d: number) =>
      v.set(wrap(a), wrap(b), wrap(c), wrap(d));
    const { uDrift: drift, uFold: fold, uWave: wave, uPaw: paw, uMist: mist } = u;
    set(drift.value[0], t * 0.0011, t * 0.0004, 0, 0);
    set(drift.value[1], t * 0.00042, t * 0.0001, t * 0.0008, t * 0.0002);
    set(drift.value[2], t * 0.0015, -t * 0.0005, 0, 0);
    set(fold.value[0], n * 0.00055, n * 0.0004, -n * 0.0011, n * 0.0009);
    set(fold.value[1], n * 0.0009, 0, -n * 0.0021, 0);
    set(fold.value[2], n * 0.0042, 0, -n * 0.0085, 0);
    set(fold.value[3], n * 0.0016, -n * 0.0013, 0, 0);
    const layer = (
      v: Vector4,
      turn: number,
      scale: number,
      vx: number,
      vz: number,
      at: "xy" | "zw"
    ) => {
      const a = wrap(x * Math.cos(turn) * scale + t * vx);
      const b = wrap(x * Math.sin(turn) * scale + t * vz);
      if (at === "xy") v.setX(a).setY(b);
      else v.setZ(a).setW(b);
    };
    layer(wave.value[0], 0, 0.27, 0.021, 0.034, "xy");
    layer(wave.value[0], 0, 0.045, 0.006, 0.017, "zw");
    layer(wave.value[1], 0, 0.23, 0.017, -0.025, "xy");
    layer(wave.value[1], 0.7, 0.135, -0.018, 0.041, "zw");
    layer(wave.value[2], -0.5, 0.43, 0.052, 0.088, "xy");
    set(paw.value[0], (x + t * 1.1) / 900, (t * 0.35) / 420, (x + t * 1.9) / 260, (t * 0.6) / 150);
    set(paw.value[1], (x + t * 2.6) / 47, (t * 0.8) / 30, 0, 0);
    SHEETS.forEach((_, i) => {
      const go = 0.35 + 0.12 * i;
      set(
        mist.value[i],
        (x + t * go) / 900 + i * 0.37,
        (x + t * go * 1.5) / 310 + i * 0.61,
        i * 0.23 - t * 0.0006,
        t * 0.0022 + i * 0.41
      );
    });
  }

  draw({ time, day, lean }: PlaceMoment) {
    const x = START + time * SPEED;
    this.move(time, x);
    this.uniforms.uDay.value = day;
    for (const { mesh, x: at } of this.land)
      mesh.position.x = Math.round((x - at) / SPAN) * SPAN - x;
    this.boulders.follow(x);

    const y = EYE + 0.035 * Math.sin(time * 0.37) + 0.02 * Math.sin(time * 0.23) - lean[1] * 0.12;
    const tilt = (this.tall ? 7 : 5.3) + 0.12 * Math.sin(time * 0.19) - lean[1] * 0.5;
    const turn =
      (0.35 * Math.sin(time * 0.041) + 0.1 * Math.sin(time * 0.29) + lean[0] * 1.1) * RAD;
    const aim = (camera: PerspectiveCamera, high: number, up: number) => {
      camera.position.set(0, high, 0);
      const c = Math.cos(up * RAD);
      camera.up.set(0, 1, 0);
      camera.lookAt(
        this.to.set(Math.sin(turn) * c, high + Math.sin(up * RAD), -Math.cos(turn) * c)
      );
      camera.updateMatrixWorld();
    };
    aim(this.camera, y, tilt);
    aim(this.below, -y, MIRROR.tilt);
    this.uniforms.uMirrorView.value.multiplyMatrices(
      this.below.projectionMatrix,
      this.below.matrixWorldInverse
    );

    const r = this.renderer;
    if (day < 0.995) {
      r.setRenderTarget(this.linesAt);
      r.render(this.lines, this.camera);
      r.setRenderTarget(this.lightsAt);
      r.render(this.lights, this.camera);
    }
    this.uniforms.uMirror.value = 1;
    this.below.layers.set(1);
    r.setRenderTarget(this.mirrorAt);
    r.render(this.scene, this.below);
    this.uniforms.uMirror.value = 0;
    this.camera.layers.set(0);
    r.setRenderTarget(null);
    r.render(this.scene, this.camera);
  }
  private to = new Vector3();

  finish() {
    this.renderer.getContext().finish();
  }

  dispose() {
    for (const scene of [this.scene, this.lines, this.lights])
      scene.traverse((o) => {
        if (!(o instanceof Mesh || o instanceof Points)) return;
        o.geometry.dispose();
        (o.material as ShaderMaterial).dispose();
      });
    for (const t of [this.linesAt, this.lightsAt, this.mirrorAt]) t.dispose();
    for (const name of ["uNoise", "uWaves", "uSlopes", "uOpen", "uStones", "uTrees"])
      this.uniforms[name].value.dispose();
    this.renderer.dispose();
  }
}

export const load: LoadPlace = async (canvas, small, soft) => {
  const renderer = makeRenderer(canvas, small, soft);
  try {
    if (!renderer.getContext().getExtension("EXT_color_buffer_float"))
      if (!renderer.getContext().getExtension("EXT_color_buffer_half_float"))
        throw new Error("lake: this device cannot draw into fine pictures");
    const [land, colours, stones, trees] = await Promise.all([
      loadLand(),
      loadPaint(),
      loadStones(),
      loadTrees(),
    ]);
    return new Lake(renderer, small, { land, paint: colours, stones, trees });
  } catch (e) {
    renderer.dispose();
    throw e;
  }
};
