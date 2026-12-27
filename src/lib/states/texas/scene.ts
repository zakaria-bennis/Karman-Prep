/*
 * Enchanted Rock, in the Texas Hill Country: one bare dome of pink granite over oak country. The visitor starts
 * among the bluebonnets at its foot, the state flower, where a mockingbird, the state bird, sits on a live oak
 * branch. As the page is read they walk round the west side and up the rock, and the country falls away below.
 * On top are the pools that hold rain for a few weeks; past them, at the page's end, Karman's valley opens. The
 * park is a dark-sky park, so by night there is no light but the stars, and the bird sleeps.
 * How the land lies is in land.ts, what stands on it in shapes.ts, what it looks like in shaders.ts, and when it
 * draws in ../engine.ts.
 */
import {
  BackSide,
  type BufferGeometry,
  DoubleSide,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
  type IUniform,
  type WebGLRenderer,
} from "three";
import { makeRenderer } from "@/lib/places/kit";
import { dice, mix, smooth } from "../numbers";
import { many, put, type Spot, type V } from "../pieces";
import type { StateMoment, StateScene } from "../scene";
import { bare, EYE, ground, LITTLE, out, OVER, pool, ROCK, walk } from "./land";
import * as S from "./shaders";
import { bluebonnet, boulder, mockingbird, oak, perch } from "./shapes";

/** The part of the walk the page is read over, in sixths. */
const READ = 6;

const spot = (
  x: number,
  z: number,
  size: number,
  turn: number,
  seed: number,
  sway: number
): Spot => ({
  at: [x, ground(x, z), z],
  size,
  turn,
  seed,
  sway,
});
/** How far a place is from the way the visitor walks. */
function fromWalk(x: number, z: number): number {
  let least = 99;
  for (let u = 0; u <= READ + OVER; u += 0.1) {
    const [wx, wz] = walk(u);
    least = Math.min(least, Math.hypot(x - wx, z - wz));
  }
  return least;
}

/** Live oaks: a few great ones by the start, the rest in motts over the country. None on the bare rock. */
function oaks(count: number): Spot[] {
  const next = dice(1836);
  const by: [number, number, number][] = [
    [-34, -12, 10],
    [-24, 2, 8],
    [-41, -30, 11],
    [27, -4, 8.5],
    [-46, -52, 9],
  ];

  const trees = by.map(([x, z, size], i) => spot(x, z, size, i * 2.1, i * 0.19, 1));
  for (let tries = 0; trees.length < count && tries < 4000; tries++) {
    const x = (next() - 0.5) * 230;
    const z = 26 - next() * 190;
    if (bare(x, z) > 0.02 || out(ROCK, x, z) < 1.08 || out(LITTLE, x, z) < 1.1) continue;
    // in motts: where one grows, more do
    if (next() > smooth(0.42, 0.6, motts(x, z))) continue;
    if (fromWalk(x, z) < 22) continue;
    const size = 5 + next() * 5;
    if (trees.some((t) => Math.hypot(t.at[0] - x, t.at[2] - z) < (t.size + size) * 0.42)) continue;
    trees.push(spot(x, z, size, next() * 6.28, next(), 1));
  }
  return trees;
}
const motts = (x: number, z: number) =>
  0.5 + 0.5 * Math.sin(x * 0.07 + Math.sin(z * 0.05) * 2) * Math.cos(z * 0.06 + 1 + x * 0.02);

/** Bluebonnets in drifts along the first part of the walk. */
function flowers(count: number): Spot[] {
  const next = dice(1901);
  const flowers: Spot[] = [];
  for (let tries = 0; flowers.length < count && tries < count * 30; tries++) {
    // most of them close to where the visitor stands first
    const [wx, wz] = walk(next() ** 1.7 * 1.6);
    const far = 0.5 + next() ** 1.4 * 15;
    const a = next() * 6.28;
    const [x, z] = [wx + Math.cos(a) * far, wz + Math.sin(a) * far * 1.3 - 4];
    if (bare(x, z) > 0.3) continue;
    if (Math.sin(x * 0.5 + z * 0.23) + Math.sin(z * 0.41 - x * 0.19) < -0.5 + next() * 0.8)
      continue;
    flowers.push(spot(x, z, 0.3 + next() * 0.22, next() * 6.28, next(), 1));
  }
  return flowers;
}

