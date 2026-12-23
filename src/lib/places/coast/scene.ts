/*
 * The coast: tall cliffs and standing rocks seen from the air just off the shore, gliding along for ever.
 * Night is the minutes after sunset; day is a bright morning.
 *
 * The coastline repeats every 3 kilometres without a seam (it takes about ten minutes to pass once), and
 * everything that moves is worked out from the time alone, wrapped inside its own motion, so nothing jumps.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  Points,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Sphere,
  SphereGeometry,
  Vector3,
} from "three";
import {
  makeRenderer,
  picture,
  placeFile,
  type LoadPlace,
  type PlaceMoment,
} from "@/lib/places/kit";
import { SKY_FRAG, SKY_VERT } from "./air";
import { LAND_VERT, landFrag } from "./land";
import { BEAT, SEA_VERT, SWELL, seaFrag } from "./sea";
import { joinUp, loadPhase, loadShape, MAP, together, type Sheet } from "./shape";
import { SPRAY_FRAG, SPRAY_VERT, sprayPoints } from "./spray";
import { SmallWaves } from "./swell";

const PERIOD = MAP.period;
const PACE = 5; // metres a second
const START = 560; // where along the coast the clock starts
const PIECE = 96; // columns of the cliff wall drawn as one piece

/** The eye's path: along the coast, easing in and out with it. It closes on itself after one period. */
function path(x: number) {
  const a = (x / PERIOD) * 2 * Math.PI;
  return { z: -362 - 20 * Math.sin(a * 2 + 0.6), y: 84 + 9 * Math.sin(a * 3 + 1) };
}

