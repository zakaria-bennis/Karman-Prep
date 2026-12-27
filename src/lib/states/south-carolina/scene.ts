/*
 * Congaree, South Carolina's one national park: a forest that stands in still, dark water. By day the sun comes
 * down through the mist and a great egret wades; by night the egret sleeps and the fireflies light all at once,
 * which few kinds of firefly anywhere do, and Congaree's are known for.
 * The visitor drifts forward between the trees as the page is read, and at its end the forest opens. What things
 * look like is in shaders.ts, their shapes in shapes.ts, and when it draws in ../engine.ts.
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
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
  type IUniform,
  type WebGLRenderer,
} from "three";
import { makeRenderer } from "@/lib/places/kit";
import { dice, mix, smooth } from "../numbers";
import { many, type Spot } from "../pieces";
import type { StateMoment, StateScene } from "../scene";
import * as S from "./shaders";
import { bough, egret, fan, mound, trunks } from "./shapes";

type Tree = { x: number; z: number; r: number; h: number; seed: number; knee?: boolean };

/** The last two trees, a gate onto the valley. Nothing stands past them. */
const EDGE = -43;
/** Trees set by hand where the first words are, so the opening is the same picture on every screen. */
const FIRST: readonly [number, number, number][] = [
  [4.7, -8.2, 0.62],
  [-4.6, -7.4, 0.5],
  [2.1, -15.5, 0.5],
  [6.9, -13.2, 0.55],
  [-1.7, -19, 0.5],
  [3.7, -20.5, 0.42],
  [-6.6, -14, 0.6],
  [-3.4, -25.5, 0.46],
  [2.6, -29, 0.56],
  [-2.7, -34, 0.5],
  [-2.75, EDGE, 0.66],
  [2.75, EDGE, 0.7],
];

function forest(): Tree[] {
  const next = dice(77);
  const trees: Tree[] = FIRST.map(([x, z, r], i) => ({ x, z, r, h: 46, seed: 0.13 + i * 0.317 }));
  for (let tries = 0; trees.length < 62 && tries < 4000; tries++) {
    const z = 1 + next() * (EDGE - 1);
    const side = next() < 0.5 ? -1 : 1;
    const x = side * (3.4 + next() ** 1.4 * 15);
    const r = 0.2 + next() ** 1.6 * 0.42;
    if (trees.some((t) => Math.hypot(t.x - x, (t.z - z) * 0.8) < 1.7 + r + t.r)) continue;
    // the space beside the first words is the egret's
    if (z > -13 && Math.abs(x) < 5.6) continue;
    trees.push({ x, z, r, h: 46, seed: next() * 6 });
  }
  const knees = trees.slice(0, 34).flatMap((t) =>
    Array.from({ length: 2 + Math.floor(next() * 4) }, (): Tree => {
      const a = next() * Math.PI * 2;
      const d = t.r * 2.6 + 0.25 + next() * 0.9;
      const h = 0.18 + next() ** 2 * 0.6;
      return {
        x: t.x + Math.cos(a) * d,
        z: t.z + Math.sin(a) * d,
        r: 0.07 + h * 0.13,
        h,
        seed: next() * 6,
        knee: true,
      };
    })
  );
  // none where the visitor goes
  return [...trees, ...knees.filter((k) => Math.abs(k.x) > 1.7)];
}

/** Mounds beside the way, each with palmettos on it. */
const MOUNDS: readonly [number, number, number][] = [
  [4.0, -10.6, 1.25],
  [-5.4, -10.2, 1.5],
  [5.6, -17.4, 1.7],
  [-4.3, -21.4, 1.5],
  [4.4, -26.2, 1.4],
  [-4.4, -30.6, 1.6],
  [4.7, -36, 1.5],
  [-4.9, -39.6, 1.5],
];

function specks(count: number): BufferGeometry {
  const next = dice(311);
  const g = new BufferGeometry();
  const at: number[] = [];
  const own: number[] = [];
  for (let i = 0; i < count; i++) {
    const z = -2.5 - next() * 38;
    at.push((next() - 0.5) * (9 + -z * 0.35), 0.25 + next() ** 1.5 * 3.4, z);
    own.push(next(), next(), next(), next());
  }
  g.setAttribute("position", new BufferAttribute(Float32Array.from(at), 3));
  g.setAttribute("own", new BufferAttribute(Float32Array.from(own), 4));
  return g;
}

