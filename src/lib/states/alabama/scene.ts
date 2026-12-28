/*
 * The Cahaba lilies, Alabama: a wide, shallow river over ledges of rock in Bibb County, and in May thousands of
 * white lilies standing in the running water. The visitor starts at the water among the flowers and wades up the
 * river as the page is read, past one stand after another; a great blue heron fishes beside the first, and a
 * second waits far up the shoals. At the page's end the view lifts over the water and Karman's valley opens up
 * the river. By night the flowers are pale under the moon, the herons sleep and fireflies come out.
 * How the land lies is in land.ts, what stands on it in shapes.ts, what it looks like in shaders.ts, and when it
 * draws in ../engine.ts.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  Points,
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
import { many, type Spot, type V } from "../pieces";
import type { StateMoment, StateScene } from "../scene";
import { bend, cloth, FAR, ground, HALF, lumps, NEAR, plate, WALK, way } from "./land";
import * as S from "./shaders";
import { hardwood, heron, lily, pine } from "./shapes";

const spot = (at: V, size: number, turn: number, seed: number, sway: number): Spot => ({
  at,
  size,
  turn,
  seed,
  sway,
});

/** The stands the visitor wades past: how far to the side of their way, where along the river, how wide, and how
 *  many clumps. One side, then the other, so there are flowers close by at every step. */
const STANDS: readonly (readonly [side: number, z: number, wide: number, clumps: number])[] = [
  [3.1, 1.4, 2.2, 15],
  [5.6, -3.6, 3.2, 24],
  [-3.9, -5.5, 2.3, 12],
  [3.2, -10.5, 2.5, 16],
  [-3.7, -15, 3, 18],
  [4.3, -20, 3.2, 22],
  [-3.3, -25, 2.6, 15],
  [3.6, -30.5, 3, 18],
  [-4.2, -35.5, 3, 18],
  [3.4, -41, 3, 20],
  [-3.5, -46, 2.7, 14],
  [3.8, -51, 3.4, 22],
  [-4.2, -58, 3.2, 16],
  [1.5, -66, 4.5, 24],
];

/** Where each heron stands (beside the visitor's way), which way it faces, and how big it is. */
const HERONS = {
  wide: [
    [4.4, -2.5, 2.75, 1],
    [2.8, -54, 0.5, 1.05],
  ],
  tall: [
    [4.2, -1, 2.75, 1],
    [3.3, -54, 0.5, 1.05],
  ],
} as const;
/** How far to the right of straight up the river the visitor looks, in metres at `far` metres ahead. */
const LOOK = {
  wide: { right: 2.6, far: 14, at: 0.6 },
  tall: { right: 3.6, far: 10, at: 0.5 },
} as const;

/** Lilies stand in the water, never on a dry ledge and never in the visitor's way. `close` are the ones the
 *  visitor passes, `spread` the rest of the shoals. */
function lilies(small: boolean): { close: Spot[]; spread: Spot[] } {
  const next = dice(1819);
  const out: Spot[] = [];
  const room = (x: number, z: number, apart: number) =>
    Math.abs(x - way(z)) > 1.25 &&
    ground(x, z) < 0.0 &&
    Math.abs(x - bend(z)) < HALF - 1 &&
    // nor where a heron fishes, nor between the first heron and the visitor as the page opens
    !Object.values(HERONS).some((birds) =>
      birds.some(([side, at], i) => {
        const [bx, from] = [way(at) + side, way(WALK.from)];
        const sight = from + ((bx - from) * (z - WALK.from)) / (at - WALK.from);
        return Math.hypot(x - bx, z - at) < 1.1 || (i === 0 && z > at && Math.abs(x - sight) < 0.6);
      })
    ) &&
    !out.some((o) => Math.hypot(o.at[0] - x, o.at[2] - z) < apart);
  const stand = (x: number, z: number) =>
    out.push(spot([x, -0.02, z], 0.86 + next() * 0.42, next() * 6.28, next(), 1));
  // as the page opens a few stand close by, in sight on a wide screen and on a narrow one
  for (const look of Object.values(LOOK))
    for (let far = 2.6, found = 0; far < 6 && found < 3; far += 0.45) {
      const z = WALK.from - far;
      const x = way(WALK.from) + (look.right / look.far) * far * (look === LOOK.wide ? 2.3 : 1.25);
      if (!room(x, z, 0.9)) continue;
      out.push(spot([x, -0.02, z], 1.05 + found * 0.08, found * 2.1, 0.2 + found * 0.3, 1));
      found++;
    }
  for (const [side, at, wide, clumps] of STANDS)
    for (let i = 0, tries = 0; i < (small ? clumps * 0.6 : clumps) && tries < 400; tries++) {
      const [r, a] = [wide * Math.sqrt(next()), next() * 6.28];
      const z = at + Math.sin(a) * r * 1.3;
      const x = way(at) + side + Math.cos(a) * r;
      if (!room(x, z, 0.5)) continue;
      stand(x, z);
      i++;
    }
  const close = out.length;
  // and all over the shoals, in the patches where the rock lies just under the water
  for (let i = 0, tries = 0; i < (small ? 130 : 280) && tries < 9000; tries++) {
    const z = mix(NEAR - 5, FAR + 14, next() ** 1.25);
    const x = bend(z) + (next() - 0.5) * 2 * (HALF - 1.5);
    if (lumps(x * 0.21 + 50, z * 0.17) < 0.5 || ground(x, z) < -0.3 || !room(x, z, 0.62)) continue;
    stand(x, z);
    i++;
  }
  return { close: out.slice(0, close), spread: out.slice(close) };
}

