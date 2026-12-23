/*
 * The sea of clouds: a slow, endless flight just over the clouds, past the few mountain tops that stand out of
 * them. What each step paints is in shader.ts; the land and the flight are in land.ts.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Data3DTexture,
  DataTexture,
  DepthTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Mesh,
  NearestFilter,
  NoBlending,
  PerspectiveCamera,
  Points,
  RedFormat,
  RepeatWrapping,
  RGFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type IUniform,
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
import { GRID, PIECE, TILE, WAY, facing, flight, gridHeights, nearness, piece, wrap } from "./land";
import {
  FINAL_FRAG,
  FULL_VERT,
  LAND_FRAG,
  LAND_VERT,
  MAP_FRAG,
  REACH_FRAG,
  SKY_FRAG,
  STAR_FRAG,
  STAR_VERT,
  marchFrag,
} from "./shader";

const file = (name: string) => placeFile("clouds", name);
const NEAR = 0.05;
const FAR = 90;

/** How the layers of cloud slide over one another, in squares a second (each repeats at 1). */
const SLIDES = [
  [0.00006, -0.00011],
  [-0.0004, 0.0003],
  [0.00019, -0.0003],
  [-0.00062, 0.00088],
  [0.0011, -0.0016],
] as const;
/** How the small billows rise and roll. */
const BOILS = [
  [0.0011, -0.0014, -0.0021],
  [0.0031, -0.0045, -0.0078],
] as const;
/** The far stars' shimmer repeats after this many seconds, on a whole number of beats. */
const SHIMMER = 40;

async function loadHeights(): Promise<Float32Array> {
  const res = await fetch(file("land.bin"));
  if (!res.ok || !res.body) throw new Error(`clouds: ${res.status}`);
  const raw = res.body.pipeThrough(new DecompressionStream("deflate"));
  return gridHeights(new Uint8Array(await new Response(raw).arrayBuffer()));
}

