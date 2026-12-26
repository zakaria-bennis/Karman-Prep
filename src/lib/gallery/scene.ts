/*
 * What stands in the museum: a round hall whose bays are all alike, so there are always enough of them ahead, and the
 * eight exhibits, each in its own bay on every lap. The hall loads first; an exhibit follows as the visitor comes
 * near. Where everything stands is plan.ts, how it is painted paint.ts; walk.ts decides when it is drawn.
 */
import {
  DataTexture,
  DoubleSide,
  Group,
  HalfFloatType,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from "three";
import { makeRenderer } from "@/lib/places/kit";
import { Breach, type Broken } from "./breach";
import { sheet, solid, track, type Solid, type Track } from "./files";
import { Paintings } from "./paintings";
import { CAST_FRAG, FRAG, INK_FRAG, INK_VERT, VERT } from "./paint";
import { BAY, RADIUS, STOPS, WORKS, apart, lap, smooth, type Pose, type WorkKey } from "./plan";

export type Hour = "day" | "dusk";
type Uniforms = Record<string, IUniform>;

const HALL = ["wall", "ceiling", "floor", "far"] as const;
/** From one bay behind the visitor to as far as the round wall can be seen. */
export const BEHIND = 1;
export const AHEAD = 6;
/** The lamp over every exhibit (`lamp` in exhibits.py), in its bay's frame. */
const LAMP = new Vector3(0.5, 4, 2.6);
const FPS = 30;
/** The pendulums swing on: the last whole swing of their film goes round. */
const ROUND: Partial<Record<WorkKey, number>> = { spacing: 2.026 };
/** The two drawings of the feedback exhibit: the middle of each, and its size. */
const INKS = [-0.5, 0.5];
const INK = { y: 1.98, size: 0.8, out: 0.0135 };

/** One moment of the walk. */
export interface Moment {
  pose: Pose;
  p: number;
  /** 1 by day, 0 in the evening. */
  day: number;
  /** Where the pointer leans the view, -1 to 1 each way. */
  lean: [number, number];
  /** The ceiling is broken, or about to be: what is seen of that, and the place it happens at. */
  broken?: Broken & { turn: number; out: number };
}

interface Work {
  group: Group;
  track: Track;
  /** The frame its film is at, and its size on the screen's picture of it. */
  frame: IUniform;
  casts: IUniform;
  caster: Mesh;
  inks: IUniform[];
  sheets: Texture[];
  drop: () => void;
}
interface BayPiece {
  group: Group;
  uniforms: Uniforms;
}

const plainShade = () => {
  const t = new DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

export class Museum {
  private scene = new Scene();
  private hall = new Group();
  private breach: Breach;
  private hour: Hour = "day";
  private camera = new PerspectiveCamera(40, 1, 0.2, 60);
  private lamp = new PerspectiveCamera(68, 1, 0.5, 9);
  private castScene = new Scene();
  private mirror: WebGLRenderTarget;
  private cast: WebGLRenderTarget;
  private shared: Uniforms;
  private bays: BayPiece[] = [];
  private paintings: Paintings | null = null;
  /** Told when something came that the hall should be drawn again for. */
  onNews = () => {};
  private works = new Map<WorkKey, Work>();
  private shades = new Map<WorkKey, Uniforms>();
  private none = plainShade();
  /** The seconds of film each exhibit has shown since the visitor came to it. */
  private played = new Map<WorkKey, number>();
  /** Every sheet of light on show, so a change of hour can fetch the other. */
  private lights = new Map<string, { file: string; into: Uniforms; slot: string }>();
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
      uHole: { value: new Vector4() },
      uAbove: { value: 0 },
      uSettled: { value: 0 },
      uDay: { value: 1 },
      uRaw: { value: 0 },
      uMirror: { value: null },
      uSize: { value: new Vector2(1, 1) },
      uCast: { value: this.cast.texture },
      uCastFrom: {
        value: this.lamp.projectionMatrix.clone().multiply(this.lamp.matrixWorldInverse),
      },
      uLamp: { value: LAMP },
    };
    this.camera.rotation.order = "YXZ";
    this.breach = new Breach({
      shared: this.shared,
      signal: this.gone.signal,
      lit: this.lit,
      light: (name, into) => this.light(name, this.fit(name), into, this.hour),
      stand: (s, uniforms, defines) => this.stand(s, uniforms, defines),
    });
    this.scene.add(this.hall, this.breach.group, this.breach.sky);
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
    this.hour = hour;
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
        uShadeDay: { value: this.none },
        uShadeDusk: { value: this.none },
        uCasts: { value: 0 },
      };
      const group = new Group();
      for (const { name, s, own } of parts)
        group.add(
          this.stand(
            s,
            { ...own, ...uniforms },
            name === "floor" ? { HALL: "", FLOOR: "" } : { HALL: "" }
          )
        );
      this.bays.push({ group, uniforms });
      this.hall.add(group);
    }
    const wall = parts[HALL.indexOf("wall")];
    this.paintings = new Paintings(wall.s, { ...this.shared, ...wall.own }, this.small, (t) => {
      this.renderer.initTexture(t);
      this.onNews();
    });
    this.hall.add(this.paintings.group);
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  private lit = (): Uniforms => ({ uLitDay: { value: null }, uLitDusk: { value: null } });
  /** A phone gets the smaller sheets. `%` is where the hour goes in a name. */
  private fit = (name: string) => `${name}-%${this.small ? "-s" : ""}`;

  /** Fetches a sheet of light into its place, already on the graphics card: sent there later, it would make the walk
   *  stutter. */
  private async light(id: string, file: string, into: Uniforms, hour: Hour, slot = "uLit") {
    this.lights.set(id, { file, into, slot });
    const name = file.includes("%") ? file.replace("%", hour) : `${file}-${hour}`;
    const t = await sheet(name, slot === "uLit");
    if (this.gone.signal.aborted) return t.dispose();
    this.renderer.initTexture(t);
    into[slot + (hour === "day" ? "Day" : "Dusk")].value = t;
  }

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

  /** Brings what the way through the roof needs: the pieces with one of their two films, and the museum from above. */
  async open(film: "fall" | "burst", roof: boolean) {
    await Promise.all([this.breach.bring(film), roof && this.breach.bringRoof()]);
    if (!this.gone.signal.aborted) await this.renderer.compileAsync(this.scene, this.camera);
  }

  has = (key: WorkKey) => this.works.has(key);

  /** Brings an exhibit in. */
  async hang(key: WorkKey, hour: Hour) {
    const { signal } = this.gone;
    const still = this.lit();
    const moving = this.lit();
    const shade: Uniforms = {
      uShadeDay: { value: this.none },
      uShadeDusk: { value: this.none },
    };
    const own = [`${key}-still`, `${key}-moving`, `${key}-shade`];
    const [a, b, run, ...inks] = await Promise.all([
      solid(own[0], signal),
      solid(own[1], signal),
      track(`${key}-track`, signal),
      ...(key === "feedback" ? INKS.map((_, i) => sheet(`feedback-ink${i}`)) : []),
      this.light(own[0], this.fit(own[0]), still, hour),
      this.light(own[1], this.fit(own[1]), moving, hour),
      this.light(own[2], own[2], shade, hour, "uShade"),
    ]);
    if (signal.aborted) return;
    const frame = { value: 0 };
    const casts = { value: 0 };
    const poses = { uPoses: { value: run.poses }, uFrame: frame };
    const group = new Group();
    const mover = this.stand(b, { ...moving, ...poses }, { MOVES: "" });
    group.add(this.stand(a, { ...still, uCasts: casts }, {}), mover);
    const caster = new Mesh(
      b.geometry,
      new ShaderMaterial({
        defines: { MOVES: "" },
        uniforms: (mover.material as ShaderMaterial).uniforms,
        vertexShader: VERT,
        fragmentShader: CAST_FRAG,
        side: DoubleSide,
      })
    );
    caster.frustumCulled = false;
    const drawn = (inks.filter(Boolean) as Texture[]).map((t, i) => {
      const clock = { value: 0 };
      const m = new Mesh(
        new PlaneGeometry(INK.size, INK.size),
        new ShaderMaterial({
          uniforms: { ...this.shared, uInk: { value: t }, uClock: clock },
          vertexShader: INK_VERT,
          fragmentShader: INK_FRAG,
          transparent: true,
          depthWrite: false,
        })
      );
      const turn = INKS[i] / RADIUS;
      const r = RADIUS - INK.out;
      m.position.set(r * Math.sin(turn), INK.y, RADIUS - r * Math.cos(turn));
      m.rotation.y = -turn;
      group.add(m);
      return clock;
    });
    await this.renderer.compileAsync(group, this.camera, this.scene);
    if (signal.aborted) return;
    const sheets = inks.filter(Boolean) as Texture[];
    this.shades.set(key, shade);
    this.works.set(key, {
      group,
      track: run,
      frame,
      casts,
      caster,
      inks: drawn,
      sheets,
      drop: () => {
        own.forEach((id) => this.lights.delete(id));
        for (const u of [
          ...Object.values(still),
          ...Object.values(moving),
          ...Object.values(shade),
        ])
          if (u.value !== this.none) (u.value as Texture | null)?.dispose();
        for (const t of [run.poses, ...sheets]) t.dispose();
        a.geometry.dispose();
        b.geometry.dispose();
      },
    });
    this.hall.add(group);
  }

  /** Lets go of an exhibit far behind: a phone has little memory. */
  drop(key: WorkKey) {
    const w = this.works.get(key);
    if (!w) return;
    this.hall.remove(w.group);
    w.drop();
    this.works.delete(key);
    this.shades.delete(key);
  }

  /** Fetches the other hour's light for all that stands, before the light turns. */
  async turnTo(hour: Hour) {
    this.hour = hour;
    await Promise.all(
      [...this.lights].map(([id, { file, into, slot }]) => {
        const now = into[slot + (hour === "day" ? "Day" : "Dusk")].value;
        return now && now !== this.none ? undefined : this.light(id, file, into, hour, slot);
      })
    );
  }

  /** Lets go of the hour that is over. */
  forget(hour: Hour) {
    for (const { into, slot } of this.lights.values()) {
      const u = into[slot + (hour === "day" ? "Day" : "Dusk")];
      if (u.value !== this.none) (u.value as Texture | null)?.dispose();
      u.value = slot === "uShade" ? this.none : null;
    }
  }

  /** Lets the exhibits near the visitor play. True while one of them is moving. */
  play(p: number, dt: number): boolean {
    let busy = false;
    for (const [key, w] of this.works) {
      const away = Math.abs(apart(p, WORKS.indexOf(key) + 1));
      const last = w.track.frames - 1;
      let s = this.played.get(key) ?? 0;
      if (away > 1.25) s = 0;
      else if (s > 0 || away < 0.5) {
        s += dt;
        const again = ROUND[key];
        if (s * FPS < last || again) busy = true;
        else s = last / FPS;
      }
      this.played.set(key, s);
      this.show(key, s);
    }
    return busy;
  }

  /** One exact second of an exhibit's film. */
  show(key: WorkKey, seconds: number) {
    const w = this.works.get(key);
    if (!w) return;
    const last = w.track.frames - 1;
    const again = ROUND[key];
    let f = seconds * FPS;
    if (again && f > last) f = last - again * FPS + ((f - last) % (again * FPS));
    w.frame.value = Math.min(f, last - 0.001);
    const i = Math.min(last, Math.floor(w.frame.value));
    w.inks.forEach((u, k) => {
      const line = w.track.clock[k];
      u.value = line[i] + (line[Math.min(last, i + 1)] - line[i]) * (w.frame.value - i);
    });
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

  draw({ pose, p, day, lean, broken }: Moment) {
    const { camera, shared, renderer } = this;
    const { width, height } = renderer.domElement;
    const near = 0.2;
    const up = pose.tall * near;
    const side = (up * width) / height;
    const shift = pose.lift * up;
    camera.projectionMatrix.makePerspective(
      -side,
      side,
      up + shift,
      -up + shift,
      near,
      broken?.sky ? 160 : 60
    );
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
    camera.rotation.set(pose.pitch, -(turn + step) - pose.yaw + (lean[0] * 0.1) / pose.out, 0);
    camera.updateMatrixWorld();
    shared.uEye.value.copy(camera.position);
    shared.uDay.value = day;
    this.breach.show(broken ?? null, (broken?.turn ?? 0) - round * BAY, broken?.out ?? 0);
    /* from above, the hall is seen through the hole alone */
    this.hall.visible = !broken?.sky || broken.film > 0;
    shared.uAbove.value = broken?.sky ? 1 : 0;
    if (broken?.sky) {
      /* the clouds fill the picture; the hall below stands as it was last drawn */
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 1);
      renderer.render(this.scene, camera);
      return;
    }

    const from = Math.floor(p - round) - BEHIND;
    const nearest = lap(Math.round(p));
    const casting = nearest > 0 && nearest <= WORKS.length ? WORKS[nearest - 1] : null;
    const caster = casting ? this.works.get(casting) : undefined;
    /* the shadow of what moves fades out before the next exhibit throws its own */
    const cast = caster
      ? (0.34 * day + 0.7 * (1 - day)) * (1 - smooth((Math.abs(apart(p, nearest)) - 0.36) / 0.12))
      : 0;
    for (const w of this.works.values()) w.group.visible = false;
    this.bays.forEach((b, i) => {
      const n = from + i;
      this.place(b.group, n);
      const k = lap(n);
      const key = k > 0 && k <= WORKS.length ? WORKS[k - 1] : null;
      const w = key ? this.works.get(key) : undefined;
      const shade = key ? this.shades.get(key) : undefined;
      b.uniforms.uShadeDay.value = shade?.uShadeDay.value ?? this.none;
      b.uniforms.uShadeDusk.value = shade?.uShadeDusk.value ?? this.none;
      b.uniforms.uCasts.value = w && w === caster ? cast : 0;
      if (w && !w.group.visible) {
        w.group.visible = true;
        this.place(w.group, n);
        w.casts.value = w === caster ? cast : 0;
      }
    });

    this.paintings?.show(from, this.bays.length, (what, n) => this.place(what, n));

    if (caster && cast > 0.01) {
      this.castScene.clear();
      this.castScene.add(caster.caster);
      renderer.setRenderTarget(this.cast);
      renderer.setClearColor(0xffffff, 1);
      renderer.getContext().clearColor(60, 0, 0, 1);
      this.wipe();
      renderer.render(this.castScene, this.lamp);
      renderer.autoClear = true;
    }

    /* the floor's picture of the hall */
    this.hall.scale.y = this.breach.group.scale.y = -1;
    shared.uRaw.value = 1;
    shared.uMirror.value = null;
    renderer.setRenderTarget(this.mirror);
    const sky = [1.6, 1.75, 1.9].map((c, i) => c * day + [0.05, 0.08, 0.17][i] * (1 - day));
    renderer.setClearColor(0x000000, 1);
    renderer.getContext().clearColor(sky[0], sky[1], sky[2], 1);
    this.wipe();
    renderer.render(this.scene, camera);
    renderer.autoClear = true;
    renderer.setRenderTarget(null);
    shared.uMirror.value = this.mirror.texture;
    shared.uRaw.value = 0;
    this.hall.scale.y = this.breach.group.scale.y = 1;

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
    for (const w of this.works.values()) w.drop();
    this.breach.dispose();
    this.paintings?.dispose();
    this.forget("day");
    this.forget("dusk");
    this.mirror.dispose();
    this.cast.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