/** The woods of both banks: hardwoods to the water's edge with their low boughs over it, pines behind them. */
function woods(small: boolean): { broad: Spot[]; brush: Spot[]; pines: Spot[] } {
  const next = dice(4051);
  const out = { broad: [] as Spot[], brush: [] as Spot[], pines: [] as Spot[] };
  const stand = (to: Spot[], back: number, size: number, apart: number, sunk = 0.006) => {
    const z = mix(NEAR, FAR + 2, next());
    const x = bend(z) + (next() < 0.5 ? -1 : 1) * (HALF + back);
    // as the page opens the sky stays clear over the right bank up to where the headline ends
    const turn =
      Math.atan2(x - way(WALK.from), WALK.from - z) - Math.atan(LOOK.wide.right / LOOK.wide.far);
    if (to !== out.brush && x > bend(z) && z > -70 && Math.tan(turn) < 0.2) return;
    if (
      [...out.broad, ...out.brush, ...out.pines].some(
        (t) => Math.hypot(t.at[0] - x, t.at[2] - z) < apart
      )
    )
      return;
    to.push(spot([x, ground(x, z) - size * sunk, z], size, next() * 6.28, next(), 0.35));
  };
  // the brush of the bank: the same boughs with no trunk to see, down to the water
  for (let i = 0; i < (small ? 140 : 210); i++)
    stand(out.brush, 0.3 + next() ** 1.6 * 8, 2.6 + next() * 3.4, 1.3, 0.3 + next() * 0.12);
  for (let i = 0; i < (small ? 100 : 140); i++)
    stand(out.broad, 2.4 + next() ** 1.4 * 15, 9 + next() * 8, 2.8);
  for (let i = 0; i < (small ? 30 : 54); i++)
    stand(out.pines, 5 + next() * 13, 15 + next() * 8, 2.2);
  return out;
}

function flies(count: number): BufferGeometry {
  const next = dice(88);
  const at: number[] = [];
  const own: number[] = [];
  for (let i = 0; i < count; i++) {
    const z = mix(NEAR - 8, WALK.end, next());
    // most of them along the banks, the rest over the flowers
    const side =
      next() < 0.6 ? (next() < 0.5 ? -1 : 1) * (HALF - 3 + next() * 5) : (next() - 0.5) * 14;
    at.push(bend(z) + side, 0.45 + next() ** 2 * 2.6, z);
    own.push(next(), next(), next(), next());
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(Float32Array.from(at), 3));
  g.setAttribute("own", new BufferAttribute(Float32Array.from(own), 4));
  return g;
}