/** The cube of small billows, put back together from its picture: 96 slices, twelve across, eight down. */
function cube(img: HTMLImageElement): Data3DTexture {
  const n = 96;
  const cut = n + 16; // each slice repeats eight more of itself all around
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(img, 0, 0);
  const from = pen.getImageData(0, 0, img.width, img.height).data;
  const data = new Uint8Array(n * n * n);
  for (let z = 0, k = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        data[k++] =
          from[((Math.floor(z / 12) * cut + 8 + y) * img.width + (z % 12) * cut + 8 + x) * 4];
  const t = new Data3DTexture(data, n, n, n);
  t.format = RedFormat;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

function numbers(data: Uint8Array, size: number, format: typeof RedFormat | typeof RGFormat) {
  const t = new DataTexture(data, size, size, format);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** The Milky Way's line across the sky: it rises from the horizon a little right of the way ahead and leans
 *  over to the left. `band` is the point at its middle, `across` is square to it. */
function milkyWay(tall: boolean) {
  const at = (right: number, up: number) => {
    const r = (right * Math.PI) / 180;
    const u = (up * Math.PI) / 180;
    const [x, y] = WAY;
    return new Vector3(
      (x * Math.cos(r) + y * Math.sin(r)) * Math.cos(u),
      (y * Math.cos(r) - x * Math.sin(r)) * Math.cos(u),
      Math.sin(u)
    );
  };
  const low = tall ? at(13, 0) : at(27, 0);
  const high = tall ? at(-12, 48) : at(-9, 44);
  const across = new Vector3().crossVectors(low, high).normalize();
  // the bright part of the picture (0.30 along it) stands a little above the horizon
  const band = low
    .clone()
    .applyAxisAngle(across, ((tall ? 17 : 13) * Math.PI) / 180 + 0.2 * 1.745)
    .normalize();
  return { band, across };
}

/** Stars as the eye finds them: a few bright, very many faint, thicker along the Milky Way. */
function stars(count: number, band: Vector3, across: Vector3): BufferGeometry {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const position = new Float32Array(count * 3);
  const star = new Float32Array(count * 4);
  const d = new Vector3();
  for (let i = 0; i < count; ) {
    d.set(next() * 2 - 1, next() * 2 - 1, next());
    const l = d.length();
    if (l > 1 || l < 0.1) continue;
    d.divideScalar(l);
    if (d.x * WAY[0] + d.y * WAY[1] < -0.1) continue;
    const off = d.dot(across);
    if (next() > 0.28 + 0.72 * Math.exp(-off * off * 40)) continue;
    d.toArray(position, i * 3);
    const bright = 0.075 * Math.pow(Math.max(next(), 0.0006), -0.42);
    star.set([Math.min(1.25, bright), next(), next(), 0.5], i * 4);
    i++;
  }
  void band;
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(position, 3));
  g.setAttribute("star", new BufferAttribute(star, 4));
  return g;
}

interface Rock {
  mesh: Mesh;
  /** The same piece of land, finer to coarser. */
  shapes: BufferGeometry[];
  middle: [number, number];
}

class Clouds implements Place {
  private scene = new Scene();
  private camera = new PerspectiveCamera(44, 1, NEAR, FAR);
  private flat = new Scene();
  private sheet: Mesh;
  private rocks: Rock[] = [];
  private map: WebGLRenderTarget;
  private reach: WebGLRenderTarget;
  private full: WebGLRenderTarget;
  private half: WebGLRenderTarget;
  private steps: Record<"map" | "reach" | "march" | "final", ShaderMaterial>;
  private starry: Points;
  private sky: Mesh;
  private tall = false;
  private target = new Vector3();
  private u: Record<string, IUniform>;

  constructor(
    private renderer: WebGLRenderer,
    heights: Float32Array,
    pictures: HTMLImageElement[],
    private small: boolean
  ) {
    const [dome, soft, puff, milky, sunny, level, rock] = pictures;
    renderer.autoClear = false;
    const target = (size: number, mips: boolean) => {
      const t = new WebGLRenderTarget(size, size, {
        type: HalfFloatType,
        depthBuffer: false,
        generateMipmaps: mips,
        minFilter: mips ? LinearMipmapLinearFilter : LinearFilter,
      });
      t.texture.wrapS = t.texture.wrapT = RepeatWrapping;
      return t;
    };
    this.map = target(small ? 512 : 1024, true);
    this.reach = target(small ? 256 : 512, false);
    const depth = new DepthTexture(1, 1, FloatType);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.full = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      samples: small ? 2 : 4,
      depthTexture: depth,
    });
    this.half = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
    this.half.texture.minFilter = this.half.texture.magFilter = NearestFilter;
    const softly = texture(soft, true);
    const { band, across } = milkyWay(false);
    this.u = {
      uDay: { value: 0 },
      uCam: { value: this.camera.position },
      uLook: { value: new Matrix3() },
      uWide: { value: new Vector2() },
      uPlanes: { value: new Vector2(NEAR, FAR) },
      uHalf: { value: new Vector2() },
      uPx: { value: 1 },
      uTwinkle: { value: 0 },
      uSlide: { value: SLIDES.map(() => new Vector2()) },
      uBoil: { value: BOILS.map(() => new Vector3()) },
      uHigh: { value: new Vector2() },
      uBand: { value: band },
      uAcross: { value: across },
      uDome: { value: texture(dome, true) },
      uSoft: { value: softly },
      uPuff: { value: cube(puff) },
      uMilky: { value: texture(milky) },
      uSunny: { value: texture(sunny, true) },
      uRock: { value: texture(rock, true) },
      uLevel: { value: texture(level, true) },
      uFace: {
        value: numbers(facing(heights, small ? 1024 : GRID), small ? 1024 : GRID, RGFormat),
      },
      uNear: { value: numbers(nearness(heights, 256), 256, RedFormat) },
      uMap: { value: this.map.texture },
      uReach: { value: this.reach.texture },
      uScene: { value: this.full.texture },
      uDepth: { value: depth },
      uClouds: { value: this.half.texture },
    };
    const sheet = new BufferGeometry();
    sheet.setAttribute(
      "position",
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
    );
    const paint = (fragmentShader: string) =>
      new ShaderMaterial({
        uniforms: this.u,
        vertexShader: FULL_VERT,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        blending: NoBlending,
      });
    this.steps = {
      map: paint(MAP_FRAG),
      reach: paint(REACH_FRAG),
      march: paint(marchFrag(small ? 72 : 96)),
      final: paint(FINAL_FRAG),
    };
    this.sheet = new Mesh(sheet, this.steps.map);
    this.sheet.frustumCulled = false;
    this.flat.add(this.sheet);

    this.sky = new Mesh(sheet, paint(SKY_FRAG));
    this.sky.renderOrder = -2;
    this.starry = new Points(
      stars(small ? 2200 : 5200, band, across),
      new ShaderMaterial({
        uniforms: this.u,
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        depthTest: false,
        depthWrite: false,
        transparent: false,
        blending: AdditiveBlending,
      })
    );
    this.starry.renderOrder = -1;
    this.sky.frustumCulled = this.starry.frustumCulled = false;
    this.scene.add(this.sky, this.starry);
    this.addLand(heights);
  }

  /** The land in pieces, each as often as the square repeats within sight. */
  private addLand(heights: Float32Array) {
    const material = new ShaderMaterial({
      uniforms: this.u,
      vertexShader: LAND_VERT,
      fragmentShader: LAND_FRAG,
      side: 2,
    });
    const across = GRID / PIECE;
    const wide = TILE / across;
    for (let py = 0; py < across; py++)
      for (let px = 0; px < across; px++) {
        const shapes: BufferGeometry[] = [];
        for (const by of this.small ? [2, 4, 8] : [1, 2, 4]) {
          const p = piece(heights, px, py, by);
          if (!p) break;
          const g = new BufferGeometry();
          g.setAttribute("position", new BufferAttribute(p.position, 3));
          g.setIndex(new BufferAttribute(p.index, 1));
          g.computeBoundingSphere();
          shapes.push(g);
        }
        if (shapes.length < 3) continue;
        for (let cy = -1; cy <= 2; cy++)
          for (let cx = -1; cx <= 2; cx++) {
            const mesh = new Mesh(shapes[2], material);
            mesh.position.set(px * wide + cx * TILE, py * wide + cy * TILE, 0);
            this.scene.add(mesh);
            this.rocks.push({
              mesh,
              shapes,
              middle: [mesh.position.x + wide / 2, mesh.position.y + wide / 2],
            });
          }
      }
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.full.setSize(width, height);
    const part = this.small ? 0.5 : 0.62;
    const w = Math.ceil(width * part);
    const h = Math.ceil(height * part);
    this.half.setSize(w, h);
    this.u.uHalf.value.set(w, h);
    this.u.uPx.value = height;
    this.tall = width < height;
    this.camera.aspect = width / height;
    this.camera.fov = this.tall ? 56 : 44;
    this.camera.updateProjectionMatrix();
    const up = Math.tan((this.camera.fov * Math.PI) / 360);
    this.u.uWide.value.set(up * this.camera.aspect, up);
    const { band, across } = milkyWay(this.tall);
    this.u.uBand.value.copy(band);
    this.u.uAcross.value.copy(across);
  }

  private paint(step: keyof Clouds["steps"], to: WebGLRenderTarget | null) {
    this.sheet.material = this.steps[step];
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.flat, this.camera);
  }

  draw({ time, day, lean }: PlaceMoment) {
    const { eye, ahead, roll } = flight(time, lean, this.tall);
    const { camera, u } = this;
    camera.position.set(...eye);
    camera.up.set(roll * WAY[1], -roll * WAY[0], 1);
    camera.lookAt(this.target.set(...ahead).add(camera.position));
    camera.updateMatrixWorld();
    u.uLook.value.setFromMatrix4(camera.matrixWorld);
    u.uDay.value = day;
    SLIDES.forEach(([x, y], i) => u.uSlide.value[i].set(wrap(x * time, 1), wrap(y * time, 1)));
    BOILS.forEach(([x, y, z], i) =>
      u.uBoil.value[i].set(wrap(x * time, 1), wrap(y * time, 1), wrap(z * time, 1))
    );
    u.uHigh.value.set(wrap(time * 0.0002, 1), wrap(time * -0.0003, 1));
    u.uTwinkle.value = (wrap(time, SHIMMER) / SHIMMER) * Math.PI * 2;
    this.starry.visible = day < 0.99;
    for (const { mesh, shapes, middle } of this.rocks) {
      const away = Math.hypot(middle[0] - eye[0], middle[1] - eye[1]);
      mesh.visible = away < 52;
      mesh.geometry = shapes[away < 7.5 ? 0 : away < 15 ? 1 : 2];
    }
    this.paint("map", this.map);
    this.paint("reach", this.reach);
    this.renderer.setRenderTarget(this.full);
    this.renderer.clear();
    this.renderer.render(this.scene, camera);
    this.paint("march", this.half);
    this.paint("final", null);
  }

  finish() {
    this.renderer.getContext().finish();
  }

  dispose() {
    const shapes = new Set<BufferGeometry>([this.sheet.geometry, this.starry.geometry]);
    for (const rock of this.rocks) rock.shapes.forEach((s) => shapes.add(s));
    shapes.forEach((s) => s.dispose());
    const paints = [...Object.values(this.steps), this.sky.material, this.starry.material];
    if (this.rocks[0]) paints.push(this.rocks[0].mesh.material);
    for (const m of paints) (m as ShaderMaterial).dispose();
    for (const { value } of Object.values(this.u))
      if ((value as Texture | null)?.isTexture) (value as Texture).dispose();
    for (const t of [this.map, this.reach, this.full, this.half]) t.dispose();
    this.renderer.dispose();
  }
}

export const load: LoadPlace = async (canvas, small, soft) => {
  const renderer = makeRenderer(canvas, small, soft);
  if (!renderer.extensions.has("EXT_color_buffer_float")) {
    renderer.dispose();
    throw new Error("clouds: this graphics card cannot keep the light");
  }
  const names = ["dome", "soft", "puff", "milky", "sun", "level", "rock"];
  const [heights, ...pictures] = await Promise.all([
    loadHeights(),
    ...names.map((name) => picture(file(`${name}.webp`))),
  ]);
  return new Clouds(renderer, heights, pictures, small);
};
