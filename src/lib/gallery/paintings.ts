/*
 * Paintings for the frames that hold no exhibit and no words (founder, 2026-12-25: "you can just put a painting in
 * them ... make it look lively again, like a museum"). Real ones, free of rights, from the Art Institute of Chicago's
 * open collection (collection.ts names them all). A painting keeps its own shape: whole, in a gold slip on a linen mount that
 * fills the frame. It hangs in the wall's own light, so the sun and the shade lie across it as they do beside it.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  ShaderMaterial,
  Vector2,
  type IUniform,
  type Texture,
} from "three";
import { sheet, type Solid } from "./files";
import { FILM } from "./paint";
import { PAINTINGS, hanging } from "./collection";
import { RADIUS } from "./plan";

/** Where a frame's opening lies in its bay, in meters along the wall and up (hall.py: one_bay). */
export const FRAMES = {
  left: { from: -1.076, to: 1.046 },
  right: { from: 1.374, to: 3.276 },
} as const;
const LOW = 1.114;
const HIGH = 2.966;
/** How far the canvas stands off the wall: behind the frame's lip, in front of the carved corners. */
const OUT = 0.012;
/** The least linen that shows on any side, and the gold slip around the canvas. */
const MOUNT = 0.05;
const SLIP = 0.02;
/** As far in from the opening as the silk's own light is spoiled by the lip, and by the carved corners. */
const EDGE = 0.1;
const CORNER = 0.44;

/** The size a painting hangs at, whole, inside an opening. */
export function hung(shape: number, wide: number, tall: number): [number, number] {
  const w = Math.min(wide - 2 * (MOUNT + SLIP), (tall - 2 * (MOUNT + SLIP)) * shape);
  return [w, w / shape];
}

/**
 * Where a point of the wall lies on its sheet of light: u and v as sums of x along the wall, y up, and one. Found from
 * the silk's own top and bottom edge, so a new drawing of the hall needs nothing changed here.
 */
export function sheetOf({ geometry, mid, half }: Pick<Solid, "geometry" | "mid" | "half">) {
  const at = geometry.getAttribute("position");
  const light = geometry.getAttribute("light");
  const found: number[][] = [];
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [0, 1, 2].map((c) => at.getComponent(i, c) * half[c] + mid[c]);
    if (Math.abs(y - 0.95) > 2e-3 && Math.abs(y - 3.14) > 2e-3) continue;
    if (Math.abs(Math.hypot(x, RADIUS - z) - RADIUS) > 2e-3) continue;
    found.push([Math.atan2(x, RADIUS - z) * RADIUS, y, light.getX(i), light.getY(i)]);
  }
  /* three corners settle it: the lowest left, the lowest right, the highest left */
  const by = (score: (p: number[]) => number) =>
    found.reduce((a, b) => (score(b) > score(a) ? b : a));
  const o = by((p) => -p[0] - p[1] * 9);
  const r = by((p) => p[0] - p[1] * 9);
  const t = by((p) => -p[0] + p[1] * 9);
  return [2, 3].map((c) => {
    const x = (r[c] - o[c]) / (r[0] - o[0]);
    const y = (t[c] - o[c]) / (t[1] - o[1]);
    return [x, y, o[c] - x * o[0] - y * o[1]];
  });
}

/** The paintings of the hall. Each comes once its bay can be seen, and goes again when it cannot. */
export class Paintings {
  readonly group = new Group();
  private there = new Map<number, { mesh: Mesh; pic: Texture | null }>();
  private light: number[][];

  constructor(
    wall: Solid,
    private uniforms: Record<string, IUniform>,
    private small: boolean,
    /** Sends a picture to the graphics card, and has the hall drawn again. */
    private arrived: (t: Texture) => void
  ) {
    this.light = sheetOf(wall);
  }

  /** Hangs what belongs in the bays from `from` on. `place` puts a thing where its bay is. */
  show(from: number, count: number, place: (what: Mesh, bay: number) => void) {
    const wanted = new Set<number>();
    for (let n = from; n < from + count; n++)
      hanging(n)?.forEach((k) => {
        if (wanted.has(k)) return;
        wanted.add(k);
        if (!this.there.has(k)) this.bring(k);
        const it = this.there.get(k)!;
        it.mesh.visible = !!it.pic;
        place(it.mesh, n);
      });
    for (const [k, it] of this.there) if (!wanted.has(k)) this.take(k, it);
  }