export class AlabamaScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.05, 220);
  private look = new Vector3();
  private uniforms: Record<string, IUniform>;
  private birds: Record<string, IUniform>[] = [];
  private round: Mesh;
  private tall = false;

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
      uPx: { value: 1 },
      uCam: { value: this.camera.position },
    };
    const material = (vertexShader: string, fragmentShader: string, more = {}) =>
      new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, ...more });
    const add = <T extends Mesh | Points>(thing: T, order = 0) => {
      thing.frustumCulled = false;
      thing.renderOrder = order;
      this.scene.add(thing);
      return thing;
    };
    const plant = (g: BufferGeometry, spots: readonly Spot[]) =>
      add(new Mesh(many(g, spots), material(S.PLANT_VERT, S.PLANT_FRAG, { side: DoubleSide })));

    const bird = heron(!small);
    for (let i = 0; i < 2; i++) {
      const own = {
        uAt: { value: new Vector4() },
        uTuck: { value: 0 },
        uTurn: { value: 0 },
        uNod: { value: 0 },
        uSize: { value: 1 },
      };
      this.birds.push(own);
      add(
        new Mesh(
          bird,
          material(S.BIRD_VERT, S.BIRD_FRAG, {
            uniforms: { ...this.uniforms, ...own },
            side: DoubleSide,
          })
        )
      );
    }

    // for the rock and for the water over it: how deep, how far the nearer bank, and how far the nearest crack
    const rock = (x: number, z: number): [number, number, number] => [
      -ground(x, z),
      Math.abs(x - bend(z)) - HALF,
      plate(x, z).edge,
    ];
    // the bed and the banks: finest in the river, where the ledges are
    const [across, along] = small ? [150, 340] : [240, 500];
    const out = (u: number) => (u - 0.5) * 2 * (HALF + 3 + 22 * Math.abs(u - 0.5) ** 3 * 8);
    add(
      new Mesh(
        cloth(
          across,
          along,
          (u, v) => {
            const z = mix(NEAR, FAR, v);
            const x = bend(z) + out(u);
            return [x, ground(x, z), z];
          },
          rock
        ),
        material(S.LAND_VERT, S.LAND_FRAG)
      )
    );
    const [wide, long] = small ? [80, 280] : [110, 400];
    add(
      new Mesh(
        cloth(
          wide,
          long,
          (u, v) => {
            const z = mix(NEAR, FAR, v);
            return [bend(z) + (u - 0.5) * 2 * (HALF + 3), 0, z];
          },
          rock
        ),
        material(S.WATER_VERT, S.WATER_FRAG)
      )
    );
    const flowers = lilies(small);
    plant(lily(!small), flowers.close);
    plant(lily(false), flowers.spread);
    const trees = woods(small);
    plant(hardwood(!small), trees.broad);
    plant(hardwood(!small, true), trees.brush);
    plant(pine(!small), trees.pines);

    this.round = add(
      new Mesh(
        new SphereGeometry(150, 40, 24),
        material(S.ROUND_VERT, S.ROUND_FRAG, { side: BackSide, depthWrite: false })
      ),
      1
    );
    add(
      new Points(
        flies(small ? 60 : 110),
        material(S.FLY_VERT, S.FLY_FRAG, {
          transparent: true,
          depthWrite: false,
          blending: CustomBlending,
          blendSrc: OneFactor,
          blendDst: OneMinusSrcAlphaFactor,
        })
      ),
      2
    );
  }

  static load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): AlabamaScene {
    return new AlabamaScene(makeRenderer(canvas, small, soft, true), small);
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.tall = width < height;
    this.camera.aspect = width / height;
    this.camera.fov = this.tall ? 58 : 46;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height;
  }

  draw({ time, p, rise, day, lean }: StateMoment) {
    const { camera, uniforms: u } = this;
    // up the river at the height of someone wading, then up over the water as the page ends
    const over = smooth(0, 0.9, rise);
    const z = mix(mix(WALK.from, WALK.to, p), WALK.end, over);
    const y = (this.tall ? 0.95 : 0.78) + p * 0.2 + over * 5.4;
    const x = way(z);
    camera.position.set(x + lean[0] * 0.2, y + Math.sin(time * 0.5) * 0.012, z);
    // the flowers stand to the right of the words, and under them where the screen is narrow
    const look = LOOK[this.tall ? "tall" : "wide"];
    this.look.set(
      mix(x + look.right, way(z - look.far), over) + lean[0] * 0.4,
      mix(look.at, 3.4, over) - lean[1] * 0.15,
      z - look.far
    );
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    this.round.position.copy(camera.position);
    this.round.updateMatrixWorld();
    u.uTime.value = time;
    u.uDay.value = day;
    u.uOpen.value = smooth(0.02, 0.55, rise);
    u.uGone.value = smooth(0.62, 1, rise);
    this.stand(time, day);
    this.renderer.render(this.scene, camera);
  }

  /** The herons: by day each watches the water, turns its head and now and then leans out; by night it sleeps. */
  private stand(time: number, day: number) {
    HERONS[this.tall ? "tall" : "wide"].forEach(([side, z, turn, size], i) => {
      const b = this.birds[i];
      (b.uAt.value as Vector4).set(way(z) + side, -0.2 * size, z, turn);
      b.uSize.value = size;
      b.uTuck.value = 1 - day;
      const slow = Math.sin(time * 0.31 + i * 2) + Math.sin(time * 0.19 + 1.7 + i) * 0.7;
      b.uTurn.value = Math.tanh(slow * 2.5) * 0.3 * day;
      const lean = (time / (9 + i * 4) + i * 0.4) % 1;
      b.uNod.value = day * smooth(0, 0.12, lean) * smooth(0.5, 0.3, lean);
    });
  }

  finish() {
    this.renderer.getContext().finish();
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof Mesh || o instanceof Points) {
        o.geometry.dispose();
        (o.material as ShaderMaterial).dispose();
      }
    });
    this.renderer.dispose();
  }
}
