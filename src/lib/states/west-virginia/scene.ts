/*
 * Blackwater Falls, West Virginia: a river as dark as tea that drops over a ledge among red spruces. The visitor
 * starts at the pool below and climbs beside the water as the page is read; over the top, Karman's valley opens.
 * A cardinal, the state bird, sits in the rhododendron, the state flower. By night it sleeps, under the stars.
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
import { cloth, edge, face, fall, HALF, LIP, MID, top } from "./land";
import * as S from "./shaders";
import { boulder, bush, cardinal, perch, spruce } from "./shapes";

/** Where the falls land. */
const FOOT = new Vector3(MID, 0, edge(MID) + 1.7);

const spot = (at: V, size: number, turn: number, seed: number, sway: number): Spot => ({
  at,
  size,
  turn,
  seed,
  sway,
});

/** Spruces on both rims of the gorge and up the river, none in the water. */
function woods(count: number): Spot[] {
  const next = dice(1207);
  const out: Spot[] = [];
  for (let tries = 0; out.length < count && tries < 6000; tries++) {
    const x = MID + (next() - 0.5) * 34;
    const back = next() ** 1.35 * 26;
    const off = Math.abs(x - MID - Math.sin(back * 0.12) * 0.9 * smooth(3, 16, back));
    if (off < HALF + 1.1 + (back < 1 ? 0.5 : 0)) continue;
    const at = top(x, back + 0.35);
    // room for the visitor at the top of the climb
    if (Math.hypot(at[0] - 1.5, at[2] + 5.4) < 6.5) continue;
    // the last trees are the gate: nothing stands past them
    if (at[2] < -38 || at[2] > -1.5) continue;
    const size = 3.4 + next() * 3.6;
    if (out.some((t) => Math.hypot(t.at[0] - x, t.at[2] - at[2]) < 0.75 + size * 0.05)) continue;
    out.push(spot(at, size, next() * 6.28, next(), 0.5));
  }
  return out;
}

function stones(small: boolean): Spot[] {
  const next = dice(733);
  const by: [number, number, number][] = [
    [-1.9, -8.9, 1.1],
    [-0.7, -10.6, 0.8],
    [6.6, -8.4, 1.3],
    [5.4, -10.4, 0.7],
    [7.6, -6.2, 0.9],
    [-3.2, -6.4, 1.2],
    [2.3, -11.5, 0.55],
  ];
  const out = by.map(([x, z, r], i) => spot([x, r * 0.08, z], r, i * 1.9, i * 0.17, 0));
  for (let i = 0; i < (small ? 26 : 46); i++) {
    // along the foot of the rock on both sides
    const hand = next() < 0.5 ? -1 : 1;
    const x = MID + hand * (HALF + 0.25 + next() * 5.6);
    const z = face(x, 0)[2] + next() * 1.3;
    if (z > -3.6) continue;
    const r = 0.16 + next() ** 2 * 0.6;
    out.push(spot([x, r * 0.1, z], r, next() * 6.28, next(), 0));
  }
  return out;
}

/** Rhododendron on the shelves beside the falls, and along the rim. */
function thickets(small: boolean): Spot[] {
  const next = dice(219);
  const out: Spot[] = [
    spot([-2.5, 0.2, -7.4], 1.15, 0.4, 0.2, 1),
    spot([7.4, 0.25, -7.2], 1.25, 2.1, 0.6, 1),
    spot([6.2, 0.2, -9.6], 0.9, 4.2, 0.4, 1),
  ];
  for (let i = 0; i < (small ? 15 : 30); i++) {
    const hand = i % 2 ? 1 : -1;
    const x = MID + hand * (HALF + 0.6 + next() * 6.5);
    const v = next();
    const at = v > 0.72 ? top(x, 0.3 + next() * 2) : face(x, 0.12 + v);
    if (at[2] > -3) continue;
    out.push(
      spot([at[0], at[1] - 0.12, at[2] + 0.1], 0.62 + next() * 0.6, next() * 6.28, next(), 1)
    );
  }
  return out;
}

function spray(count: number): BufferGeometry {
  const next = dice(58);
  const at: number[] = [];
  const own: number[] = [];
  for (let i = 0; i < count; i++) {
    at.push(MID + (next() - 0.5) * 7.4, 0.05 + next() * 0.4, FOOT.z + (next() - 0.4) * 1.2);
    own.push(next(), next(), next(), next());
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(Float32Array.from(at), 3));
  g.setAttribute("own", new BufferAttribute(Float32Array.from(own), 4));
  return g;
}

