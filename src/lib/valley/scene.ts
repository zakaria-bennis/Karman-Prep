/*
 * The valley itself: a real landscape in three dimensions (Three.js), and the camera that flies along it.
 * What it looks like is in shader.ts; when it draws, and how sharply, is in engine.ts.
 *
 * The land is worked out once by scripts/dev/valley-bake.py and loaded from public/valley. The mesh is close
 * near the valley floor, where the camera flies, and wide far off, where nobody could tell; what lies behind
 * the camera is not drawn.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type WebGLRenderer,
  Vector2,
  type Object3D,
} from "three";
import { Line } from "@/lib/flight/line";
import { makeRenderer, picture, texture, waitForCard, type Picture } from "@/lib/places/kit";
import { gridHeights, heightAt, look, middle, type Heights } from "./land";
import type { Lake, LakeMoment } from "./lake/lake";
import { footOfWord, smooth } from "./lake/shape";
import { keepPlain, plainKept } from "./plain";
import { Village } from "./village/village";
import { DOOR, METRE, type Page, type V3, type View } from "./village/way";
import { FLAKE_FRAG, FLAKE_VERT, LAND, LAND_VERT, SKY_FRAG, SKY_VERT, landFrag } from "./shader";

export interface Moment {
  /** Seconds, for everything that drifts. */
  time: number;
  /** How far along the valley, 0 to 1. */
  p: number;
  /** 0 at dusk, 1 by day. */
  day: number;
  /** Where the pointer leans the view, -1 to 1 each way. */
  lean: [number, number];
  /** Over the footer (lake/): how far the camera has come down to its lake, 0 to 1. */
  foot?: Foot;
  /** On the way to our cabin (village/way.ts): what the eye sees, in place of the valley's own camera. */
  visit?: Visit;
}

export interface Visit {
  view: View;
  /** How far the mist has lifted round the village, 0 to 1. */
  lifted: number;
  /** Seconds since the birds came into sight; null before. */
  birds: number | null;
}

export interface Foot extends Omit<LakeMoment, "there" | "foot"> {
  down: number;
  /** Where the page keeps room for the word: how far down the screen its foot stands, 0 to 1, once the page has
   *  scrolled to its end. */
  word: number;
  /** How much of the page is left below, in screens. The picture moves with it, so the word keeps its place
   *  among the links. */
  left: number;
  /** The same, as the camera has it: it follows the page a moment later. */
  behind: number;
}

/** How near the eye a thing may come before it is cut away, in the valley's units: on the route, and indoors. */
const NEAR = 0.05;
const NEAR_INDOORS = 0.004;
/** How tall a view the eye takes in, in degrees. */
const fovFor = (width: number, height: number) => (width < height ? 58 : 44);
/** Seconds for the lake to come through the mist when it was ready later than the visitor. */
const ARRIVE = 0.8;
/** How far the picture goes with the page as the footer scrolls away, in screens: exactly with it at first, so
 *  the word and the links never cross, then it lets go, and by the top of the footer it is where the valley had
 *  it. */
const heldBy = (left: number) => left * (1 - smooth(Math.min(1, Math.max(0, (left - 0.3) / 0.65))));

const file = (name: string) => `/valley/${name}`;
/** So many dots across and down. */
type Dots = [number, number];

/** The valley's picture, laid over a canvas that has more pixels than it. The picture may take less than all of its
 *  room: making room is what holds the page up (a tenth of a second at a laptop's size), so the picture gets smaller and
 *  larger inside it. */