export class SouthCarolinaScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.05, 120);
  private look = new Vector3();
  private uniforms: Record<string, IUniform>;
  private bird: Record<string, IUniform>;
  private tall = false;
  /** A tablet held upright: the score box covers the middle, so the view tips up and the egret is below it. */
  private tilt = 0;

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
      uPulse: { value: 0 },
      uPx: { value: 1 },
      uAspect: { value: 1 },
      uCam: { value: this.camera.position },
      uSunAt: { value: new Vector2() },
    };
    this.bird = {
      uAt: { value: new Vector4() },
      uTuck: { value: 0 },
      uTurn: { value: 0 },
    };
    const material = (vertexShader: string, fragmentShader: string, more = {}) =>
      new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, ...more });
    const add = <T extends Mesh | Points>(thing: T, order = 0) => {
      thing.frustumCulled = false;
      thing.renderOrder = order;
      this.scene.add(thing);
      return thing;
    };
    /** The thing itself, and the same thing in the water. */
    const twice = (g: BufferGeometry, vertex: string, fragment: string, own = {}) => {
      for (const flip of [1, -1])
        add(
          new Mesh(
            g,
            material(vertex, fragment, {
              uniforms: { ...this.uniforms, ...own, uFlip: { value: flip } },
              side: DoubleSide,
            })
          )
        );
    };

    const trees = forest();
    const next = dice(53);
    twice(egret(!small), S.BIRD_VERT, S.BIRD_FRAG, this.bird);
    const tall = trees.filter((t) => !t.knee);
    const knees = trees.filter((t) => t.knee);
    twice(trunks(tall, small ? [32, 20] : [48, 30]), S.TRUNK_VERT, S.TRUNK_FRAG);
    twice(trunks(knees, [18, 9]), S.TRUNK_VERT, S.TRUNK_FRAG);

    const boughs: Spot[] = tall.slice(0, small ? 34 : 62).flatMap((t) =>
      Array.from({ length: small ? 3 : 4 }, (_, i) => ({
        at: [t.x, 3.1 + i * 0.75 + next() * 0.7, t.z] as [number, number, number],
        size: 0.75 + next() * 0.55,
        turn: next() * Math.PI * 2,
        seed: next(),
        sway: 1,
      }))
    );
    twice(many(bough(!small), boughs), S.LEAF_VERT, S.LEAF_FRAG);

    const fans: Spot[] = MOUNDS.flatMap(([x, z, r], m) =>
      Array.from({ length: small ? 9 : 15 }, () => {
        const a = next() * Math.PI * 2;
        const d = Math.sqrt(next()) * r * 0.9;
        return {
          at: [x + Math.cos(a) * d, 0.24 - (d / r) * 0.16, z + Math.sin(a) * d] as [
            number,
            number,
            number,
          ],
          size: 0.85 + next() * 0.7,
          turn: a + (next() - 0.5) * 1.2,
          seed: next() + m,
          sway: 0.6,
        };
      })
    );
    twice(many(fan(), fans), S.LEAF_VERT, S.LEAF_FRAG);
    const mounds: Spot[] = MOUNDS.map(([x, z, r], i) => ({
      at: [x, -0.02, z],
      size: r,
      turn: i * 1.7,
      seed: i * 0.13,
      sway: 0,
    }));
    twice(many(mound(), mounds), S.LEAF_VERT, S.LEAF_FRAG);

    this.round = add(
      new Mesh(
        new SphereGeometry(80, 32, 20),
        material(S.ROUND_VERT, S.ROUND_FRAG, { side: BackSide, depthWrite: false })
      ),
      1
    );
    const light = {
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    };
    add(new Mesh(new PlaneGeometry(2, 2), material(S.FULL_VERT, S.BEAM_FRAG, light)), 3);
    const flies = specks(small ? 240 : 460);
    for (const flip of [1, -1])
      add(
        new Points(
          flies,
          material(S.FLY_VERT, S.FLY_FRAG, {
            ...light,
            depthTest: true,
            uniforms: { ...this.uniforms, uFlip: { value: flip } },
          })
        ),
        4
      );
  }
  private round: Mesh;

  static load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): SouthCarolinaScene {
    return new SouthCarolinaScene(makeRenderer(canvas, small, soft, true), small);
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.tall = width < height;
    this.tilt = this.tall && width / height > 0.6 ? 1.1 : 0;
    this.camera.aspect = width / height;
    this.camera.fov = this.tall ? 58 : 46;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height;
    this.uniforms.uAspect.value = width / height;
  }

  draw({ time, p, rise, day, lean }: StateMoment) {
    const { camera, uniforms: u } = this;
    // along the water as the page is read, then out between the last two trees
    const z = mix(0, -28, p) + mix(0, EDGE + 28, smooth(0, 0.85, rise));
    const x = Math.sin(z * 0.16) * 0.45 * (1 - rise);
    camera.position.set(x + lean[0] * 0.14, 1.32 + Math.sin(time * 0.5) * 0.018, z);
    const up = 0.16 + this.tilt * (1 - smooth(0.06, 0.4, p));
    this.look.set(x * 0.4 + lean[0] * 0.35, 1.32 + up - lean[1] * 0.12, z - 6);
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    this.round.position.copy(camera.position);
    this.round.updateMatrixWorld();
    u.uTime.value = time;
    u.uDay.value = day;
    u.uOpen.value = smooth(0.02, 0.55, rise);
    u.uGone.value = smooth(0.6, 1, rise);
    const beat = (time / 2.7) % 1;
    u.uPulse.value = smooth(0, 0.09, beat) * Math.exp(-Math.max(0, beat - 0.09) * 5.5);
    (u.uSunAt.value as Vector2).set(-0.35 - lean[0] * 0.04, 1.35);
    this.wade(time, p, day);
    this.renderer.render(this.scene, camera);
  }

  /** The egret: beside the first words, and again near the edge of the forest. */
  private wade(time: number, p: number, day: number) {
    const [x, z, turn] =
      p < 0.55 ? (this.tall ? [0.28, -5.6, 2.75] : [1.75, -5.4, 2.8]) : [2.05, -37.5, 2.6];
    (this.bird.uAt.value as Vector4).set(x, 0, z, turn);
    this.bird.uTuck.value = 1 - day;
    // it looks one way for a while, then another
    const slow = Math.sin(time * 0.21) + Math.sin(time * 0.13 + 1.7) * 0.6;
    this.bird.uTurn.value = Math.tanh(slow * 2.4) * 0.5 * mix(0.12, 1, day);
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