/** Boulders: fallen ones round the foot, a few left standing on the rock, and some beside the walk. */
function stones(count: number): Spot[] {
  const next = dice(425);
  const by: [number, number, number][] = [
    [-11.5, -27, 1.5],
    [-13.5, -37, 0.9],
    [-20.5, -45, 1.7],
    [-11, -52, 1.1],
    [-3, -65, 1.4],
    [6.5, -65.5, 0.8],
    [14, -61.5, 1.2],
    [20, -55, 0.9],
    [-21, -20, 1.2],
    [-2, -12, 0.8],
    [1, 0, 0.6],
  ];
  const stones = by.map(([x, z, r], i) => {
    const s = spot(x, z, r, i * 1.7, i * 0.13, 0);
    s.at[1] -= r * 0.1;
    return s;
  });
  for (let tries = 0; stones.length < count && tries < 3000; tries++) {
    const a = next() * 6.28;
    const t = 0.86 + next() ** 2 * 0.3;
    const d = next() < 0.75 ? ROCK : LITTLE;
    const [x, z] = [d.x + Math.cos(a) * d.r * t * 1.05, d.z + Math.sin(a) * d.r * t * 1.05];
    if (fromWalk(x, z) < 2.5 || pool(x, z) > 0) continue;
    const r = 0.4 + next() ** 2 * 1.9;
    const s = spot(x, z, r, next() * 6.28, next(), 0);
    s.at[1] -= r * 0.12;
    stones.push(s);
  }
  return stones;
}

