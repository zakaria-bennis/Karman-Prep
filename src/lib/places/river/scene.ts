/*
 * A river through a deep gorge, flown for ever at a slow bird's pace, behind the portals and the quiz: dusk
 * with the last sun high on one wall (day = 0), or clear green water and warm rock (day = 1).
 * land.ts has the shape and the flight, shader.ts the rock, sky and plants, water.ts the river.
 *
 * The land and its light are worked out once (scripts/dev/river-bake.py, river-tiles.py) and loaded from
 * public/places/river. The river repeats every 128 units exactly. Pieces of it are laid ahead of the camera,
 * fine near it and plain far off; each melts into the plainer shape before it is swapped, so nothing pops.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  DataTexture,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from "three";
import { makeRenderer, picture, placeFile, texture, type LoadPlace, type Place } from "../kit";
import { BEDS, COLS, PERIOD, PIECE, cut, look, ribbon, unpack, weave } from "./land";
import { LAND_FRAG, LAND_VERT, PLANT_FRAG, PLANT_VERT, SKY_FRAG, SKY_VERT } from "./shader";
import { WATER_FRAG, WATER_VERT } from "./water";

const file = (name: string) => placeFile("river", name);
const PIECES = PERIOD / PIECE;
/** How far ahead each fineness reaches, and how many pieces are laid ahead of the camera. */
const REACH = [13, 38, 84, Infinity];
const LAID = 23;
/** The dome of the sky, past everything else. */
const FAR = 400;

async function numbers(name: string): Promise<ArrayBuffer> {
  const res = await fetch(file(name));
  if (!res.ok || !res.body) throw new Error(`river: ${res.status}`);
  return new Response(res.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();
}

/** The bytes of a grey picture. */
function greys(img: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  const { width, height } = Object.assign(canvas, {
    width: img.naturalWidth,
    height: img.naturalHeight,
  });
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("river: no canvas");
  pen.drawImage(img, 0, 0);
  const { data } = pen.getImageData(0, 0, width, height);
  canvas.width = 0;
  return { data, width, height };
}
type Greys = ReturnType<typeof greys>;

function plain(data: Uint8Array, width: number, height: number, acrossToo: boolean): DataTexture {
  const t = new DataTexture(data, width, height);
  t.wrapS = acrossToo ? RepeatWrapping : ClampToEdgeWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Grey pictures lying side by side, packed into the colours of one texture. */
function pack(sources: [Greys, number][], width: number): DataTexture {
  const { height } = sources[0][0];
  const out = new Uint8Array(width * height * 4).fill(255);
  sources.forEach(([from, band], c) => {
    for (let j = 0; j < height; j++)
      for (
        let i = 0, k = j * width * 4 + c, f = (j * from.width + band * width) * 4;
        i < width;
        i++, k += 4, f += 4
      )
        out[k] = from.data[f];
  });
  return plain(out, width, height, false);
}

/** Slopes measured from a square of heights that repeats: (slope across, slope down, height, extra). */
function slopes(
  g: Greys,
  size: number,
  at: number,
  channel: number,
  steep: number,
  extra: (k: number) => number
): DataTexture {
  const out = new Uint8Array(size * size * 4);
  const h = (i: number, j: number) =>
    g.data[(((j + size) % size) * g.width + at + ((i + size) % size)) * 4 + channel];
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      out[k] = 128 + Math.max(-127, Math.min(127, (h(i - 1, j) - h(i + 1, j)) * steep));
      out[k + 1] = 128 + Math.max(-127, Math.min(127, (h(i, j - 1) - h(i, j + 1)) * steep));
      out[k + 2] = h(i, j);
      out[k + 3] = extra((j * g.width + i) * 4);
    }
  return plain(out, size, size, true);
}

/** Two sheets of soft ripples from the noise: the slope of one in red and green, of the other in blue and alpha. */
function ripples(g: Greys): DataTexture {
  const size = g.width;
  const out = new Uint8Array(size * size * 4);
  const h = (i: number, j: number, c: number) =>
    g.data[(((j + size) % size) * size + ((i + size) % size)) * 4 + c];
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++)
      for (let c = 0; c < 2; c++) {
        const steep = c ? 2.2 : 3.2;
        for (const d of [
          h(i - 2, j, c + 1) - h(i + 2, j, c + 1),
          h(i, j - 2, c + 1) - h(i, j + 2, c + 1),
        ])
          out[k++] = 128 + Math.max(-127, Math.min(127, d * steep));
      }
  return plain(out, size, size, true);
}

