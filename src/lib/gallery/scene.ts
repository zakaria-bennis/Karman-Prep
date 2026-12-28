/*
 * What stands in the museum: a round hall whose bays are all alike, so there are always enough of them ahead, and the
 * eight exhibits, each in its own bay on every lap. The hall loads first; an exhibit follows as the visitor comes
 * near: each is a live sculpture of its own (works/), asleep until someone stands before it. Where everything stands is
 * plan.ts, how the hall is painted paint.ts; walk.ts decides when it is drawn.
 */
import {
  Color,
  CubeCamera,
  DoubleSide,
  Frustum,
  Group,
  HalfFloatType,
  LinearMipmapLinearFilter,
  Mesh,
  Matrix4,
  MirroredRepeatWrapping,
  NearestFilter,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Sphere,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
  WebGLRenderTarget,
  type IUniform,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from "three";
import { makeRenderer } from "@/lib/places/kit";
import { sheet, solid, type Solid } from "./files";
import { Paintings } from "./paintings";
import { FRAG, UNDER_FRAG, UNDER_VERT, VERT } from "./paint";
import {
  BAY,
  FLOOR_ABOVE,
  RADIUS,
  SLAB,
  STOPS,
  WORKS,
  ahead,
  apart,
  clamp,
  lap,
  smooth,
  type Pose,
  type WorkKey,
} from "./plan";
import { MAKERS } from "./works";
import { SEEN, Stage, dark, type Exhibit } from "./works/stage";

export type Hour = "day" | "dusk";
type Uniforms = Record<string, IUniform>;

const HALL = ["wall", "ceiling", "floor", "far"] as const;
/** From one bay behind the visitor to as far as the round wall can be seen. */
export const BEHIND = 1;
export const AHEAD = 6;
/** The lamp over every exhibit, in its bay's frame. */
const LAMP = new Vector3(1.5, 3.35, 4.3);
/** The light takes this long to climb a sculpture as it wakes, and to leave it again, in seconds. */
const WAKE = 1.9;
const REST = 1.1;
const UP = new Vector3(0, 1, 0);
/** An exhibit with all that flies about it, and the same in the floor. */
const ROOM = [1.7, -1.7].map((y) => new Sphere(new Vector3(0, y, 0.9), 2.5));

/** What is seen through the open roof, by the hour. */
const SKY: Record<Hour, [number, number, number]> = {
  day: [1.6, 1.75, 1.9],
  dusk: [0.05, 0.08, 0.17],
};

/** One moment of the walk. */
export interface Moment {
  pose: Pose;
  p: number;
  /** 1 by day, 0 in the evening. */
  day: number;
  /** Where the pointer leans the view, -1 to 1 each way. */
  lean: [number, number];
  /** The visitor is on the way through the ceiling. */
  through?: boolean;
}

interface Work {
  stage: Stage;
  exhibit: Exhibit;
  /** Someone stands before it; how far awake it is, 0 to 1; and the seconds since it woke. */
  near: boolean;
  wake: number;
  clock: number;
}
interface BayPiece {
  group: Group;
  uniforms: Uniforms;
}

export class Museum {
  private scene = new Scene();
  private hall = new Group();
  /** The edge of the open ceiling, seen on the way through it. */
  private slab = new Group();
  private camera = new PerspectiveCamera(40, 1, 0.2, 60);
  private lamp = new PerspectiveCamera(46, 1, 0.5, 9);
  private castScene = new Scene();
  private mirror: WebGLRenderTarget;
  private cast: WebGLRenderTarget;
  private shared: Uniforms;
  private bays: BayPiece[] = [];
  private view = new Frustum();
  private paintings: Paintings | null = null;
  /** Told when something came that the hall should be drawn again for. */
  onNews = () => {};
  private works = new Map<WorkKey, Work>();
  /** What the hall looks like from where the exhibits stand, all round: the metal mirrors it. */
  private see: Record<Hour, WebGLCubeRenderTarget | null> = { day: null, dusk: null };
  private skins = new Map<string, Texture>();
  /** Every sheet of light on show, so a change of hour can fetch the other. */
  private lights = new Map<string, { file: string; into: Uniforms }>();
  private gone = new AbortController();

  private constructor(
    private renderer: WebGLRenderer,
    readonly small: boolean
  ) {
    this.mirror = new WebGLRenderTarget(8, 8, {
      type: HalfFloatType,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    });
    const size = small ? 512 : 1024;
    this.cast = new WebGLRenderTarget(size, size, {
      type: HalfFloatType,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
    });
    this.lamp.position.copy(LAMP);
    this.lamp.lookAt(0, 1.5, 0.3);
    this.lamp.updateMatrixWorld();
    this.shared = {
      uEye: { value: new Vector3() },
      uHole: { value: new Vector3() },
      uRound: { value: RADIUS },
      uDay: { value: 1 },
      uRaw: { value: 0 },
      uMirror: { value: null },
      uSize: { value: new Vector2(1, 1) },
      uCast: { value: this.cast.texture },
      uCastFrom: {
        value: this.lamp.projectionMatrix.clone().multiply(this.lamp.matrixWorldInverse),
      },
      uLamp: { value: LAMP },
      uSeeDay: { value: null },
      uSeeDusk: { value: null },
    };
    this.scene.add(this.hall, this.slab);
  }

  static async load(
    canvas: HTMLCanvasElement,
    small: boolean,
    soft: boolean,
    hour: Hour
  ): Promise<Museum> {
    const it = new Museum(makeRenderer(canvas, small, soft, false, true), small);
    try {
      await it.build(hour);
    } catch (e) {
      it.dispose();
      throw e;
    }
    return it;
  }

  private async build(hour: Hour) {
    const { signal } = this.gone;
    const parts = await Promise.all(
      HALL.map(async (name) => {
        const s = await solid(name, signal);
        const own = this.lit();
        await this.light(name, name === "far" ? name : this.fit(name), own, hour);
        return { name, s, own };
      })
    );
    for (let i = 0; i <= BEHIND + AHEAD; i++) {
      const uniforms: Uniforms = {
        ...dark(),
        uGlowHere: { value: 0 },
        uCasts: { value: 0 },
      };
      const group = new Group();
      for (const { name, s, own } of parts)
        group.add(this.stand(s, { ...own, ...uniforms }, name === "floor" ? { FLOOR: "" } : {}));
      this.bays.push({ group, uniforms });
      this.hall.add(group);
    }
    const wall = parts[HALL.indexOf("wall")];
    this.paintings = new Paintings(wall.s, { ...this.shared, ...wall.own }, this.small, (t) => {
      this.renderer.initTexture(t);
      this.onNews();
    });
    this.hall.add(this.paintings.group);
    const { s, own } = parts[0];
    let top = FLOOR_ABOVE;
    for (const [lo, hi] of SLAB.strips) {
      for (const side of [-1, 0, 1]) {
        const strip = this.stand(
          s,
          { ...own, uCasts: { value: 0 }, uStrip: { value: new Vector2(lo, hi) } },
          { SLAB: "" }
        );
        strip.position.set((side - 0.22) * BAY * RADIUS, top - hi, 0);
        this.slab.add(strip);
      }
      top -= hi - lo;
    }
    /* and its lower side, as deep as the board above it stands out */
    const under = new Mesh(
      new PlaneGeometry(9 * RADIUS * BAY, 0.075).rotateX(Math.PI / 2).translate(0, top, 0.0075),
      new ShaderMaterial({
        uniforms: this.shared,
        vertexShader: UNDER_VERT,
        fragmentShader: UNDER_FRAG,
        side: DoubleSide,
      })
    );
    under.frustumCulled = false;
    this.slab.add(under);
    await this.renderer.compileAsync(this.scene, this.camera);
    this.look(hour);
  }

  private lit = (): Uniforms => ({ uLitDay: { value: null }, uLitDusk: { value: null } });
  /** A phone gets the smaller sheets. `%` is where the hour goes in a name. */
  private fit = (name: string) => `${name}-%${this.small ? "-s" : ""}`;

  /** Fetches a sheet of light into its place, already on the graphics card: sent there later, it would make the walk
   *  stutter. */
  private async light(id: string, file: string, into: Uniforms, hour: Hour) {
    this.lights.set(id, { file, into });
    const t = await sheet(file.includes("%") ? file.replace("%", hour) : `${file}-${hour}`);
    if (this.gone.signal.aborted) return t.dispose();
    this.renderer.initTexture(t);
    into[hour === "day" ? "uLitDay" : "uLitDusk"].value = t;
  }

  /** Looks all round the empty hall once, for the metal to mirror. */
  private look(hour: Hour) {
    if (this.see[hour]) return;
    const { renderer, shared, hall, scene } = this;
    const t = new WebGLCubeRenderTarget(this.small ? 128 : 256, {
      type: HalfFloatType,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    });
    const all = new CubeCamera(0.1, 60, t);
    all.position.set(0, 1.75, 1.25 - RADIUS);
    const was = [shared.uDay.value, shared.uRaw.value, shared.uMirror.value];
    for (const w of this.works.values()) w.stage.group.visible = false;
    this.bays.forEach((b, i) => {
      this.place(b.group, i - this.bays.length / 2);
      b.uniforms.uCasts.value = b.uniforms.uGlowHere.value = 0;
    });
    const day = hour === "day";
    shared.uDay.value = day ? 1 : 0;
    shared.uRaw.value = 2;
    shared.uMirror.value = null;
    shared.uHole.value.z = 0;
    hall.scale.y = 1;
    this.slab.visible = false;
    renderer.setClearColor(new Color(...(day ? SKY.day : SKY.dusk)), 1);
    scene.add(all);
    all.update(renderer, scene);
    scene.remove(all);
    [shared.uDay.value, shared.uRaw.value, shared.uMirror.value] = was;
    this.see[hour] = t;
    shared[day ? "uSeeDay" : "uSeeDusk"].value = t.texture;
  }

  /** A photograph of a material the sculptures are made of. */
  private skin = (name: string): Texture => {
    let t = this.skins.get(name);
    if (!t) {
      t = new TextureLoader().load(`/gallery/works/${name}.jpg`, () => this.onNews());
      t.wrapS = t.wrapT = MirroredRepeatWrapping;
      t.anisotropy = 8;
      this.skins.set(name, t);
    }
    return t;
  };

  private stand(s: Solid, uniforms: Uniforms, defines: Record<string, string>): Mesh {
    const m = new Mesh(
      s.geometry,
      new ShaderMaterial({
        defines,
        uniforms: {
          ...this.shared,
          uMid: { value: new Vector3(...s.mid) },
          uHalf: { value: new Vector3(...s.half) },
          ...uniforms,
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        side: DoubleSide,
      })
    );
    m.frustumCulled = false;
    return m;
  }

  has = (key: WorkKey) => !MAKERS[key] || this.works.has(key);

  /** Brings an exhibit in, asleep. */
  async hang(key: WorkKey) {
    const make = await MAKERS[key]?.();
    if (!make || this.gone.signal.aborted) return;
    const { renderer, shared } = this;
    const stage = new Stage({
      small: this.small,
      uniforms: shared,
      skin: this.skin,
      tall: () => renderer.domElement.height,
      signal: this.gone.signal,
    });
    try {
      const exhibit = await make.default(stage);
      stage.ready((t) => renderer.initTexture(t));
      await renderer.compileAsync(stage.group, this.camera, this.scene);
      await renderer.compileAsync(stage.casters, this.lamp);
      this.gone.signal.throwIfAborted();
      this.works.set(key, { stage, exhibit, near: false, wake: 0, clock: 0 });
    } catch (e) {
      stage.dispose();
      throw e;
    }
    this.show(key, 0);
    this.hall.add(stage.group);
  }

  /** Lets go of an exhibit far away: eight of them at once are too much for a phone. */
  drop(key: WorkKey) {
    const w = this.works.get(key);
    if (!w) return;
    this.hall.remove(w.stage.group);
    w.stage.dispose();
    this.works.delete(key);
  }

  /** Fetches the other hour's light for all that stands, before the light turns. */
  async turnTo(hour: Hour) {
    const slot = hour === "day" ? "uLitDay" : "uLitDusk";
    await Promise.all(
      [...this.lights].map(([id, { file, into }]) =>
        into[slot].value ? undefined : this.light(id, file, into, hour)
      )
    );
    if (!this.gone.signal.aborted) this.look(hour);
  }

  /** Lets go of the hour that is over. */
  forget(hour: Hour) {
    const day = hour === "day";
    for (const { into } of this.lights.values()) {
      const u = into[day ? "uLitDay" : "uLitDusk"];
      (u.value as Texture | null)?.dispose();
      u.value = null;
    }
    this.see[hour]?.dispose();
    this.see[hour] = null;
    this.shared[day ? "uSeeDay" : "uSeeDusk"].value = null;
  }

  /** The light climbs the exhibit the visitor comes to, and once it is through, it moves; left alone it falls asleep
   *  where it is, and starts again the next time. True while one of them is awake. */
  play(p: number, dt: number): boolean {
    let busy = false;
    for (const [key, w] of this.works) {
      const away = Math.abs(apart(p, WORKS.indexOf(key) + 1));
      if (away < 0.36) w.near = true;
      else if (away > 0.55) w.near = false;
      const was = w.wake;
      w.wake = clamp(was + (w.near ? dt / WAKE : -dt / REST));
      if (away > 0.9) w.clock = 0;
      else w.clock += dt * smooth((w.wake - 0.72) / 0.28);
      if (!was && !w.wake) continue;
      busy = true;
      this.pose(w);
    }
    return busy;
  }

  /** One exact moment of an exhibit, `seconds` after the visitor came to it; or the one its photograph is taken at. */
  show(key: WorkKey, seconds?: number) {
    const w = this.works.get(key);
    if (!w) return;
    w.wake = seconds === undefined ? 1 : clamp(seconds / WAKE);
    w.clock = seconds === undefined ? (w.exhibit.still ?? 5) : Math.max(0, seconds - WAKE * 0.86);
    this.pose(w);
  }

  private pose({ stage: { shared, dust, tall }, exhibit, wake, clock }: Work) {
    shared.uWake.value = wake;
    shared.uTime.value = clock;
    dust.uClock.value = clock + wake * 2;
    /* most of the dust as the light climbs, a little of it for good */
    const after = Math.max(0, wake * 2 - 1) * 0.42 * Math.exp(-clock / 14);
    dust.uMuch.value = Math.sin(Math.PI * wake) * 0.9 + after + wake * 0.12;
    dust.uTall.value = tall;
    const { long, once, play } = exhibit;
    play(once ? Math.min(clock, long) : clock % long, shared.uDay.value, clock, wake);
  }

  size(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.shared.uSize.value.set(w, h);
    const s = this.small ? 0.3 : 0.4;
    this.mirror.setSize(Math.max(8, Math.round(w * s)), Math.max(8, Math.round(h * s)));
  }

  private place(group: Object3D, bay: number) {
    const a = bay * BAY;
    group.position.set(Math.sin(a) * RADIUS, 0, -Math.cos(a) * RADIUS);
    group.rotation.y = -a;
  }

  /** What is out of sight costs as much to draw as what is not. */
  private inView(bay: Group) {
    bay.updateMatrix();
    return ROOM.some((s) => this.view.intersectsSphere(s.clone().applyMatrix4(bay.matrix)));
  }

  draw({ pose, p, day, lean, through }: Moment) {
    const { camera, shared, renderer } = this;
    const { width, height } = renderer.domElement;
    const near = 0.2;
    const up = pose.tall * near;
    const side = (up * width) / height;
    const shift = pose.lift * up;
    camera.projectionMatrix.makePerspective(-side, side, up + shift, -up + shift, near, 60);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    /* the visitor keeps to one lap; the hall is the same on every one */
    const round = Math.floor(p / STOPS) * STOPS;
    const turn = pose.turn - round * BAY;
    const r = RADIUS - pose.out;
    const step = (lean[0] * 0.1) / r;
    camera.position.set(
      Math.sin(turn + step) * r,
      pose.y - lean[1] * 0.05,
      -Math.cos(turn + step) * r
    );
    camera.rotation.set(0, -(turn + step) - pose.yaw + (lean[0] * 0.1) / pose.out, 0);
    camera.updateMatrixWorld();
    shared.uEye.value.copy(camera.position);
    shared.uDay.value = day;
    const far = through ? ahead(pose) : 0;
    const look = camera.rotation.y;
    shared.uHole.value.set(-Math.sin(look), -Math.cos(look), far);
    this.slab.rotation.y = look;
    this.slab.position.set(
      camera.position.x - Math.sin(look) * far,
      0,
      camera.position.z - Math.cos(look) * far
    );
    this.slab.visible = false;

    const from = Math.floor(p - round) - BEHIND;
    const nearest = lap(Math.round(p));
    const casting = nearest > 0 && nearest <= WORKS.length ? WORKS[nearest - 1] : null;
    const caster = casting ? this.works.get(casting) : undefined;
    /* the shadow of what moves fades out before the next exhibit throws its own */
    const cast = caster
      ? (0.34 * day + 0.7 * (1 - day)) * (1 - smooth((Math.abs(apart(p, nearest)) - 0.36) / 0.12))
      : 0;
    for (const w of this.works.values()) w.stage.group.visible = false;
    this.view.setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    );
    this.bays.forEach((b, i) => {
      const n = from + i;
      this.place(b.group, n);
      const k = lap(n);
      const key = k > 0 && k <= WORKS.length ? WORKS[k - 1] : null;
      const w = key ? this.works.get(key) : undefined;
      b.uniforms.uCasts.value = w && w === caster ? cast : 0;
      b.uniforms.uGlowHere.value = w ? (w.exhibit.wall ?? 1.1) : 0;
      if (!w) return;
      const { group, shared: own } = w.stage;
      for (const u of SEEN) b.uniforms[u].value = own[u].value;
      if (group.visible || !this.inView(b.group)) return;
      group.visible = true;
      this.place(group, n);
      /* the eye in the sculpture's own frame */
      const fit = own.uFit.value;
      own.uEyeAt.value
        .copy(camera.position)
        .sub(group.position)
        .applyAxisAngle(UP, n * BAY)
        .sub(fit)
        .divideScalar(fit.w);
    });

    this.paintings?.show(from, this.bays.length, (what, n) => this.place(what, n));

    if (caster && cast > 0.01) {
      this.castScene.clear();
      this.castScene.add(caster.stage.casters);
      renderer.setRenderTarget(this.cast);
      renderer.setClearColor(0xffffff, 1);
      renderer.getContext().clearColor(60, 0, 0, 1);
      this.wipe();
      renderer.render(this.castScene, this.lamp);
      renderer.autoClear = true;
    }

    /* the floor's picture of the hall */
    this.hall.scale.y = -1;
    shared.uRaw.value = 1;
    shared.uMirror.value = null;
    renderer.setRenderTarget(this.mirror);
    const sky = SKY.day.map((c, i) => c * day + SKY.dusk[i] * (1 - day));
    renderer.setClearColor(0x000000, 1);
    renderer.getContext().clearColor(sky[0], sky[1], sky[2], 1);
    this.wipe();
    renderer.render(this.scene, camera);
    renderer.autoClear = true;
    renderer.setRenderTarget(null);
    shared.uMirror.value = this.mirror.texture;
    shared.uRaw.value = 0;
    this.hall.scale.y = 1;
    this.slab.visible = !!through;

    /* where the roof is open: the sky */
    renderer.setClearColor(0x000000, 1);
    renderer
      .getContext()
      .clearColor(
        0.98 * day + 0.1 * (1 - day),
        0.985 * day + 0.13 * (1 - day),
        0.98 * day + 0.2 * (1 - day),
        1
      );
    this.wipe();
    renderer.render(this.scene, camera);
    renderer.autoClear = true;
  }

  /** Clears to a color of our own, brighter than white if need be. */
  private wipe() {
    const gl = this.renderer.getContext();
    this.renderer.autoClear = false;
    this.renderer.state.buffers.depth.setMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  finish() {
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  dispose() {
    this.gone.abort();
    for (const w of this.works.values()) w.stage.dispose();
    for (const t of this.skins.values()) t.dispose();
    this.paintings?.dispose();
    this.forget("day");
    this.forget("dusk");
    this.mirror.dispose();
    this.cast.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
