// The light on the Library's open book. It was worked out once in Blender (scripts/art/library/book.py), where a low
// evening sun falls on real paper, sheet edges and leather, and is kept as pictures: how much light each point of the
// two open pages has, and the two halves of the binding as they look in it. Here the live book wears them, so it is lit
// as a photograph is and its pages still turn.
import * as THREE from "three";

export const W = 1.55;
export const H = 2.1;
export const T = 0.2;
export const OPEN = 0.24;
/** The bottom of the fold, where every page turns. */
export const FOLD = 0.04 + T - 0.1;
/** How far a page stands above the fold at a distance u (0 at the spine, 1 at the edge). book.py has the same line. */
export const arch = (u: number) => 0.24 * (1 - Math.exp(-u / 0.07)) - 0.13 * u;

export const LEAVES = 5;
const VERT = `varying vec2 vUv; varying vec3 vN, vW;
  void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w; }`;
const CLIP = `uniform vec4 uClip; varying vec2 vUv; varying vec3 vN, vW;
  void clipped() { if (dot(uClip.xyz, vW) + uClip.w < 0.) discard; }`;
const END = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

export interface BookLight {
  /** Set once a picture: where the seam is, and how far over each turning page has gone. */
  uClip: { value: THREE.Vector4 };
  uTurned: { value: number[] };
  left: { value: THREE.Texture | null };
  right: { value: THREE.Texture | null };
}
export const bookLight = (): BookLight => ({
  uClip: { value: new THREE.Vector4() },
  uTurned: { value: Array(LEAVES).fill(0) },
  left: { value: null },
  right: { value: null },
});

/** A printed page. `over` is how far over it has gone: 0 lying on the right, 1 lying on the left. */
export function paper(
  light: BookLight,
  map: THREE.Texture,
  over: { value: number },
  face: "front" | "back"
) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uClip: light.uClip,
      uTurned: light.uTurned,
      uLeft: light.left,
      uRight: light.right,
      uMap: { value: map },
      uOver: over,
    },
    side: face === "front" ? THREE.FrontSide : THREE.BackSide,
    vertexShader: VERT,
    fragmentShader: `${CLIP}
      uniform sampler2D uMap, uLeft, uRight; uniform float uOver; uniform float uTurned[${LEAVES}];
      const vec3 SUN = vec3(-.42, .78, .34);
      vec3 lit(sampler2D t, vec2 at) { vec3 c = texture2D(t, at).rgb; return c * c * 3.75; }
      void main() {
        clipped();
        float u = vUv.x;
        vec3 ink = texture2D(uMap, vec2(${face === "front" ? "u" : "1. - u"}, vUv.y)).rgb;
        /* at rest: the light it was given in Blender, on whichever side it lies */
        vec3 rest = mix(lit(uRight, vec2(u, vUv.y)), lit(uLeft, vec2(1. - u, vUv.y)), smoothstep(.3, .7, uOver));
        /* a page in the air between it and the sun throws its shade on it */
        float side = uOver < .5 ? 1. : -1.;
        for (int i = 0; i < ${LEAVES}; i++) {
          float p = uTurned[i];
          float up = sin(3.14159 * p), tip = cos(${OPEN} + (3.14159 - ${2 * OPEN}) * p) + .16 * up;
          if (abs(p - uOver) > .02) rest *= 1. - .4 * smoothstep(.02, .3, up) * smoothstep(tip + .22, tip - .12, u * side) * step(0., tip * side + .3);
        }
        /* in the air: the sun on it, the sky, and the sun coming through the sheet from behind */
        vec3 n = normalize(vN) * ${face === "front" ? "1." : "-1."};
        float d = dot(n, normalize(SUN));
        vec3 air = vec3(1.5, 1.08, .68) * max(d, 0.) + vec3(1.15, .66, .3) * .62 * max(-d, 0.) + mix(vec3(.36, .27, .17), vec3(.66, .56, .52), .5 + .5 * n.y);
        air *= 1. - .55 * exp(-u * 11.);
        vec3 col = ink * mix(rest, air, smoothstep(0., .14, uOver) * smoothstep(1., .86, uOver));
        gl_FragColor = vec4(col, 1.);
        ${END}
      }`,
  });
}

/** One half of the binding with its block of pages, already in its light. */
function binding(light: BookLight, map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { uClip: light.uClip, uMap: { value: map } },
    side: THREE.DoubleSide,
    vertexShader: VERT,
    fragmentShader: `${CLIP} uniform sampler2D uMap;
      void main() { clipped(); vec3 c = texture2D(uMap, vUv).rgb; gl_FragColor = vec4(c * c * 3., 1.); ${END} }`,
  });
}

/** book.py's own small file: how many points and corners, then places, places on the picture, and corners. */
export function shapeFrom(file: ArrayBuffer) {
  const [points, corners] = new Uint32Array(file, 0, 2);
  const at = new Int16Array(file, 8, points * 3);
  const uv = new Uint16Array(file, 8 + points * 6, points * 2);
  const index = new Uint16Array(file, 8 + points * 10, corners);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.BufferAttribute(
      Float32Array.from(at, (v) => (v / 32767) * 2.5),
      3
    )
  );
  geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(points * 3), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2, true));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  return geo;
}

/** Fetches the light and both halves of the binding; [left, right]. */
export async function lightBook(light: BookLight): Promise<[THREE.Mesh, THREE.Mesh]> {
  const loader = new THREE.TextureLoader();
  const picture = async (name: string) => {
    const t = await loader.loadAsync(`/library/book-${name}.webp`);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const shape = async (name: string) => {
    const got = await fetch(`/library/book-${name}.bin`);
    if (!got.ok) throw new Error(`The book's ${name} half is missing`);
    return shapeFrom(await got.arrayBuffer());
  };
  const [left, right, bodyLeft, bodyRight, shapeLeft, shapeRight] = await Promise.all([
    picture("page-left"),
    picture("page-right"),
    picture("body-left"),
    picture("body-right"),
    shape("left"),
    shape("right"),
  ]);
  light.left.value = left;
  light.right.value = right;
  return [
    new THREE.Mesh(shapeLeft, binding(light, bodyLeft)),
    new THREE.Mesh(shapeRight, binding(light, bodyRight)),
  ];
}