/** Every plant as one quad: where it stands, which it is, and the light it stands in (river-bake.py). */
function plantMesh(bytes: ArrayBuffer): InstancedBufferGeometry {
  const n = bytes.byteLength / 12;
  const q = new Uint16Array(bytes);
  const at = new Float32Array(n * 4);
  const lit = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const get = (k: number) => q[k * n + i];
    at.set(
      [
        (get(0) / 65535) * 80 - 40,
        (get(1) / 65535) * PERIOD,
        (get(2) / 65535) * 22 - 2,
        (get(3) / 65535) * 2,
      ],
      i * 4
    );
    lit.set([get(4) >> 8, (get(4) & 255) / 255, (get(5) >> 8) / 255, (get(5) & 255) / 255], i * 4);
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("at", new InstancedBufferAttribute(at, 4));
  g.setAttribute("lit", new InstancedBufferAttribute(lit, 4));
  g.instanceCount = n;
  return g;
}

export const load: LoadPlace = async (canvas, small, soft): Promise<Place> => {
  const renderer: WebGLRenderer = makeRenderer(canvas, small, soft);
  const [landBytes, plantBytes, ...pictures] = await Promise.all([
    numbers("land.bin"),
    numbers("trees.bin"),
    ...["slope", "light", "glow", "bed", "rock", "noise", "plants"].map((name) =>
      picture(file(`${name}.webp`))
    ),
  ]);
  const [slope, light, glow, bed, rock, noise, plants] = pictures.map(greys);
  const land = unpack(landBytes);

  const camera = new PerspectiveCamera(50, 1, 0.1, FAR * 1.2);
  const beds = new Uint8Array(BEDS * 4);
  for (let i = 0; i < BEDS; i++) beds.set([land.beds[i], land.beds[BEDS + i], 0, 255], i * 4);
  const bedColours = plain(beds, BEDS, 1, false);
  const mirror = new WebGLRenderTarget(4, 4, {
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  });
  const { height: big } = rock;
  const textures: Record<string, Texture> = {
    uNoise: texture(pictures[5], true),
    uSlope: pack(
      [
        [slope, 0],
        [slope, 1],
        [light, 0],
        [light, 1],
      ],
      COLS * 2
    ),
    uGlow: pack(
      [
        [glow, 0],
        [glow, 1],
        [glow, 2],
      ],
      glow.width / 3
    ),
    uBed: pack(
      [
        [bed, 0],
        [bed, 1],
        [bed, 2],
        [bed, 3],
      ],
      bed.width / 6
    ),
    uRiver: pack(
      [
        [bed, 4],
        [bed, 5],
      ],
      bed.width / 6
    ),
    uRock: slopes(rock, big, 0, 0, 5, () => 255),
    uStones: slopes(
      rock,
      big / 2,
      big,
      0,
      3,
      (k) => rock.data[k + (big + (big / 2) * rock.width) * 4]
    ),
    uRipple: ripples(noise),
    uPlants: sheets(plants),
    uBeds: bedColours,
  };
  const shared = {
    ...Object.fromEntries(Object.entries(textures).map(([k, value]) => [k, { value }])),
    uDay: { value: 0 },
    uEye: { value: new Vector3() },
    uDrift: { value: new Vector4() },
    uFlow: { value: new Vector4() },
    uSway: { value: 0 },
    uTwinkle: { value: 0 },
    uSize: { value: new Vector2() },
    uMirror: { value: mirror.texture },
  };

  // the land: pieces at each fineness, laid out ahead of the camera
  const first = small ? 1 : 0;
  const weaves = [0, 1, 2, 3].map((l) => new BufferAttribute(weave(l), 1));
  const pieces = [0, 1, 2, 3].map((level) =>
    level < first
      ? []
      : cut(land, level).map(({ points, shift }) => {
          const g = new BufferGeometry();
          g.setAttribute("position", new BufferAttribute(points, 3));
          g.setAttribute("shift", new BufferAttribute(shift, 4, true));
          g.setIndex(weaves[level]);
          return g;
        })
  );
  const mist = { MIST: small ? 4 : 7 };
  const paint = (vertexShader: string, fragmentShader: string, defines = {}, more = {}) =>
    new ShaderMaterial({ uniforms: { ...shared, ...more }, vertexShader, fragmentShader, defines });
  const scene = new Scene();
  const upside = new Scene(); // what the river holds: the same land, plainer and the other way up
  const lay = (into: Scene, mirrored: boolean) =>
    Array.from({ length: LAID }, (_, n) => {
      const own = { uMelt: { value: new Vector2(1e6, 2e6) }, uAhead: { value: 0 } };
      const m = paint(LAND_VERT, LAND_FRAG, mirrored ? { MIRROR: 1 } : mist, own);
      m.side = mirrored ? BackSide : DoubleSide;
      const mesh = new Mesh(pieces[3][0], m);
      mesh.renderOrder = n + 1;
      mesh.frustumCulled = false;
      into.add(mesh);
      return { mesh, own };
    });
  const laid = lay(scene, false);
  const laidUpside = lay(upside, true);

  const dome = new SphereGeometry(FAR, 32, 24);
  for (const [into, defines] of [
    [scene, {}],
    [upside, { MIRROR: 1 }],
  ] as const) {
    const m = paint(SKY_VERT, SKY_FRAG, defines);
    m.side = DoubleSide;
    m.depthWrite = false;
    const sky = new Mesh(dome, m);
    sky.frustumCulled = false;
    sky.renderOrder = 100;
    into.add(sky);
  }

  const river = ribbon();
  const face = new BufferGeometry();
  face.setAttribute("position", new BufferAttribute(river.points, 3));
  face.setAttribute(
    "across",
    new BufferAttribute(
      Float32Array.from({ length: river.points.length / 3 }, (_, i) => (i % 9) * 1.25 - 5),
      1
    )
  );
  face.setIndex(new BufferAttribute(river.index, 1));
  for (const lap of [0, PERIOD]) {
    const water = new Mesh(face, paint(WATER_VERT, WATER_FRAG, mist, { uAhead: { value: lap } }));
    (water.material as ShaderMaterial).side = DoubleSide;
    water.frustumCulled = false;
    water.renderOrder = 60;
    scene.add(water);
  }

  const growing = paint(PLANT_VERT, PLANT_FRAG);
  growing.side = DoubleSide;
  growing.alphaToCoverage = !small;
  const plantsMesh = new Mesh(plantMesh(plantBytes), growing);
  plantsMesh.frustumCulled = false;
  plantsMesh.renderOrder = 50;
  scene.add(plantsMesh);

  const at = new Vector3();
  let tall = false;

  /** Lays the pieces out from just behind the camera, each as fine as its distance asks. */
  const place = (s: number) => {
    const from = Math.floor((s - 1.5) / PIECE);
    for (let n = 0; n < LAID; n++) {
      const piece = from + n;
      const lap = Math.floor(piece / PIECES);
      const index = piece - lap * PIECES;
      const far = piece * PIECE - s;
      let level = first;
      while (far >= REACH[level]) level++;
      const { mesh, own } = laid[n];
      mesh.geometry = pieces[level][index];
      own.uAhead.value = lap * PERIOD;
      const end = REACH[level];
      if (end < Infinity) own.uMelt.value.set(end - (level ? 14 : 5), end - 0.2);
      else own.uMelt.value.set(1e6, 2e6);
      const down = laidUpside[n];
      down.mesh.geometry = pieces[far < 26 && !small ? 2 : 3][index];
      down.own.uAhead.value = lap * PERIOD;
    }
  };

  return {
    size(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = w < h;
      camera.fov = tall ? 66 : 50;
      camera.updateProjectionMatrix();
      const part = small ? 0.4 : 0.36;
      mirror.setSize(Math.max(2, Math.round(w * part)), Math.max(2, Math.round(h * part)));
      shared.uSize.value.set(w, h);
    },
    draw({ time, day, lean }) {
      const view = look(time, lean, tall);
      camera.position.set(view.eye[0], view.eye[1], -view.s);
      camera.up.set(view.roll, 1, 0);
      camera.lookAt(at.set(view.at[0], view.at[1], -(view.s + view.ahead)));
      camera.updateMatrixWorld();
      shared.uEye.value.set(view.eye[0], view.s, view.eye[1]);
      shared.uDay.value = day;
      // each wrapped by itself, so nothing loses its exactness after hours
      const round = (seconds: number) => (time / seconds) % 1;
      shared.uDrift.value.set(round(620), round(410), round(900), round(1300));
      shared.uFlow.value.set(round(26), round(34), round(150), round(7));
      shared.uSway.value = (time * 0.55) % (Math.PI * 2);
      shared.uTwinkle.value = (time * 0.35) % (Math.PI * 2);
      place(view.s);
      renderer.setRenderTarget(mirror);
      renderer.render(upside, camera);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    finish() {
      renderer.getContext().finish();
    },
    dispose() {
      for (const s of [scene, upside])
        s.traverse((o) => {
          if (o instanceof Mesh) (o.material as ShaderMaterial).dispose();
        });
      for (const g of [...pieces.flat(), dome, face, plantsMesh.geometry]) g.dispose();
      for (const t of Object.values(textures)) t.dispose();
      mirror.dispose();
      renderer.dispose();
    },
  };
};

/** The plants' three grey pictures, one above the other, as brightness, facing and outline. */
function sheets(g: Greys): DataTexture {
  const height = g.height / 3;
  const out = new Uint8Array(g.width * height * 4).fill(255);
  for (let k = 0; k < g.width * height; k++)
    for (let c = 0; c < 3; c++) out[k * 4 + c] = g.data[(k + c * g.width * height) * 4];
  const t = plain(out, g.width, height, false);
  t.wrapT = ClampToEdgeWrapping;
  return t;
}
