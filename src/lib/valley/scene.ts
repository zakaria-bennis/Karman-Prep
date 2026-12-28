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
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
  type WebGLRenderer,
} from "three";
import { makeRenderer, picture, texture, type Picture } from "@/lib/places/kit";
import { gridHeights, heightAt, look, middle, type Heights } from "./land";
import type { Lake, LakeMoment } from "./lake/lake";
import { footOfWord, smooth } from "./lake/shape";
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
}

export interface Foot extends LakeMoment {
  down: number;
  /** Where the page keeps room for the word: how far down the screen its foot stands, 0 to 1, once the page has
   *  scrolled to its end. */
  word: number;
  /** How much of the page is left below, in screens. The picture moves with it, so the word keeps its place
   *  among the links. */
  left: number;
}

/** How tall a view the eye takes in, in degrees. */
const fovFor = (width: number, height: number) => (width < height ? 58 : 44);
/** Seconds for the lake to come through the mist when it was ready later than the visitor. */
const ARRIVE = 0.8;
/** How far the picture goes with the page as the footer scrolls away, in screens: exactly with it at first, so
 *  the word and the links never cross, then it lets go, and by the top of the footer it is where the valley had
 *  it. */
const heldBy = (left: number) => left * (1 - smooth(Math.min(1, Math.max(0, (left - 0.3) / 0.65))));

const file = (name: string) => `/valley/${name}`;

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
  private camera = new PerspectiveCamera(44, 1, 0.05, 200);
  private dome: Mesh;
  private land: ReturnType<typeof landMesh>;
  private target = new Vector3();
  private snow: Points;
  private lake: Lake | null = null;
  /** How much of the lake has come, since it was ready. */
  private come = 0;
  private uniforms;
  /** The graphics card would not take one of the shaders: what it paints is missing, and shows black. */
  private refused = false;

  private constructor(
    private renderer: WebGLRenderer,
    private heights: Heights,
    pictures: Picture[],
    private small: boolean
  ) {
    const [slopes, open, noise] = pictures;
    const uniforms = {
      uTime: { value: 0 },
      uDay: { value: 0 },
      uBreath: { value: 1 },
      uPx: { value: 1 },
      uCam: { value: this.camera.position },
      uNoise: { value: texture(noise, true) },
      uLand: { value: texture(slopes) },
      uOpen: { value: texture(open) },
      uLake: { value: 0 },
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
        fragmentShader: landFrag(small ? 12 : 16),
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
    const renderer = makeRenderer(canvas, small, soft, false, true);
    const [heights, ...pictures] = await Promise.all([
      loadHeights(),
      picture(file("land.webp")),
      picture(file("open.webp")),
      picture(file("noise.webp")),
    ]);
    return new ValleyScene(renderer, heights, pictures, small);
  }

  /** Gets the footer's lake ready: the one below `p` on the camera's way. False when the visitor has gone. */
  async addLake(p: number, gone: () => boolean): Promise<boolean> {
    const { Lake } = await import("./lake/lake");
    if (gone()) return false;
    const { renderer, scene, uniforms, heights, dome, snow, small } = this;
    const y = look(heights, p, 0, [0, 0]).eye[1];
    this.lake = await Lake.load({ renderer, scene, uniforms, heights, dome, snow, small }, y, gone);
    if (!this.lake) return false;
    const { width, height } = renderer.domElement;
    this.lake.size(width, height);
    return true;
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = fovFor(width, height);
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height;
    this.lake?.size(width, height);
  }

  /** Brings the camera down to the lake, moves the picture to the page's place for the word, and draws the
   *  lake's own pictures. */
  private overLake({ down, word, left, ...m }: Foot, lean: [number, number]) {
    const { camera, lake, target, uniforms } = this;
    if (!lake) return camera.lookAt(target);
    this.come = m.dt ? Math.min(1, this.come + m.dt / ARRIVE) : 1;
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
    const off = (word - footOfWord(camera.fov)) * k + heldBy(left) * come;
    camera.setViewOffset(aspect, 1, 0, -off, aspect, 1);
    camera.updateMatrixWorld();
    lake.draw(camera, { ...m, up: m.up && soon > 0.98 });
  }

  draw({ time, p, day, lean, foot }: Moment) {
    const { eye, at, roll } = look(this.heights, p, time, lean);
    this.camera.position.set(eye[0], eye[2], -eye[1]);
    this.camera.up.set(roll, 1, 0);
    this.target.set(at[0], at[2], -at[1]);
    this.uniforms.uDay.value = day;
    this.uniforms.uTime.value = time;
    this.uniforms.uBreath.value = 1 + 0.1 * Math.sin(time * 0.13);
    this.behind(this.camera.position.z);
    if (foot && foot.down > 0) this.overLake(foot, lean);
    else {
      this.uniforms.uLake.value = 0;
      this.lake?.hide();
      if (this.camera.view) this.camera.clearViewOffset();
      this.camera.lookAt(this.target);
    }
    this.dome.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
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
    this.renderer.getContext().finish();
  }

  dispose() {
    this.lake?.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof Points)) return;
      o.geometry.dispose();
      (o.material as ShaderMaterial).dispose();
    });
    for (const t of [this.uniforms.uNoise, this.uniforms.uLand, this.uniforms.uOpen])
      t.value.dispose();
    this.renderer.dispose();
  }
}
