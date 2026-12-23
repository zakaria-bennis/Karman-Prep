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
  ClampToEdgeWrapping,
  LinearSRGBColorSpace,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  Points,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import { gridHeights, heightAt, look, middle, type Heights } from "./land";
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
}

const file = (name: string) => `/valley/${name}`;

async function picture(name: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = file(name);
  await img.decode();
  return img;
}

async function loadHeights(): Promise<Heights> {
  const res = await fetch(file("height.bin"));
  if (!res.ok || !res.body) throw new Error(`valley: ${res.status}`);
  const raw = res.body.pipeThrough(new DecompressionStream("deflate"));
  return gridHeights(new Uint8Array(await new Response(raw).arrayBuffer()));
}

function texture(img: HTMLImageElement, repeats = false): Texture {
  const t = new Texture(img);
  t.flipY = false;
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = repeats ? RepeatWrapping : ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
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

/** True where the browser only pretends to have a graphics card and draws on the main processor instead (an
 *  old computer, a remote desktop): seconds a picture. The browser's own switch for this
 *  (failIfMajorPerformanceCaveat) lets Chrome's imitation through (measured 2026-12-23), so ask its name. */
function imitation(renderer: WebGLRenderer): boolean {
  const gl = renderer.getContext();
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

export class ValleyScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(44, 1, 0.05, 200);
  private dome: Mesh;
  private land: ReturnType<typeof landMesh>;
  private target = new Vector3();
  private uniforms;

  private constructor(
    private renderer: WebGLRenderer,
    private heights: Heights,
    pictures: HTMLImageElement[],
    small: boolean
  ) {
    renderer.outputColorSpace = LinearSRGBColorSpace;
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
    };
    this.uniforms = uniforms;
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
    const snow = new Points(
      flakes(small ? 260 : 700),
      new ShaderMaterial({
        uniforms,
        vertexShader: FLAKE_VERT,
        fragmentShader: FLAKE_FRAG,
        transparent: true,
        depthWrite: false,
      })
    );
    snow.renderOrder = 2;
    for (const thing of [ground, this.dome, snow]) {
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
    const renderer = new WebGLRenderer({
      canvas,
      antialias: !small,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!soft && imitation(renderer)) {
      renderer.dispose();
      throw new Error("valley: no graphics card");
    }
    const [heights, ...pictures] = await Promise.all([
      loadHeights(),
      picture("land.webp"),
      picture("open.webp"),
      picture("noise.webp"),
    ]);
    return new ValleyScene(renderer, heights, pictures, small);
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = width < height ? 58 : 44;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height;
  }

  draw({ time, p, day, lean }: Moment) {
    const { eye, at, roll } = look(this.heights, p, time, lean);
    this.camera.position.set(eye[0], eye[2], -eye[1]);
    this.camera.up.set(roll, 1, 0);
    this.camera.lookAt(this.target.set(at[0], at[2], -at[1]));
    this.dome.position.copy(this.camera.position);
    this.uniforms.uTime.value = time;
    this.uniforms.uDay.value = day;
    this.uniforms.uBreath.value = 1 + 0.1 * Math.sin(time * 0.13);
    const { geometry, rowsAt, perRow } = this.land;
    const from = Math.max(0, rowsAt.findIndex((y) => y > eye[1] - 0.6) - 1);
    geometry.setDrawRange(from * perRow, Infinity);
    this.renderer.render(this.scene, this.camera);
  }

  /** Waits for the graphics card to finish, so a picture can be timed. */
  finish() {
    this.renderer.getContext().finish();
  }

  dispose() {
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