export class TexasScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.05, 700);
  private look = new Vector3();
  private uniforms: Record<string, IUniform>;
  private bird: Record<string, IUniform>;
  private branch: Mesh;
  private birdMesh: Mesh;
  private round: Mesh;
  private tall = false;
  private placed = "";

  private constructor(
    private renderer: WebGLRenderer,
    small: boolean
  ) {
    renderer.setClearColor(0x000000, 0);
    this.uniforms = {
      uTime: { value: 0 },
      uDay: { value: 1 },
      uOpen: { value: 0 },
      uGone: { value: 0 },
      uCam: { value: this.camera.position },
      uRock: { value: new Vector4(ROCK.x, ROCK.z, ROCK.r, ROCK.h) },
    };
    this.bird = {
      uAt: { value: new Vector4() },
      uFluff: { value: 0 },
      uTurn: { value: 0 },
      uTail: { value: 0 },
      uSize: { value: 1 },
    };
    const material = (vertexShader: string, fragmentShader: string, more = {}) =>
      new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, ...more });
    const add = <T extends Mesh>(thing: T, order = 0) => {
      thing.frustumCulled = false;
      thing.renderOrder = order;
      this.scene.add(thing);
      return thing;
    };
    const plants = material(S.PLANT_VERT, S.PLANT_FRAG, { side: DoubleSide });
    const plant = (g: BufferGeometry, spots: readonly Spot[]) =>
      add(new Mesh(many(g, spots), plants));

    this.branch = plant(perch(), [{ at: [0, 0, 0], size: 1, turn: 0, seed: 0.3, sway: 0.3 }]);
    this.birdMesh = add(
      new Mesh(
        mockingbird(!small),
        material(S.BIRD_VERT, S.BIRD_FRAG, {
          uniforms: { ...this.uniforms, ...this.bird },
          side: DoubleSide,
        })
      )
    );

    // the ground: finer where the visitor walks than out where the country only has to be there
    const [across, deep] = small ? [120, 130] : [190, 210];
    const land = new PlaneGeometry(1, 1, across, deep);
    const p = land.getAttribute("position");
    const place: number[] = [];
    // each side of the cloth is stretched out from the rock, so most of its points are on the rock
    const stretch = (k: number) => Math.sign(k) * (Math.abs(k) * 0.42 + Math.abs(k) ** 3 * 0.58);
    for (let i = 0; i < p.count; i++) {
      const x = ROCK.x - 6 + stretch(p.getX(i) * 2) * 230;
      const z = ROCK.z + 8 - stretch(p.getY(i) * 2) * 230;
      p.setXYZ(i, x, ground(x, z), z);
      place.push(bare(x, z), pool(x, z));
    }
    put(land, "place", place, 2);
    land.computeVertexNormals();
    add(new Mesh(land, material(S.LAND_VERT, S.LAND_FRAG)));

    plant(boulder(), stones(small ? 34 : 60));
    plant(oak(!small), oaks(small ? 46 : 90));
    plant(bluebonnet(!small), flowers(small ? 620 : 1000));

    this.round = add(
      new Mesh(
        new SphereGeometry(400, 40, 24),
        material(S.ROUND_VERT, S.ROUND_FRAG, { side: BackSide, depthWrite: false })
      ),
      1
    );
  }

  static load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): TexasScene {
    return new TexasScene(makeRenderer(canvas, small, soft, true), small);
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.tall = width < height;
    this.camera.aspect = width / height;
    this.camera.fov = this.tall ? 58 : 46;
    this.camera.updateProjectionMatrix();
  }

  /** Where the visitor stands and what they look at, `u` sixths along the walk. */
  private stand(u: number, lift = 0): [V, V] {
    const [x, z, lx, up, lz] = walk(u);
    const y = ground(x, z) + EYE + lift;
    // where the screen is narrow, the top of the rock is kept in the picture
    const aim = this.tall ? smooth(2.5, 0, u) : 0;
    return [
      [x, y, z],
      [mix(lx, ROCK.x - 3, aim), y + up + aim * 2.2, lz],
    ];
  }

  draw({ time, p, rise, day, lean }: StateMoment) {
    const { camera, uniforms: u } = this;
    const over = smooth(0, 0.95, rise);
    const [at, to] = this.stand(p * READ + over * OVER, over * 0.8);
    camera.position.set(at[0] + lean[0] * 0.16, at[1] + Math.sin(time * 0.42) * 0.014, at[2]);
    this.look.set(to[0] + lean[0] * 1.4, to[1] - lean[1] * 0.7, to[2]);
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    this.round.position.copy(camera.position);
    this.round.updateMatrixWorld();
    u.uTime.value = time;
    u.uDay.value = day;
    u.uOpen.value = smooth(0.04, 0.58, rise);
    u.uGone.value = smooth(0.64, 1, rise);
    this.sit(time, p, day);
    this.renderer.render(this.scene, camera);
  }

  /** The mockingbird on its branch, close by where the visitor starts; the walk leaves it behind. */
  private sit(time: number, p: number, day: number) {
    const here = p < 0.2;
    this.branch.visible = this.birdMesh.visible = here;
    if (!here) return;
    const key = this.tall ? "tall" : "wide";
    if (this.placed !== key) {
      this.placed = key;
      // set against the first view: to the right of the words, or under them where the screen is narrow
      const [eye, to] = this.stand(0);
      const ahead = new Vector3(to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]).normalize();
      const right = new Vector3().crossVectors(ahead, new Vector3(0, 1, 0)).normalize();
      const [fwd, side, up, size] = this.tall ? [2.9, 0.2, -0.8, 0.8] : [3.1, 1.12, -0.3, 0.95];
      const foot = new Vector3(...eye)
        .addScaledVector(ahead, fwd)
        .addScaledVector(right, side)
        .add(new Vector3(0, up, 0));
      // the branch comes in from the right of the view
      const turn = Math.atan2(right.z, right.x);
      const at = this.branch.geometry.getAttribute("at");
      const own = this.branch.geometry.getAttribute("own");
      at.setXYZW(0, foot.x, foot.y, foot.z, size);
      own.setX(0, turn);
      at.needsUpdate = own.needsUpdate = true;
      (this.bird.uAt.value as Vector4).set(foot.x, foot.y + 0.012 * size, foot.z, turn + 2.75);
      this.bird.uSize.value = size;
    }
    const b = this.bird;
    b.uFluff.value = 1 - day;
    // it looks about, the way a mockingbird does: this way a while, then that
    const slow = Math.sin(time * 0.41) + Math.sin(time * 0.27 + 1.7) * 0.7;
    b.uTurn.value = (0.1 + Math.tanh(slow * 3) * 0.34) * mix(0.05, 1, day);
    const flick = (time / 6.1) % 1;
    b.uTail.value = day * 0.3 * Math.max(0, Math.sin(flick * 26)) * (flick < 0.12 ? 1 : 0);
  }

  finish() {
    this.renderer.getContext().finish();
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        (o.material as ShaderMaterial).dispose();
      }
    });
    this.renderer.dispose();
  }
}
