/*
 * The lake at the foot of every marketing page (founder, 2026-12-24, out of eight filmed ideas): the camera comes
 * down to a half-frozen lake, Karman's name rises out of the water in solid letters, and the water answers the
 * pointer. Its numbers are in shape.ts, how it is painted in paint.ts, the letters in letters.ts; scene.ts puts it
 * in the valley and engine.ts decides when it shows.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DataUtils,
  DoubleSide,
  FloatType,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type Object3D,
  type WebGLRenderer,
} from "three";
import type { Heights } from "../land";
import { LEVEL } from "../shader";
import { WORD, makeWord, type Word } from "./letters";
import {
  FLAT_VERT,
  ICE_VERT,
  PIECE_VERT,
  SCREEN_VERT,
  TOUCHES,
  iceFrag,
  pieceFrag,
  waterFrag,
  waveFrag,
} from "./paint";
import {
  EYE,
  ICE,
  WAVES,
  WORD_AT,
  breakOff,
  byWord,
  clamp,
  makeIce,
  spotAt,
  type Ice,
  type Piece,
  type Spot,
} from "./shape";

/** What the valley lends the lake. */
export interface Valley {
  renderer: WebGLRenderer;
  scene: Scene;
  uniforms: Record<string, IUniform>;
  heights: Heights;
  /** The sky: it goes where the eye goes. */
  dome: Object3D;
  /** The falling snow: not in the reflection. */
  snow: Object3D;
  small: boolean;
}

/** One moment of the lake. */
export interface LakeMoment {
  /** Seconds, for what drifts, and since the last picture. 0 since the last: nothing moves. */
  time: number;
  dt: number;
  /** True while the letters stand in the water; false sends them back under. */
  up: boolean;
  /** The pointer on the canvas, -1 to 1 each way with up as 1, or null when nothing points. */
  pointer: { x: number; y: number } | null;
  /** The canvas in the page's own pixels. */
  view: { w: number; h: number };
}

/** The word's width in the valley's units, and the most of the screen it may take. */
const WORD_WIDE = 3.2 * (WORD.width / 656);
const WORD_SHARE = 0.88;
/** The letters come up one after another: seconds between two, and for one. */
const NEXT = 0.13;
const RISE = 1.65;
const RISEN = NEXT * 5 + RISE;
/** The waves take this many steps a second, whatever the screen does. */
const WAVE_HZ = 120;

/** How much loose ice there is. On a phone the footer's last words stand higher over the water, and less of it is seen
 *  to the sides. */
export const PIECES = {
  small: { plates: 11, crumbs: 40, near: 4.25, wide: 0.27 },
  large: { plates: 20, crumbs: 80, near: 3.4, wide: 0.6 },
};

interface Floe extends Piece {
  hx: number;
  hz: number;
  vx: number;
  vz: number;
  turn: number;
  spin: number;
}

/** Stops for breath every few milliseconds, so the page can answer while the ice is worked out. */
function breaths() {
  let from = performance.now();
  return () => {
    if (performance.now() - from < 7) return;
    return new Promise<void>((go) =>
      setTimeout(() => {
        from = performance.now();
        go();
      })
    );
  };
}

/** The shelf's mesh: only the squares near the ice. */
function iceMesh(ice: Ice, spot: Spot, cols: number, rows: number): BufferGeometry {
  const pos: number[] = [];
  const index: number[] = [];
  const ids = new Int32Array((cols + 1) * (rows + 1)).fill(-1);
  const x = (i: number) => spot.x - ICE.w / 2 + 0.05 + (i / cols) * (ICE.w - 0.1);
  const z = (j: number) => spot.z + ICE.back - 0.05 - (j / rows) * (ICE.d - 0.1);
  const point = (i: number, j: number) => {
    const k = j * (cols + 1) + i;
    if (ids[k] < 0) {
      ids[k] = pos.length / 3;
      pos.push(x(i), 0, z(j));
    }
    return ids[k];
  };
  /* well up the bank the land covers it */
  const near = (i: number, j: number) => ice.at(x(i), z(j)) > -0.05;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      if (!near(i, j) && !near(i + 1, j) && !near(i, j + 1) && !near(i + 1, j + 1)) continue;
      const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i, j + 1), point(i + 1, j + 1)];
      index.push(a, b, d, a, d, c);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  return g;
}