class Sheet {
  readonly target = new WebGLRenderTarget(8, 8, { samples: 4 });
  private part = { value: new Vector2(1, 1) };
  private edge = { value: new Vector2() };
  private flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: {
        uPicture: { value: this.target.texture },
        uPart: this.part,
        uEdge: this.edge,
      },
      vertexShader:
        "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader:
        "varying vec2 v; uniform sampler2D uPicture; uniform vec2 uPart, uEdge; void main() { gl_FragColor = vec4(texture2D(uPicture, clamp(v * uPart, uEdge, uPart - uEdge)).rgb, 1.); }",
      depthTest: false,
      depthWrite: false,
    })
  );

  constructor() {
    this.mesh.frustumCulled = false;
  }
  /** The size of the picture, and the most it will have, here or over the lake: there is room from the start. */
  size([width, height]: Dots, [w, h]: Dots) {
    const { target } = this;
    if (target.width < w || target.height < h || target.width * target.height > 2 * w * h)
      target.setSize(w, h);
    target.viewport.set(0, 0, width, height);
    target.scissor.set(0, 0, width, height);
    target.scissorTest = true;
    this.part.value.set(width / target.width, height / target.height);
    this.edge.value.set(0.5 / target.width, 0.5 / target.height);
  }
  lay(renderer: WebGLRenderer) {
    renderer.render(this.mesh, this.flat);
  }
  dispose() {
    this.target.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

async function loadHeights(): Promise<Heights> {
  const res = await fetch(file("height.bin"));
  if (!res.ok || !res.body) throw new Error(`valley: ${res.status}`);
  const raw = res.body.pipeThrough(new DecompressionStream("deflate"));
  return gridHeights(new Uint8Array(await new Response(raw).arrayBuffer()));
}

/** The land as a mesh of `cols` by rows, and where along the valley each row lies. */
function landMesh(heights: Heights, small: boolean) {
  const cols = small ? 210 : 360;
  const rowsAt: number[] = [];
  const close = small ? 0.12 : 0.068;
  for (let y: number = LAND.y0; y < LAND.y1; y += close * Math.max(1, (y - 30) / 5)) rowsAt.push(y);
  const pos = new Float32Array(cols * rowsAt.length * 3);
  let k = 0;
  for (const y of rowsAt) {
    const mid = middle(y);
    for (let i = 0; i < cols; i++) {
      const u = (i / (cols - 1)) * 2 - 1;
      const x = Math.min(LAND.x1, Math.max(LAND.x0, mid + 18 * (0.45 * u + 0.55 * u * u * u)));
      pos[k++] = x;
      pos[k++] = heightAt(heights, x, y);
      pos[k++] = -y;
    }
  }
  const index = new Uint32Array((cols - 1) * (rowsAt.length - 1) * 6);
  k = 0;
  for (let j = 0; j < rowsAt.length - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      const c = a + cols;
      index.set([a, a + 1, c + 1, a, c + 1, c], k);
      k += 6;
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(pos, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  return { geometry, rowsAt, perRow: (cols - 1) * 6 };
}

function flakes(count: number): BufferGeometry {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new BufferAttribute(Float32Array.from({ length: count * 3 }, next), 3)
  );
  g.setAttribute("r", new BufferAttribute(Float32Array.from({ length: count }, next), 1));
  return g;
}

export class ValleyScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(44, 1, NEAR, 200);
  private dome: Mesh;
  private land: ReturnType<typeof landMesh>;
  private target = new Vector3();
  private snow: Points;
  private lake: Lake | null = null;
  /** The lake has been drawn once out of sight: it may be seen. */
  lakeReady = false;
  private village: Village | null = null;
  /** How much of the lake has come, since it was ready. */
  private come = 0;
  /** The view the valley's own camera takes in, in degrees. */
  private fov = 44;
  private uniforms;
  private sheet = new Sheet();
  /** The pictures the graphics card is still busy with. */
  readonly line: Line;
  /** The canvas has more pixels than the valley is drawn with: it goes on the sheet first. */
  private apart = false;
  /** The graphics card would not take one of the shaders: what it paints is missing, and shows black. */
  private refused = false;

  private constructor(
    private renderer: WebGLRenderer,
    private heights: Heights,
    pictures: Picture[],
    private small: boolean
  ) {
    const [slopes, open, noise, rock] = pictures;
    this.line = new Line(renderer.getContext() as WebGL2RenderingContext);
    const uniforms = {
      uTime: { value: 0 },
      uDay: { value: 0 },
      uBreath: { value: 1 },
      uPx: { value: 1 },
      uCam: { value: this.camera.position },
      uNoise: { value: texture(noise, true) },
      uLand: { value: texture(slopes) },
      uOpen: { value: texture(open) },
      uRock: { value: texture(rock, true) },
      uLake: { value: 0 },
      uPlain: { value: plainKept() ? 1 : 0 },
      uVillage: { value: new Vector3(DOOR[0], DOOR[2], 0) },
      uBirds: { value: 0 },
      uDesk: { value: 0 },
      uWord: { value: new Vector4() },
    };
    this.uniforms = uniforms;
    renderer.debug.onShaderError = (gl, program) => {
      this.refused = true;
      console.error("[valley] shader:", gl.getProgramInfoLog(program));
    };
    this.land = landMesh(heights, small);
    const ground = new Mesh(
      this.land.geometry,
      new ShaderMaterial({
        uniforms,
        vertexShader: LAND_VERT,
        fragmentShader: landFrag(small ? 6 : 8),
      })
    );
    this.dome = new Mesh(
      new SphereGeometry(120, 32, 20),
      new ShaderMaterial({
        uniforms,
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: BackSide,
        depthWrite: false,
      })
    );
    this.dome.renderOrder = 1;
    this.snow = new Points(
      flakes(small ? 260 : 700),
      new ShaderMaterial({
        uniforms,
        vertexShader: FLAKE_VERT,
        fragmentShader: FLAKE_FRAG,
        transparent: true,
        depthWrite: false,
      })
    );
    this.snow.renderOrder = 2;
    for (const thing of [ground, this.dome, this.snow]) {
      thing.frustumCulled = false;
      this.scene.add(thing);
    }
  }

  /** Loads the land and gets ready to draw on this canvas. Rejects when this browser or device cannot:
   *  no WebGL, or only a slow imitation of a graphics card (`soft` lets the picture scripts use that). */
  static async load(
    canvas: HTMLCanvasElement,
    small: boolean,
    soft: boolean
  ): Promise<ValleyScene> {
    /* smooth edges on a phone too: the footer's letters are large and plain, and their steps would show */
    const renderer = makeRenderer(canvas, small, soft, true);
    /* asked for beside the land, so the valley never waits for a second trip */
    const far = Village.files();
    const [heights, ...pictures] = await Promise.all([
      loadHeights(),
      picture(file("land.webp")),
      picture(file("open.webp")),
      picture(file("noise.webp")),
      picture(file("rock.webp")),
    ]);
    const it = new ValleyScene(renderer, heights, pictures, small);
    /* the valley is whole without its village, so a village that fails to load never costs the page its valley */
    it.village = await Village.load(it.uniforms, small, far).catch(() => null);
    if (it.village) it.scene.add(it.village.group, it.village.slopes);
    return it;
  }

  /** Gets our cabin ready, for a page that comes down to it. False when it cannot be, or the visitor has gone. */
  async addCabin(page: Page, gone: () => boolean): Promise<boolean> {
    if (!this.village || !(await this.village.near(page, gone))) return false;
    this.village.sink(this.land.geometry.getAttribute("position") as BufferAttribute);
    /* the card reads its new shaders now, while the picture is still, not on the first step of the way */
    await this.renderer.compileAsync(this.scene, this.camera);
    return !gone();
  }

  /** What the valley's own camera sees from its first place, in the village's terms: where the way begins. */
  first(time: number): View {
    const { eye, at } = look(this.heights, 0, time, [0, 0]);
    const metres = (p: readonly number[]): V3 => [
      (p[0] - DOOR[0]) / METRE,
      (p[2] - DOOR[1]) / METRE,
      (-p[1] - DOOR[2]) / METRE,
    ];
    const from = metres(eye);
    const to = metres(at);
    const far = Math.hypot(...to.map((v, i) => v - from[i]));
    return {
      eye: from,
      look: to.map((v, i) => (v - from[i]) / far) as V3,
      fov: this.fov,
      shift: [0, 0],
    };
  }

  /** Gets the footer's lake ready: the one below `p` on the camera's way. False when the visitor has gone. */
  async addLake(p: number, gone: () => boolean): Promise<boolean> {
    const { Lake } = await import("./lake/lake");
    if (gone()) return false;
    const { renderer, scene, uniforms, heights, dome, snow, small } = this;
    const y = look(heights, p, 0, [0, 0]).eye[1];
    this.lake = await Lake.load({ renderer, scene, uniforms, heights, dome, snow, small }, y, gone);
    return !!this.lake;
  }

  /** Everything the graphics card meets for the first time over the lake, one small piece at a time: it builds what draws a
   *  thing only when that is first drawn, and all of it at once stopped the page for a quarter of a second (founder's
   *  Mac, 2026-12-31). True from a piece that spoiled what is on the canvas: draw the picture again right after it. */
  pieces(): (() => boolean)[] {
    const { renderer, scene, camera, sheet, lake } = this;
    if (!lake) return [];
    const small = (part: Object3D, target: WebGLRenderTarget | null) => () => {
      const { visible, frustumCulled } = part;
      part.visible = true;
      part.frustumCulled = false;
      renderer.setRenderTarget(target);
      renderer.render(part, camera);
      renderer.setRenderTarget(null);
      Object.assign(part, { visible, frustumCulled });
      return !target;
    };
    const parts = (root: Object3D) => {
      const all: Object3D[] = [];
      root.traverse((o) => (o instanceof Mesh || o instanceof Points) && all.push(o));
      return all;
    };
    return [
      ...lake.textures().map((t) => () => (renderer.initTexture(t), false)),
      ...parts(scene).map((part) => small(part, sheet.target)),
      ...parts(lake.letters).map((part) => small(part, null)),
      () => (sheet.lay(renderer), true),
    ];
  }

  /** Waits until the graphics card is through with all it was given, without holding the page up. */
  async through(): Promise<void> {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sent = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    /* a card that never answers (taken away) is not waited for */
    for (let n = 0; sent && n < 200 && !gl.isContextLost(); n++) {
      await new Promise((go) => setTimeout(go, 4));
      if (gl.getSyncParameter(sent, gl.SYNC_STATUS) === gl.SIGNALED) break;
    }
    gl.deleteSync(sent);
  }

  /** How many pixels the valley is drawn with, and how many the canvas has: more over the lake, where the word is
   *  drawn at the screen's own sharpness. (At the valley's own size a letter's edge was a blur two or three of the
   *  screen's dots wide; founder, 2026-12-29: "blurry looking and not crisp".) `room`: the most the valley will have, `lake`: how
   *  many the lake will have. */
  size([width, height]: Dots, canvas: Dots, room: Dots, lake: Dots) {
    const { domElement } = this.renderer;
    /* a canvas is made anew whenever it is told its size, even the one it has */
    if (domElement.width !== canvas[0] || domElement.height !== canvas[1])
      this.renderer.setSize(...canvas, false);
    this.apart = canvas[0] !== width || canvas[1] !== height;
    if (this.apart) this.sheet.size([width, height], room);
    this.camera.aspect = canvas[0] / canvas[1];
    this.fov = fovFor(width, height);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height;
    this.lake?.size(...lake);
  }

  /** Brings the camera down to the lake, moves the picture to the page's place for the word, and draws the
   *  lake's own pictures. */
  private overLake({ down, word, left, behind, ...m }: Foot, lean: [number, number]) {
    const { camera, lake, target, uniforms } = this;
    if (!lake || !this.lakeReady) return camera.lookAt(target);
    this.come = m.still ? 1 : Math.min(1, this.come + m.dt / ARRIVE);
    const come = smooth(this.come);
    const k = smooth(down) * come;
    /* it is over the middle of the water before the word comes up */
    const soon = smooth(Math.min(1, down / 0.6)) * come;
    uniforms.uLake.value = soon;
    const toward = (from: number, to: number, share: number) => from + (to - from) * share;
    const { eye, target: at } = lake;
    camera.position.set(
      toward(camera.position.x, eye.x + 0.03 * Math.sin(m.time * 0.3) + lean[0] * 0.16, soon),
      toward(camera.position.y, eye.y + 0.01 * Math.sin(m.time * 0.4), k),
      toward(camera.position.z, eye.z, k)
    );
    target.set(
      toward(target.x, at.x + lean[0] * 0.03, soon),
      toward(target.y, at.y, k),
      toward(target.z, at.z, k)
    );
    camera.up.x *= 1 - k;
    camera.lookAt(target);
    const { aspect } = camera;
    const taken = m.still ? left : lake.rise.left(left, behind);
    const off = (word - footOfWord(camera.fov)) * k + heldBy(taken) * come;
    camera.setViewOffset(aspect, 1, 0, -off, aspect, 1);
    camera.updateMatrixWorld();
    lake.draw(camera, { ...m, foot: word + left, there: soon > 0.98 });
  }

  /** Stands the camera on the way to our cabin. */
  private onWay({ view, lifted, birds }: Visit, lean: [number, number]) {
    const { camera, target } = this;
    const { eye, look: to, fov, shift } = view;
    const place = (p: V3): V3 => p.map((v, i) => v * METRE + DOOR[i]) as V3;
    /* a turn of the pointer moves the eye a hand's width, so the room has depth */
    const by = lifted * 0.12;
    camera.position.set(...place([eye[0] + lean[0] * by, eye[1] - lean[1] * by * 0.6, eye[2]]));
    target.set(...place([eye[0] + to[0] * 5, eye[1] + to[1] * 5, eye[2] + to[2] * 5]));
    camera.up.set(0, 1, 0);
    const away = Math.hypot(eye[0], eye[1], eye[2]) * METRE;
    camera.near = Math.min(NEAR, Math.max(NEAR_INDOORS, away * 0.03));
    camera.fov = fov;
    camera.lookAt(target);
    camera.setViewOffset(camera.aspect, 1, -shift[0], shift[1], camera.aspect, 1);
    this.uniforms.uVillage.value.z = lifted;
    this.village?.fly(birds);
  }

  draw({ time, p, day, lean, foot, visit }: Moment) {
    const { eye, at, roll } = look(this.heights, p, time, lean);
    this.camera.position.set(eye[0], eye[2], -eye[1]);
    this.camera.up.set(roll, 1, 0);
    this.target.set(at[0], at[2], -at[1]);
    this.uniforms.uDay.value = day;
    this.uniforms.uTime.value = time;
    this.uniforms.uBreath.value = 1 + 0.1 * Math.sin(time * 0.13);
    if (visit) this.onWay(visit, lean);
    this.behind(this.camera.position.z);
    if (visit) this.uniforms.uLake.value = 0;
    else if (foot && foot.down > 0) this.overLake(foot, lean);
    else {
      this.uniforms.uLake.value = 0;
      this.lake?.hide();
      if (this.camera.view) this.camera.clearViewOffset();
      this.camera.lookAt(this.target);
    }
    this.village?.show(this.uniforms.uLake.value < 0.02);
    this.village?.from(this.camera.position.z, !!this.uniforms.uPlain.value);
    this.dome.position.copy(this.camera.position);
    this.paint();
  }

  private paint() {
    const { renderer, scene, camera, sheet, lake } = this;
    if (!this.apart) return renderer.render(scene, camera);
    const valley = () => {
      renderer.setRenderTarget(sheet.target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      sheet.lay(renderer);
    };
    if (!lake || !this.uniforms.uLake.value) return valley();
    lake.apart(camera, () => {
      valley();
      /* the word goes on top of the picture */
      renderer.autoClear = false;
    });
    renderer.autoClear = true;
  }

  /** Draws a moment over the lake that nobody sees: the next picture is drawn over it before the page is shown again. */
  rehearse(m: Moment) {
    this.lakeReady = true;
    this.draw(m);
    this.lake?.hide();
    this.come = 0;
    this.lakeReady = false;
  }

  /** From now on the lighter drawing (plain.ts). */
  lighten() {
    if (this.uniforms.uPlain.value) return;
    this.uniforms.uPlain.value = 1;
    keepPlain();
  }

  /** True while the letters are on their way up or down. */
  get rising(): boolean {
    return !!this.lake?.rise.moving;
  }

  /** True while the whole word stands. */
  get risen(): boolean {
    return !!this.lake?.rise.up;
  }

  /** True when the last picture is not one to show: the canvas is lost, or a part of it could not be painted. */
  blank(): boolean {
    return this.refused || this.renderer.getContext().isContextLost();
  }

  /** What lies behind the camera is not drawn. */
  private behind(z: number) {
    const { geometry, rowsAt, perRow } = this.land;
    const from = Math.max(0, rowsAt.findIndex((y) => y > -z - 0.6) - 1);
    geometry.setDrawRange(from * perRow, Infinity);
  }

  /** Waits for the graphics card to finish, so a picture can be timed. */
  finish() {
    waitForCard(this.renderer);
  }

  dispose() {
    this.lake?.dispose();
    this.sheet.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof Points)) return;
      o.geometry.dispose();
      (o.material as ShaderMaterial).dispose();
    });
    const { uNoise, uLand, uOpen, uRock } = this.uniforms;
    for (const t of [uNoise, uLand, uOpen, uRock]) t.value.dispose();
    this.renderer.dispose();
  }
}