  private bring(k: number) {
    const { id, shape } = PAINTINGS[k];
    const uPic: IUniform<Texture | null> = { value: null };
    const mesh = hang(
      k % 2 ? "right" : "left",
      shape,
      this.light,
      { ...this.uniforms, uPic },
      this.small
    );
    const it: { mesh: Mesh; pic: Texture | null } = { mesh, pic: null };
    mesh.visible = false;
    this.there.set(k, it);
    this.group.add(mesh);
    sheet(`painting-${id}${this.small ? "-s" : ""}`)
      .then((t) => {
        if (this.there.get(k) !== it) return t.dispose();
        it.pic = uPic.value = t;
        this.arrived(t);
      })
      /* a lost connection: the frame shows its silk */
      .catch(() => {});
  }

  private take(k: number, it: { mesh: Mesh; pic: Texture | null }) {
    this.there.delete(k);
    this.group.remove(it.mesh);
    it.pic?.dispose();
    it.mesh.geometry.dispose();
    (it.mesh.material as ShaderMaterial).dispose();
  }

  dispose() {
    for (const [k, it] of this.there) this.take(k, it);
  }
}

/** One frame's filling, in its bay's own frame. */
function hang(
  side: keyof typeof FRAMES,
  shape: number,
  light: number[][],
  uniforms: Record<string, IUniform>,
  small: boolean
): Mesh {
  const { from, to } = FRAMES[side];
  const n = 16;
  const spots: number[] = [];
  const flat: number[] = [];
  const order: number[] = [];
  for (let i = 0; i <= n; i++) {
    const x = from + ((to - from) * i) / n;
    const r = RADIUS - OUT;
    for (const y of [LOW, HIGH]) {
      spots.push(Math.sin(x / RADIUS) * r, y, RADIUS - Math.cos(x / RADIUS) * r);
      flat.push(x, y);
    }
    if (i < n) order.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(spots), 3));
  geometry.setAttribute("flat_", new BufferAttribute(new Float32Array(flat), 2));
  geometry.setIndex(order);
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      /* the smaller copy of the light that no longer shows the silk's threads */
      defines: { LOD: small ? "3.5" : "4.5" },
      uniforms: {
        ...uniforms,
        uMiddle: { value: new Vector2((from + to) / 2, (LOW + HIGH) / 2) },
        uOpen: { value: new Vector2((to - from) / 2, (HIGH - LOW) / 2) },
        uHung: { value: new Vector2(...hung(shape, to - from, HIGH - LOW)).multiplyScalar(0.5) },
        uU: { value: light[0] },
        uV: { value: light[1] },
      },
      vertexShader: PAINTING_VERT,
      fragmentShader: PAINTING_FRAG,
    })
  );
  mesh.frustumCulled = false;
  return mesh;
}

const PAINTING_VERT = /* glsl */ `
attribute vec2 flat_;
varying vec2 vFlat;
varying vec3 vWorld;
void main() {
  vFlat = flat_;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const PAINTING_FRAG = /* glsl */ `
precision highp float;
uniform float uDay, uRaw;
uniform vec3 uEye, uU, uV;
uniform vec2 uMiddle, uOpen, uHung;
uniform sampler2D uPic, uLitDay, uLitDusk;
varying vec2 vFlat;
varying vec3 vWorld;
${FILM}
/* one soft look at the wall's light, without the silk's own color and pattern */
vec3 lit(vec2 at) {
  vec2 q = vec2(dot(uU, vec3(at, 1.0)), dot(uV, vec3(at, 1.0)));
  vec3 day = vec3(0.0), dusk = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float turn_ = float(i) * 1.5708 + 0.6;
    vec2 o = i == 0 ? vec2(0.0) : vec2(cos(turn_), sin(turn_)) * 0.0085;
    vec3 a = textureLod(uLitDay, q + o, LOD).rgb, b = textureLod(uLitDusk, q + o, LOD).rgb;
    day += a * a;
    dusk += b * b;
  }
  return mix(dusk * 0.3 / vec3(0.030, 0.046, 0.050), day * 0.6 / vec3(0.78, 0.70, 0.58), uDay);
}
/* The silk is dark under the frame's lip and under the carved corners, which the painting hides: there the light is
   taken from beside them. */