export class WestVirginiaScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.05, 160);
  private look = new Vector3();
  private uniforms: Record<string, IUniform>;
  private bird: Record<string, IUniform>;
  private branch: Mesh;
  private twig = new Float32Array(4);
  private round: Mesh;
  private tall = false;
  private aspect = 1.6;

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
      uHalf: { value: HALF },
      uCam: { value: this.camera.position },
      uFoot: { value: FOOT },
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
    const add = <T extends Mesh | Points>(thing: T, order = 0) => {
      thing.frustumCulled = false;
      thing.renderOrder = order;
      this.scene.add(thing);
      return thing;
    };
    const clear = {
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    };
    const plant = (g: BufferGeometry, spots: readonly Spot[]) =>
      add(new Mesh(many(g, spots), material(S.PLANT_VERT, S.PLANT_FRAG, { side: DoubleSide })));

    this.branch = plant(perch(), [spot([0, 0, 0], 1, 0, 0.3, 0.4)]);
    add(
      new Mesh(
        cardinal(!small),
        material(S.BIRD_VERT, S.BIRD_FRAG, {
          uniforms: { ...this.uniforms, ...this.bird },
          side: DoubleSide,
        })
      )
    );
    const land = material(S.LAND_VERT, S.LAND_FRAG, { side: DoubleSide });
    const [wide, high] = small ? [150, 60] : [240, 96];
    add(
      new Mesh(
        cloth(wide, high, (u, v) => face(mix(-13, 19, u), v)),
        land
      )
    );
    add(
      new Mesh(
        cloth(small ? 90 : 130, 34, (u, v) => top(mix(-15, 21, u), v ** 1.4 * 27)),
        land
      )
    );
    plant(boulder(), stones(small));
    plant(bush(!small), thickets(small));
    plant(spruce(!small), woods(small ? 62 : 110));

    // the pool below and the river above, each a flat sheet
    for (const [level, x, w, z0, z1] of [
      [0, MID, 20, 3, edge(MID) + 1.2],
      [LIP - 0.03, MID, HALF * 2 + 1.6, edge(MID) + 0.12, -41],
    ])
      add(
        new Mesh(
          cloth(1, 1, (u, v) => [x + (u - 0.5) * w, level, mix(z0, z1, v)]),
          material(S.LAND_VERT, S.POOL_FRAG, {
            uniforms: { ...this.uniforms, uLevel: { value: level } },
            side: DoubleSide,
          })
        )
      );
    this.round = add(
      new Mesh(
        new SphereGeometry(100, 40, 24),
        material(S.ROUND_VERT, S.ROUND_FRAG, { side: BackSide, depthWrite: false })
      ),
      1
    );
    add(
      new Mesh(
        cloth(small ? 90 : 150, small ? 60 : 100, (u, v) =>
          fall(MID + (u - 0.5) * 2 * (HALF + 0.2), v)
        ),
        material(S.WATER_VERT, S.WATER_FRAG, { ...clear, side: DoubleSide })
      ),
      2
    );
    add(new Points(spray(small ? 34 : 60), material(S.SPRAY_VERT, S.SPRAY_FRAG, clear)), 3);
  }

  static load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): WestVirginiaScene {
    return new WestVirginiaScene(makeRenderer(canvas, small, soft, true), small);
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.tall = width < height;
    this.aspect = width / height;
    this.camera.aspect = this.aspect;
    this.camera.fov = this.tall ? 58 : 46;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height;
  }

  draw({ time, p, rise, day, lean }: StateMoment) {
    const { camera, uniforms: u } = this;
    // up beside the falling water as the page is read, then over the lip and along the river
    const up = smooth(0, 1, p);
    const over = smooth(0, 0.9, rise);
    const from = this.tall ? 2.9 : 0.1;
    const x = mix(mix(from, 1.5, up), MID, over);
    const y = mix(1.5, LIP + 1.75, up ** 1.25) - over * 0.25;
    const z = mix(mix(this.tall ? 3.4 : 0.6, this.tall ? -4.2 : -5.4, up), -24, over);
    camera.position.set(x + lean[0] * 0.16, y + Math.sin(time * 0.4) * 0.015, z);
    // the falls sit to the right of the words, and in the middle where the screen is narrow
    const aim = this.tall ? MID : mix(0.75, MID - 0.6, up);
    this.look.set(
      mix(aim, MID, over) + lean[0] * 0.3,
      mix(mix(this.tall ? 2.7 : 3.0, LIP + 0.55, up), LIP + 1.6, over) - lean[1] * 0.12,
      z - 12
    );
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    this.round.position.copy(camera.position);
    this.round.updateMatrixWorld();
    u.uTime.value = time;
    u.uDay.value = day;
    u.uOpen.value = smooth(0.02, 0.55, rise);
    u.uGone.value = smooth(0.62, 1, rise);
    this.sit(time, p, day);
    this.renderer.render(this.scene, camera);
  }

  /** The cardinal on its branch, close by at the start; the climb leaves it below. */
  private sit(time: number, p: number, day: number) {
    const here = this.tall ? [3.24, 1.0, 0.2, 0.84] : [2.05, 0.74, -3.1, 1.02];
    const [x, y, z, size] = here;
    this.branch.visible = p < 0.6;
    if (this.twig[0] !== x) {
      this.twig.set([x, y, z, size]);
      const at = this.branch.geometry.getAttribute("at");
      (at.array as Float32Array).set(this.twig);
      at.needsUpdate = true;
    }
    const b = this.bird;
    // the branch gives a little in the wind, and the bird with it
    (b.uAt.value as Vector4).set(x, y - 0.052 * size, z, 2.62);
    b.uSize.value = p < 0.6 ? size : 0;
    b.uFluff.value = 1 - day;
    const slow = Math.sin(time * 0.37) + Math.sin(time * 0.23 + 1.7) * 0.7;
    // in profile, or a little away: that is how one is told at a glance
    b.uTurn.value = (0.16 + Math.tanh(slow * 3) * 0.28) * mix(0.05, 1, day);
    const flick = (time / 5.3) % 1;
    b.uTail.value = day * 0.35 * Math.max(0, Math.sin(flick * 40)) * (flick < 0.157 ? 1 : 0);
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