/** How high every piece stands out of the water, and how far it goes on below it: they broke off one sheet, so they
 *  are all as thick, but for the crumbs. */
const FREE = 0.02;
const UNDER = 0.014;

/** Every loose piece in one mesh: its ledge under the water, its sides and its top. `id` says which piece; `q` where
 *  on its own ice each point is, how far in from the edge, and what it is (0 a side, 1 the top, 2 the ledge). */
function pieceMesh(pieces: Piece[]): BufferGeometry {
  const pos: number[] = [];
  const ids: number[] = [];
  const q: number[] = [];
  pieces.forEach((p, id) => {
    const o = p.outline;
    const high = FREE * Math.min(1, 0.35 + p.r * 11);
    const reach = Math.min(...o.map(([x, y]) => Math.hypot(x, y)));
    const point = (x: number, y: number, z: number, inside: number, what: number) => {
      pos.push(x, y, z);
      ids.push(id);
      q.push(x + id * 1.7, z + id * 0.9, inside, what);
    };
    const n = o.length;
    /* the outline runs one way round or the other: the top must face up */
    const area = o.reduce((s, [x, y], i) => s + x * o[(i + 1) % n][1] - o[(i + 1) % n][0] * y, 0);
    const ring = area > 0 ? [...o].reverse() : o;
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % n];
      /* the ledge: the sheet is wider below the water, where the waves have not worn it */
      const far = 1 + 0.016 / Math.max(0.05, p.r) + 0.1;
      point(0, 0, 0, 1, 2);
      point(ax * far, 0, az * far, 0, 2);
      point(bx * far, 0, bz * far, 0, 2);
      /* a side */
      for (const [x, y, z] of [
        [ax, high, az],
        [ax, -UNDER, az],
        [bx, -UNDER, bz],
        [ax, high, az],
        [bx, -UNDER, bz],
        [bx, high, bz],
      ])
        point(x, y, z, 0, 0);
      /* the top */
      point(0, high, 0, reach, 1);
      point(ax, high, az, 0, 1);
      point(bx, high, bz, 0, 1);
    });
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("id", new BufferAttribute(new Float32Array(ids), 1));
  g.setAttribute("q", new BufferAttribute(new Float32Array(q), 4));
  return g;
}

export class Lake {
  /** The eye over this lake, and what it looks at, before the pointer leans it. */
  readonly eye: Vector3;
  readonly target: Vector3;

  private group = new Group();
  private hidden: Object3D[] = [];
  private mirror: WebGLRenderTarget;
  private below = new PerspectiveCamera();
  private waves: [WebGLRenderTarget, WebGLRenderTarget];
  private screen = new Scene();
  private flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private stepper: ShaderMaterial;
  private drops = Array.from({ length: TOUCHES }, () => new Vector4());
  private owed = 0;
  /** Where the pointer has touched the water, and how long ago. */
  private touches: { x: number; z: number; age: number }[] = [];
  private was: { x: number; y: number } | null = null;
  private moved = 0;
  private risen = 0;
  private fit = 1;
  private blinkIn = 2.4;
  private floes: Floe[];
  private floeAt: DataTexture;