vec3 falls(vec2 p) {
  vec2 in_ = uOpen - ${EDGE.toFixed(2)}, q = clamp(p, -in_, in_);
  vec2 over = abs(q) - (uOpen - ${CORNER.toFixed(2)});
  if (over.x <= 0.0 || over.y <= 0.0) return lit(q + uMiddle);
  vec2 way = sign(q);
  float t = over.x * over.x / (over.x * over.x + over.y * over.y);
  return mix(lit(vec2(q.x - way.x * over.x, q.y) + uMiddle), lit(vec2(q.x, q.y - way.y * over.y) + uMiddle), t);
}
void main() {
  vec2 p = vFlat - uMiddle, in_ = uHung - abs(p);
  float edge = min(in_.x, in_.y);
  vec2 wall = uOpen - abs(p);
  /* linen: threads both ways */
  float near = 1.0 - smoothstep(3.0, 7.0, distance(uEye, vWorld));
  float weave = (sin(p.x * 2600.0) * sin(p.y * 2600.0)) * near;
  vec3 paint = mix(vec3(0.20, 0.185, 0.155), vec3(0.70, 0.64, 0.53), uDay) * (1.0 + 0.05 * weave);
  /* one step of the screen, so that no edge is a staircase */
  float px = max(fwidth(edge), 1e-5);
  /* the slip: a small round of gold leaf, lit from above */
  float slope = clamp(-edge / ${SLIP.toFixed(3)}, 0.0, 1.0) * 2.0 - 1.0;
  vec2 way = in_.x < in_.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y));
  vec3 gold = vec3(0.72, 0.50, 0.21) * (0.87 + 0.5 * slope * way.y + 0.22 * slope * way.x - 0.25 * slope * slope);
  paint = mix(paint, gold, smoothstep(-px, px, edge + ${SLIP.toFixed(3)}));
  vec2 q = p / uHung * vec2(0.5, -0.5) + 0.5;
  vec3 pic = pow(texture2D(uPic, q).rgb, vec3(2.2));
  /* paint has a body: its ridges catch the light from above */
  vec2 e = vec2(0.0, 0.0022);
  float ridge = dot(texture2D(uPic, q - e).rgb - texture2D(uPic, q + e).rgb, vec3(0.33)) * near;
  pic *= 1.0 + clamp(ridge * 0.9, -0.12, 0.12) + 0.025 * weave;
  /* the slip stands a little over the canvas */
  pic *= 1.0 - 0.45 * exp(-max(in_.x, 0.0) * 90.0) - 0.5 * exp(-max(uHung.y - p.y, 0.0) * 60.0);
  float shine = smoothstep(-px, px, edge);
  paint = mix(paint, pic, shine);
  /* the frame's own shade on the mount: deepest under its top */
  paint *= 1.0 - 0.38 * exp(-(uOpen.y - p.y) * 16.0) - 0.26 * exp(-min(wall.x, uOpen.y + p.y) * 26.0);
  vec3 light = falls(p);
  vec3 c = paint * light * mix(0.62, 0.92, uDay);
  /* varnish: a thin veil of the windows across the room, more from the side */
  vec3 eye = normalize(uEye - vWorld), out_ = normalize(vec3(-vWorld.x, 0.0, -vWorld.z));
  float side = pow(1.0 - clamp(dot(eye, out_), 0.0, 1.0), 4.0);
  c += shine * (0.006 + 0.16 * side) * mix(vec3(0.05, 0.08, 0.15), vec3(1.0, 0.96, 0.88), uDay);
  gl_FragColor = uRaw > 0.5 ? vec4(c, 1.0) : vec4(film(c) + (grainy(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;
