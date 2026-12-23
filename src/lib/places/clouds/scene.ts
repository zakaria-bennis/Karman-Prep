/*
 * Above a sea of clouds: Mount Shuksan and Mount Baker, measured and lit beforehand as one picture, with live
 * clouds flowing around them. What each step paints is in shader.ts; the files come from scripts/dev/clouds-*.py.
 */
import {
  Data3DTexture,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  RedFormat,
  RepeatWrapping,
  Scene,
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
import { framing, glide } from "@/lib/places/glide";
import { FINAL_FRAG, FULL_VERT, MAP_FRAG, REACH_FRAG, TILE, WARP_FRAG, marchFrag } from "./shader";

interface PlateInfo {
  width: number;
  height: number;
  top: { day: number; night: number };
}

const file = (name: string) => placeFile("clouds", name);
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The picture's own camera and lights (clouds-scene.py), and the clouds' height (BASE in clouds-bake.py). */
const EYE = 2.45 - 1.86;
const PITCH = -1;
const HALF = 25;
const SUN_LEFT = 96;
const SUN_HIGH = { day: 9, night: 22 };

/** The wind over the clouds, kilometres a second, right and ahead; and how each layer of them strays from it, so
 *  that the heaps change shape as they flow. */
const WIND = [0.0052, 0.0022] as const;
const STRAY = [
  [-0.0022, -0.001],
  [0.0012, -0.0016],
  [0, 0],
  [0.0011, 0.0009],
  [0.0026, 0.0004],
] as const;
/** How fast the small billows rise and roll, in repeats a second, large to small. */
const BOIL = [0.0016, 0.0052, 0.0135] as const;
/** The stars' shimmer repeats after this many seconds, on a whole number of beats. */
const SHIMMER = 40;
/** How far the view drifts, in kilometres: right, ahead, up. */
const DRIFT = [0.03, 0.03, 0.01] as const;
/** How many times that the slow travel goes ahead (glide.ts): to the side the thin spires would smear. */
const WALK = 4;
/** How much of the picture is seen furthest back. */
const ROOM = 0.975;

/** What is left of `a` after whole turns of `n`, never below zero. */
const wrap = (a: number, n: number) => ((a % n) + n) % n;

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

/** A picture that is never drawn smaller than it is. */
function plain(img: HTMLImageElement, exact = false): Texture {
  const t = texture(img);
  t.generateMipmaps = false;
  t.anisotropy = 1;
  t.minFilter = t.magFilter = exact ? NearestFilter : LinearFilter;
  return t;
}

function target(size: number, mips: boolean): WebGLRenderTarget {
  const t = new WebGLRenderTarget(size, size, {
    type: HalfFloatType,
    depthBuffer: false,
    generateMipmaps: mips,
    minFilter: mips ? LinearMipmapLinearFilter : LinearFilter,
  });
  t.texture.wrapS = t.texture.wrapT = RepeatWrapping;
  return t;
}

const STEPS = ["warp", "map", "reach", "march", "final"] as const;
type Step = (typeof STEPS)[number];

class Clouds implements Place {
  private scene = new Scene();
  private eye = new OrthographicCamera();
  private sheet: Mesh;
  private paints: Record<Step, RawShaderMaterial>;
  private targets: Record<Exclude<Step, "final">, WebGLRenderTarget>;
  private u: Record<string, IUniform>;

  constructor(
    private renderer: WebGLRenderer,
    info: PlateInfo,
    pictures: HTMLImageElement[],
    private small: boolean
  ) {
    const [day, night, depth, near, stars, land, dome, soft, puff] = pictures;
    const exact = () => {
      const t = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
      t.texture.minFilter = t.texture.magFilter = NearestFilter;
      return t;
    };
    this.targets = {
      warp: exact(),
      map: target(small ? 512 : 1024, true),
      reach: target(small ? 256 : 512, false),
      march: exact(),
    };
    this.u = {
      uDay: { value: 0 },
      uCam: { value: new Vector3() },
      uDrift: { value: new Vector3() },
      uFrame: { value: new Vector3() },
      uSun: { value: new Vector3() },
      uHalf: { value: Math.tan(radians(HALF)) },
      uPitch: { value: radians(PITCH) },
      uSize: { value: new Vector2() },
      uPart: { value: new Vector2() },
      uPlate: { value: new Vector2(info.width, info.height) },
      uTop: { value: new Vector2(info.top.day, info.top.night) },
      uTwinkle: { value: 0 },
      uSlide: { value: STRAY.map(() => new Vector2()) },
      uMove: { value: new Vector2() },
      uBoil: { value: new Vector3() },
      uPlateDay: { value: plain(day) },
      uPlateNight: { value: plain(night) },
      uDepth: { value: plain(depth, true) },
      uNear: { value: plain(near) },
      uStars: { value: plain(stars) },
      uLand: { value: plain(land) },
      uDome: { value: texture(dome, true) },
      uSoft: { value: texture(soft, true) },
      uPuff: { value: cube(puff) },
      uWarp: { value: this.targets.warp.texture },
      uMap: { value: this.targets.map.texture },
      uReach: { value: this.targets.reach.texture },
      uClouds: { value: this.targets.march.texture },
    };
    const paint = (fragmentShader: string) =>
      new RawShaderMaterial({
        glslVersion: GLSL3,
        uniforms: this.u,
        vertexShader: FULL_VERT,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        blending: NoBlending,
      });
    this.paints = {
      warp: paint(WARP_FRAG),
      map: paint(MAP_FRAG),
      reach: paint(REACH_FRAG),
      march: paint(marchFrag(small ? 80 : 110)),
      final: paint(FINAL_FRAG),
    };
    this.sheet = new Mesh(new PlaneGeometry(2, 2), this.paints.warp);
    this.sheet.frustumCulled = false;
    this.scene.add(this.sheet);
  }

  size(width: number, height: number) {
    const part = this.small ? 0.5 : 0.62;
    const w = Math.ceil(width * part);
    const h = Math.ceil(height * part);
    this.renderer.setSize(width, height, false);
    this.targets.warp.setSize(width, height);
    this.targets.march.setSize(w, h);
    this.u.uSize.value.set(width, height);
    this.u.uPart.value.set(w, h);
  }

  draw({ time, day, lean }: PlaceMoment) {
    const { u } = this;
    u.uDay.value = day;
    const way = glide(time);
    const { ahead, side, up } = way;
    u.uFrame.value.set(...framing(way, ROOM));
    u.uDrift.value.set(
      (side * 1.2 + lean[0] * 0.4) * DRIFT[0],
      ahead * WALK * DRIFT[1],
      (up * 1.2 - lean[1] * 0.4) * DRIFT[2]
    );
    u.uCam.value.set(0, 0, EYE).add(u.uDrift.value);
    const high = radians(SUN_HIGH.night + (SUN_HIGH.day - SUN_HIGH.night) * day);
    const left = radians(SUN_LEFT);
    u.uSun.value.set(
      -Math.sin(left) * Math.cos(high),
      Math.cos(left) * Math.cos(high),
      Math.sin(high)
    );
    const [wx, wy] = WIND;
    STRAY.forEach(([x, y], i) =>
      u.uSlide.value[i].set(wrap((time * (wx + x)) / TILE, 1), wrap((time * (wy + y)) / TILE, 1))
    );
    u.uMove.value.set(wrap(time * wx, TILE), wrap(time * wy, TILE));
    u.uBoil.value.set(...BOIL.map((b) => wrap(-b * time, 1)));
    u.uTwinkle.value = (wrap(time, SHIMMER) / SHIMMER) * Math.PI * 2;
    for (const step of STEPS) {
      this.sheet.material = this.paints[step];
      this.renderer.setRenderTarget(step === "final" ? null : this.targets[step]);
      this.renderer.render(this.scene, this.eye);
    }
  }

  finish() {
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  dispose() {
    this.sheet.geometry.dispose();
    Object.values(this.paints).forEach((m) => m.dispose());
    Object.values(this.targets).forEach((t) => t.dispose());
    for (const { value } of Object.values(this.u))
      if ((value as Texture | null)?.isTexture) (value as Texture).dispose();
    this.renderer.dispose();
  }
}

export const load: LoadPlace = async (canvas, small, soft) => {
  const renderer = makeRenderer(canvas, true, soft); // drawn on flat sheets: there are no edges to smooth
  if (!renderer.extensions.has("EXT_color_buffer_float")) {
    renderer.dispose();
    throw new Error("clouds: this graphics card cannot keep the light");
  }
  const names = ["day", "night", "depth", "near", "stars", "land", "dome", "soft", "puff"];
  const [info, ...pictures] = await Promise.all([
    fetch(file("plate.json")).then((r) => r.json() as Promise<PlateInfo>),
    ...names.map((name) => picture(file(`${name}.webp`))),
  ]);
  return new Clouds(renderer, info, pictures, small);
};