  private constructor(
    private v: Valley,
    private spot: Spot,
    private ice: Ice,
    private word: Word,
    private uniforms: Record<string, IUniform>,
    pieces: Piece[],
    private squares: number
  ) {
    const { small, scene } = v;
    this.eye = new Vector3(spot.x, EYE.up, spot.z);
    this.target = new Vector3(spot.x, EYE.at, spot.z - EYE.far);
    this.mirror = new WebGLRenderTarget(8, 8, {
      samples: 4,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    });
    const wave = () =>
      new WebGLRenderTarget(squares, squares, {
        type: HalfFloatType,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        depthBuffer: false,
      });
    this.waves = [wave(), wave()];
    this.stepper = new ShaderMaterial({
      uniforms: {
        ...uniforms,
        uWas: { value: null },
        uDrops: { value: this.drops },
        uDropped: { value: 0 },
      },
      vertexShader: SCREEN_VERT,
      fragmentShader: waveFrag(squares),
      depthTest: false,
      depthWrite: false,
    });
    const sheet = new Mesh(new PlaneGeometry(2, 2), this.stepper);
    sheet.frustumCulled = false;
    this.screen.add(sheet);

    this.floes = pieces.map((p, i) => ({
      ...p,
      hx: p.x,
      hz: p.z,
      vx: 0,
      vz: 0,
      turn: i * 2.4,
      spin: 0,
    }));
    this.floeAt = new DataTexture(
      new Float32Array(Math.max(1, pieces.length) * 4),
      Math.max(1, pieces.length),
      1,
      RGBAFormat,
      FloatType
    );
    this.floeAt.minFilter = this.floeAt.magFilter = NearestFilter;
    Object.assign(uniforms, {
      uMirror: { value: this.mirror.texture },
      uWave: { value: this.waves[0].texture },
      uPieces: { value: this.floeAt },
      uCount: { value: Math.max(1, pieces.length) },
    });

    const steps = small ? 8 : 16;
    const water = new Mesh(
      new PlaneGeometry(40, 80),
      new ShaderMaterial({
        uniforms,
        vertexShader: FLAT_VERT,
        fragmentShader: waterFrag(squares),
        transparent: true,
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, LEVEL, spot.z - 34.6);
    const shelf = new Mesh(
      small ? iceMesh(ice, spot, 230, 340) : iceMesh(ice, spot, 460, 680),
      new ShaderMaterial({
        uniforms,
        vertexShader: ICE_VERT,
        fragmentShader: iceFrag(steps),
        transparent: true,
      })
    );
    const loose = new Mesh(
      pieceMesh(pieces),
      new ShaderMaterial({
        uniforms,
        vertexShader: PIECE_VERT,
        fragmentShader: pieceFrag(steps),
        transparent: true,
        side: DoubleSide,
      })
    );
    [water, shelf, loose].forEach((m, i) => {
      m.frustumCulled = false;
      m.renderOrder = 1.2 + i * 0.1;
      this.group.add(m);
    });
    this.hidden = [water, shelf, loose, v.snow, word.edge];
    word.letters.forEach(({ part }) => {
      part.visible = false;
    });
    this.group.add(word.group);
    scene.add(this.group);
  }

  /** Works out the lake below a place on the camera's way and gets it ready to draw, without holding the page
   *  up. `gone` says the visitor has left. */
  static async load(v: Valley, y: number, gone: () => boolean): Promise<Lake | null> {
    const spot = spotAt(y);
    const n = v.small ? 384 : 768;
    const rest = breaths();
    const ice = await makeIce(v.heights, spot, n, rest);
    if (gone()) return null;
    const pieces = breakOff(ice, v.heights, spot, v.small ? PIECES.small : PIECES.large);
    const picture = new Uint16Array(n * n * 4);
    for (let i = 0; i < picture.length; i++) {
      picture[i] = DataUtils.toHalfFloat(ice.picture[i]);
      if (!(i & 8191)) await rest();
    }
    const iceAt = new DataTexture(picture, n, n, RGBAFormat, HalfFloatType);
    iceAt.minFilter = iceAt.magFilter = LinearFilter;
    iceAt.needsUpdate = true;
    const uniforms: Record<string, IUniform> = {
      ...v.uniforms,
      uIce: { value: iceAt },
      uIb: { value: new Vector4(spot.x - ICE.w / 2, spot.z + ICE.back, ICE.w, ICE.d) },
      uBox: {
        value: new Vector4(spot.x - WAVES.w / 2, spot.z - WAVES.front, WAVES.w, WAVES.d),
      },
      uProj: { value: new Matrix4() },
    };
    const word = await makeWord(v.uniforms, v.small);
    if (gone()) {
      word.dispose();
      iceAt.dispose();
      return null;
    }
    const lake = new Lake(v, spot, ice, word, uniforms, pieces, v.small ? 320 : 560);
    /* the shaders are built away from the page's own work where the browser can */
    word.letters.forEach(({ part }) => (part.visible = true));
    await v.renderer.compileAsync(lake.group, lake.below, v.scene);
    if (gone()) {
      lake.dispose();
      return null;
    }
    lake.still();
    lake.group.visible = false;
    return lake;
  }

  /** The reflection's size follows the canvas's. */
  size(width: number, height: number) {
    const k = this.v.small ? 0.5 : 0.75;
    this.mirror.setSize(Math.max(2, Math.round(width * k)), Math.max(2, Math.round(height * k)));
  }

  /** Stands the word in the water, smaller on a narrow screen, so that it always fits. */
  private place(camera: PerspectiveCamera) {
    const wide = 2 * WORD_AT * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    this.fit = Math.min(1, (wide * WORD_SHARE) / WORD_WIDE);
    const unit = (3.2 / 656) * this.fit;
    this.word.group.scale.setScalar(unit);
    this.word.group.position.set(
      this.spot.x - WORD.middle * unit,
      LEVEL + 0.012,
      this.spot.z - WORD_AT
    );
  }

  /** Draws the reflection and moves everything on. Called before the valley itself is drawn. */
  draw(camera: PerspectiveCamera, m: LakeMoment) {
    this.group.visible = true;
    this.place(camera);
    this.letters(m);
    this.pointer(camera, m);
    this.drift(m);
    this.swell(m);
    this.reflect(camera);
  }

  /** The word by itself, sharper than the picture around it: `around` draws everything else first. */
  apart(camera: PerspectiveCamera, around: () => void) {
    const { group } = this.word;
    group.visible = false;
    around();
    group.visible = true;
    this.v.renderer.render(group, camera);
  }

  hide() {
    this.v.uniforms.uWord.value.w = 0;
    this.group.visible = false;
    this.risen = 0;
    this.touches = [];
    this.was = null;
  }

  private letters({ time, dt, up }: LakeMoment) {
    if (!dt) this.risen = up ? RISEN : 0;
    else this.risen = clamp(this.risen + (up ? dt : -dt * 2.6), 0, RISEN);
    /* their light comes on as they stand up out of the water, then breathes very slowly */
    const lit = clamp((this.risen / RISEN - 0.35) / 0.65);
    const unit = this.word.group.scale.x;
    this.v.uniforms.uWord.value.set(
      this.spot.x,
      this.spot.z - WORD_AT,
      (WORD.width / 2) * unit,
      lit * lit * (3 - 2 * lit) * (dt ? 0.96 + 0.04 * Math.sin(time * 0.7) : 1)
    );
    this.word.letters.forEach(({ part, middle }, i) => {
      const r = clamp((this.risen - i * NEXT) / RISE);
      const on = 1 - (1 - r) ** 3 + 0.05 * Math.sin(r * Math.PI * 2.2) * (1 - r);
      part.visible = r > 0;
      part.position.y = -205 * (1 - on) + (dt ? 0.8 * Math.sin(time * 0.9 + i * 0.6) : 0);
      /* the water is troubled where a letter comes through it */
      if (dt && r > 0.02 && r < 0.9)
        this.drop(
          this.spot.x + (middle - WORD.middle + (Math.random() - 0.5) * 70) * unit,
          this.spot.z - WORD_AT + (Math.random() - 0.3) * 0.2,
          (Math.random() - 0.44) * 0.05 * (1 - r)
        );
    });
  }

  private count = 0;
  /** Presses on the water, for the next step of the waves. */
  private drop(x: number, z: number, amount: number) {
    if (this.count >= TOUCHES) return;
    this.drops[this.count++].set(
      (x - this.spot.x + WAVES.w / 2) / WAVES.w,
      (this.spot.z - WAVES.front - z) / WAVES.d,
      (2.7 * this.squares) / 560,
      amount
    );
  }

  private ray = new Vector3();
  /** Where a place on the screen meets the water. */
  private onWater(camera: PerspectiveCamera, x: number, y: number) {
    const v = this.ray.set(x, y, 0.5).unproject(camera).sub(camera.position);
    if (v.y > -0.001) return null;
    const k = (LEVEL - camera.position.y) / v.y;
    return { x: camera.position.x + v.x * k, z: camera.position.z + v.z * k };
  }

  private pointer(camera: PerspectiveCamera, { time, dt, pointer, view, up }: LakeMoment) {
    if (!dt) return;
    const { fox } = this.word;
    /* he looks at the pointer; with nothing to look at, slowly about */
    const at = pointer ?? { x: 0.7 * Math.sin(time * 0.35) - 0.3, y: -0.1 };
    const ease = 1 - Math.exp(-dt * 4);
    fox.rotation.y += (clamp((at.x + 0.35) * 0.31, -0.3, 0.3) - fox.rotation.y) * ease;
    fox.rotation.x += (clamp((-at.y - 0.24) * 0.25, -0.15, 0.15) - fox.rotation.x) * ease;
    this.blinkIn -= dt;
    this.word.blink(this.blinkIn < 0.13);
    if (this.blinkIn < 0) this.blinkIn = 1.6 + Math.random() * 3.6;

    /* rings run out from wherever the pointer goes, close enough together to make a wake */
    const { was } = this;
    this.was = pointer && { ...pointer };
    if (pointer && up) {
      const gap = 64;
      const dx = was ? ((pointer.x - was.x) * view.w) / 2 : 0;
      const dy = was ? ((pointer.y - was.y) * view.h) / 2 : 0;
      const far = was ? Math.hypot(dx, dy) : gap;
      const start = this.moved;
      this.moved += far;
      for (let d = gap - start, n = 0; d <= far && n < 5; d += gap, n++) {
        const t = far ? d / far : 1;
        const from = was ?? pointer;
        const hit = this.onWater(
          camera,
          from.x + (pointer.x - from.x) * t,
          from.y + (pointer.y - from.y) * t
        );
        if (hit && this.ice.at(hit.x, hit.z) < -0.02) this.touches.push({ ...hit, age: 0 });
      }
      this.moved %= gap;
      const hit = this.onWater(camera, pointer.x, pointer.y);
      if (hit) this.push(hit, dt);
    }
    this.touches = this.touches.slice(-TOUCHES);
  }

  /** The pointer sends the pieces near it away. */
  private push(hit: { x: number; z: number }, dt: number) {
    for (const q of this.floes) {
      const dx = q.x - hit.x;
      const dz = q.z - hit.z;
      const d = Math.hypot(dx, dz);
      if (d >= 0.55) continue;
      const f = (0.55 - d) * 1.5 * dt;
      q.vx += (dx / (d + 0.05)) * f;
      q.vz += (dz / (d + 0.05)) * f;
      q.spin += (dx > 0 ? 1 : -1) * f * 1.6;
    }
  }

  private drift({ time, dt }: LakeMoment) {
    const { floes } = this;
    /* pieces that meet push each other away, the small one more */
    if (dt)
      for (let i = 0; i < floes.length; i++)
        for (let j = i + 1; j < floes.length; j++) {
          const p = floes[i];
          const q = floes[j];
          const dx = q.x - p.x;
          const dz = q.z - p.z;
          /* shards of one plate lie close: their edges fit */
          const reach = (p.r + q.r) * 0.8;
          if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
          const d = Math.hypot(dx, dz);
          if (d >= reach || !d) continue;
          const f = ((reach - d) * 9 * dt) / d;
          const share = (q.r * q.r) / (p.r * p.r + q.r * q.r);
          p.vx -= dx * f * share;
          p.vz -= dz * f * share;
          q.vx += dx * f * (1 - share);
          q.vz += dz * f * (1 - share);
        }
    const at = this.floeAt.image.data as Float32Array;
    floes.forEach((q, i) => {
      const home = q.hx + 0.05 * Math.sin(time * 0.11 + q.hz * 3);
      q.vx += ((home - q.x) * 0.22 - q.vx * 0.9) * dt;
      q.vz += ((q.hz - q.z) * 0.22 - q.vz * 0.9) * dt;
      q.spin -= q.spin * 0.8 * dt;
      const x = q.x + q.vx * dt;
      const z = q.z + q.vz * dt;
      if (this.ice.at(x, z) < -0.04 - q.r * 0.6 && !byWord(x, z, q.r, this.spot)) {
        q.x = x;
        q.z = z;
      } else {
        q.vx *= -0.3;
        q.vz *= -0.3;
      }
      q.turn += q.spin * dt;
      at.set([q.x, q.z, q.turn, q.r], i * 4);
    });
    this.floeAt.needsUpdate = true;
  }

  /** Lays the waves flat. */
  private still() {
    const { renderer } = this.v;
    const kept = renderer.getClearColor(new Color());
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0, 0);
    for (const w of this.waves) {
      renderer.setRenderTarget(w);
      renderer.clear();
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(kept, alpha);
  }

  private swell({ dt }: LakeMoment) {
    const { renderer } = this.v;
    const { uniforms } = this.stepper;
    this.owed = dt ? Math.min(6, this.owed + dt * WAVE_HZ) : 0;
    for (let first = true; this.owed >= 1; this.owed -= 1, first = false) {
      if (!first) this.count = 0;
      for (const t of this.touches) {
        const press = Math.sin(t.age * Math.PI * 2 * 5.6) * Math.exp(-t.age * 2.6);
        this.drop(t.x, t.z, 0.015 * press);
        t.age += 1 / WAVE_HZ;
      }
      this.touches = this.touches.filter((t) => t.age < 0.55);
      uniforms.uDropped.value = this.count;
      uniforms.uWas.value = this.waves[0].texture;
      renderer.setRenderTarget(this.waves[1]);
      renderer.render(this.screen, this.flat);
      this.waves.reverse();
    }
    this.count = 0;
    renderer.setRenderTarget(null);
    this.uniforms.uWave.value = this.waves[0].texture;
  }

  private cut = new Plane();
  private edge = new Vector4();
  private corner = new Vector4();
  /** The reflection: the same world seen from under the water, cut off at its surface. */
  private reflect(camera: PerspectiveCamera) {
    const { below, edge, corner } = this;
    const { renderer, scene, uniforms, dome } = this.v;
    below.position.copy(camera.position);
    below.position.y = 2 * LEVEL - camera.position.y;
    /* the eye's own turn, seen in the mirror */
    const look = camera.getWorldDirection(this.ray);
    look.y = -look.y;
    below.up.set(camera.up.x, -camera.up.y, camera.up.z);
    below.lookAt(look.add(below.position));
    below.updateMatrixWorld(true);
    below.projectionMatrix.copy(camera.projectionMatrix);
    (this.uniforms.uProj.value as Matrix4)
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(below.projectionMatrix)
      .multiply(below.matrixWorldInverse);
    /* nothing under the water is in its reflection: the near side of the view is the water itself */
    this.cut.normal.set(0, 1, 0);
    this.cut.constant = -LEVEL + 0.004;
    this.cut.applyMatrix4(below.matrixWorldInverse);
    edge.set(this.cut.normal.x, this.cut.normal.y, this.cut.normal.z, this.cut.constant);
    const p = below.projectionMatrix.elements;
    corner.set(
      (Math.sign(edge.x) + p[8]) / p[0],
      (Math.sign(edge.y) + p[9]) / p[5],
      -1,
      (1 + p[10]) / p[14]
    );
    edge.multiplyScalar(2 / edge.dot(corner));
    p[2] = edge.x;
    p[6] = edge.y;
    p[10] = edge.z + 1;
    p[14] = edge.w;

    this.hidden.forEach((o) => (o.visible = false));
    const eye = uniforms.uCam.value;
    uniforms.uCam.value = below.position;
    dome.position.copy(below.position);
    renderer.setRenderTarget(this.mirror);
    renderer.render(scene, below);
    renderer.setRenderTarget(null);
    uniforms.uCam.value = eye;
    dome.position.copy(camera.position);
    this.hidden.forEach((o) => (o.visible = true));
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      (o.material as ShaderMaterial).dispose();
    });
    this.word.dispose();
    this.stepper.dispose();
    [this.mirror, ...this.waves].forEach((t) => t.dispose());
    this.floeAt.dispose();
    this.uniforms.uIce.value.dispose();
  }
}