/** Rings of water around the eye, close together near it and far apart far off, ahead only. */
function water(small: boolean): BufferGeometry {
  const rings = small ? 120 : 210;
  const spokes = small ? 110 : 190;
  const pos = new Float32Array((rings + 1) * (spokes + 1) * 3);
  const index = new Uint32Array(rings * spokes * 6);
  let k = 0;
  for (let i = 0; i <= rings; i++) {
    const r = 60 * (34000 / 60) ** ((i / rings) ** 1.25);
    for (let j = 0; j <= spokes; j++) {
      const a = (j / spokes - 0.5) * 2.5;
      pos[k++] = Math.cos(a) * r;
      k++;
      pos[k++] = Math.sin(a) * r;
    }
  }
  k = 0;
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < spokes; j++) {
      const a = i * (spokes + 1) + j;
      const b = a + spokes + 1;
      index.set([a, b, a + 1, a + 1, b, b + 1], k);
      k += 6;
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

/** One piece of rock at three finenesses, and how far along the coast it stands. */
interface Piece {
  mesh: Mesh;
  fine: BufferGeometry[];
  at: Vector3;
}

function pieces(sheets: Sheet[], material: ShaderMaterial): Piece[] {
  const all: Piece[] = [];
  for (const { part, geometry } of sheets) {
    const wall = part.cols > 1000;
    const wide = wall ? PIECE : part.cols;
    for (let from = 0; from < part.cols; from += wide) {
      const fine = [1, 2, 4].map((step) => {
        const g = new BufferGeometry();
        for (const name of ["position", "uv"]) g.setAttribute(name, geometry.getAttribute(name));
        g.setIndex(joinUp(part.cols, part.rows, from, from + wide, step));
        return g;
      });
      const ball = around(geometry, fine[2]);
      for (const g of fine) g.boundingSphere = ball;
      for (let lap = 0; lap < 3; lap++) {
        const mesh = new Mesh(fine[0], material);
        mesh.position.x = lap * PERIOD;
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        all.push({ mesh, fine, at: ball.center.clone().add(mesh.position) });
      }
    }
  }
  return all;
}

function around(all: BufferGeometry, some: BufferGeometry): Sphere {
  const pos = all.getAttribute("position");
  const index = some.getIndex();
  const points: Vector3[] = [];
  if (index)
    for (let i = 0; i < index.count; i += 3)
      points.push(new Vector3().fromBufferAttribute(pos as BufferAttribute, index.getX(i)));
  const ball = new Sphere().setFromPoints(points);
  ball.radius += 20;
  return ball;
}

export const load: LoadPlace = async (canvas, small, soft) => {
  const renderer = makeRenderer(canvas, small, soft);
  const file = (name: string) => picture(placeFile("coast", name));
  const [sheets, phase, rock, light, shore, wet, noise, foam] = await Promise.all([
    loadShape(),
    loadPhase(),
    file("rock.webp"),
    file("light.webp"),
    file("sea.webp"),
    file("water.webp"),
    file("noise.webp"),
    file("foam.webp"),
  ]);
  const scene = new Scene();
  const camera = new PerspectiveCamera(44, 1, 4, 45000);
  const waves = new SmallWaves(PERIOD / 13, [SWELL.x, SWELL.z], 0.115);
  const uniforms = {
    uTime: { value: 0 },
    uDay: { value: 0 },
    uPx: { value: 1 },
    uSwell: { value: 0 },
    uCam: { value: camera.position },
    uNoise: { value: together(noise, 3, true) },
    uRock: { value: together(rock, 3) },
    uLight: { value: together(light, 4) },
    uShore: { value: together(shore, 1) },
    uWater: { value: together(wet, 4) },
    uFoam: { value: together(foam, 1, true) },
    uPhase: { value: phase },
    uSmall: { value: waves.texture },
  };
  const paint = (vertexShader: string, fragmentShader: string, more = {}) =>
    new ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...more });

  const land = pieces(sheets, paint(LAND_VERT, landFrag(small), { side: DoubleSide }));
  for (const { mesh } of land) scene.add(mesh);
  const sea = new Mesh(water(small), paint(SEA_VERT, seaFrag(small), { side: DoubleSide }));
  sea.renderOrder = 1;
  const dome = new Mesh(
    new SphereGeometry(40000, 48, 32),
    paint(SKY_VERT, SKY_FRAG, { side: BackSide, depthWrite: false })
  );
  dome.renderOrder = 2;
  const spray = new Points(
    sprayPoints(sheets, small),
    paint(SPRAY_VERT, SPRAY_FRAG, { transparent: true, depthWrite: false })
  );
  spray.renderOrder = 3;
  for (const thing of [sea, dome, spray]) {
    thing.frustumCulled = false;
    scene.add(thing);
  }

  const target = new Vector3();
  let tall = false;
  const rate = (2 * Math.PI) / BEAT;
  const across = ((2 * Math.PI) / SWELL.length) * SWELL.x * PERIOD;

  return {
    size(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      tall = width < height;
      camera.fov = tall ? 56 : 44;
      camera.updateProjectionMatrix();
      uniforms.uPx.value = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
    draw({ time, day, lean }: PlaceMoment) {
      const gone = START + time * PACE;
      const lap = Math.floor(gone / PERIOD);
      const x = gone - lap * PERIOD;
      const { y, z } = path(x);
      camera.position.set(x, y + 1.2 * Math.sin(time * 0.21) - lean[1] * 3, z + lean[0] * 5);
      const turn = (tall ? -0.1 : 0.07) + 0.035 * Math.sin(time * 0.017) + lean[0] * 0.03;
      const down = (tall ? -0.13 : -0.115) + 0.008 * Math.sin(time * 0.05) - lean[1] * 0.02;
      camera.up.set(0, 1, 0.006 * Math.sin(time * 0.11));
      camera.lookAt(
        target
          .set(Math.cos(turn), Math.tan(down), Math.sin(turn))
          .multiplyScalar(100)
          .add(camera.position)
      );
      dome.position.set(x, 0, z);
      uniforms.uTime.value = time % 1000000;
      uniforms.uDay.value = day;
      // the swell's clock, wrapped after 64 swells (sea.ts gives each of the 64 its own size)
      const beats = time * rate - lap * across;
      const wrap = 64 * 2 * Math.PI;
      uniforms.uSwell.value = ((beats % wrap) + wrap) % wrap;
      waves.update(time);
      for (const { mesh, fine, at } of land) {
        const away = Math.hypot(at.x - x, at.z - z);
        mesh.visible = at.x > x - 260 && away < 7000;
        const level = (away < 480 ? 0 : away < 1300 ? 1 : 2) + (small ? 1 : 0);
        mesh.geometry = fine[Math.min(level, 2)];
      }
      renderer.render(scene, camera);
    },
    finish() {
      renderer.getContext().finish();
    },
    dispose() {
      for (const { fine } of land) for (const g of fine) g.dispose();
      for (const thing of [sea, dome, spray]) thing.geometry.dispose();
      scene.traverse((o) => {
        if (o instanceof Mesh || o instanceof Points) (o.material as ShaderMaterial).dispose();
      });
      for (const u of Object.values(uniforms))
        if (typeof u.value === "object" && "dispose" in u.value) u.value.dispose();
      renderer.dispose();
    },
  };
};
