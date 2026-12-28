/*
 * A peach orchard on Georgia's red clay. The visitor walks down the grass between two rows, and the season goes by
 * as they read: every branch in flower at the top of the page, petals coming down, then leaves, and ripe peaches
 * by its end, where the ground rises and Karman's valley opens past the last trees. A tiger swallowtail, the state
 * butterfly, opens and shuts its wings on the nearest branch; by night it sleeps with them closed, under the moon.
 * What stands here is in shapes.ts, what it looks like in shaders.ts, and when it draws in ../engine.ts.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  type InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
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
import { many, put, type Spot } from "../pieces";
import type { StateMoment, StateScene } from "../scene";
import * as S from "./shaders";
import { branch, butterfly, tree } from "./shapes";

/** From one row of trees to the next; the visitor walks half way between two. */
const ROW = 5.4;
/** Where the ground is highest, and the orchard ends. */
const CREST = -33;
/** The walk while the page is read, and how much farther it goes over its last part. */
const WALK = { from: 1.2, to: -14.5, end: -31 };

const ground = (x: number, z: number) =>
  2.2 * smooth(-12, CREST, z) -
  5 * smooth(CREST, CREST - 14, z) +
  Math.sin(x * 0.21 + 1) * 0.16 +
  Math.sin(z * 0.17 + x * 0.05) * 0.14;

/** The trees: the two rows the visitor walks between, and the rows beyond them. */
function rows(small: boolean): { near: Spot[]; far: Spot[] } {
  const next = dice(2027);
  const out = { near: [] as Spot[], far: [] as Spot[] };
  const each = small ? 2 : 3;
  for (let side = 0; side < each * 2; side++) {
    const x = (side - each + 0.5) * ROW;
    const far = Math.abs(x) > ROW;
    for (let z = 2.6; z > CREST - 1; z -= far && small ? 5.2 : 4.1) {
      const at = [x + (next() - 0.5) * 0.5, z + (next() - 0.5) * 0.7] as const;
      out[far ? "far" : "near"].push({
        at: [at[0], ground(...at), at[1]],
        size: 3.5 + next() * 0.7,
        turn: next() * 6.28,
        seed: next(),
        sway: 1,
      });
    }
  }
  return out;
}

/** The branches the visitor passes, by how far down the page: beside the words where the screen is wide, and
 *  under them where it is narrow. */
const BRANCHES = [0, 0.4, 0.74, 1.02];
const REACH = { wide: [1.02, -0.02, -2.75, 0.62], tall: [0.16, -0.72, -2.7, 0.56] } as const;

const walkTo = (p: number) => mix(WALK.from, WALK.to, p);
const eye = (z: number) => ground(0, z) + 1.55;

export class GeorgiaScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.05, 160);
  private look = new Vector3();
  private uniforms: Record<string, IUniform>;
  private wing: Record<string, IUniform>;
  private trees: { trees: InstancedBufferGeometry; spots: readonly Spot[] }[] = [];
  private near: Mesh;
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
      uSeason: { value: 0 },
      uPx: { value: 1 },
      uRow: { value: ROW },
      uCam: { value: this.camera.position },
    };
    this.wing = { uAt: { value: new Vector4() }, uFold: { value: 0 }, uSize: { value: 0.3 } };
    const material = (vertexShader: string, fragmentShader: string, more = {}) =>
      new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, ...more });
    const add = <T extends Mesh | Points>(thing: T, order = 0) => {
      thing.frustumCulled = false;
      thing.renderOrder = order;
      this.scene.add(thing);
      return thing;
    };
    const plants = material(S.PLANT_VERT, S.PLANT_FRAG, { side: DoubleSide });
    this.near = add(
      new Mesh(
        many(
          branch(),
          BRANCHES.map((_, i) => ({ at: [0, 0, 0], size: 1, turn: 0, seed: i * 0.21, sway: 0.5 }))
        ),
        plants
      )
    );
    const { near, far } = rows(small);
    for (const [one, spots] of [
      [tree(small ? "plain" : "fine"), near],
      [tree("far"), far],
    ] as const) {
      const trees = many(one, spots);
      add(new Mesh(trees, plants));
      this.trees.push({ trees, spots });
    }

    const half = butterfly();
    const spots = half.getAttribute("position").count;
    for (const side of [1, -1]) {
      const g = side > 0 ? half : half.clone();
      put(g, "side", new Float32Array(spots).fill(side), 1);
      add(
        new Mesh(
          g,
          material(S.WING_VERT, S.WING_FRAG, {
            uniforms: { ...this.uniforms, ...this.wing },
            side: DoubleSide,
          })
        )
      );
    }

    const land = new PlaneGeometry(70, 60, small ? 40 : 70, small ? 60 : 100);
    land.rotateX(-Math.PI / 2);
    land.translate(0, 0, -20);
    const p = land.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
    land.computeVertexNormals();
    add(new Mesh(land, material(S.LAND_VERT, S.LAND_FRAG)));

    this.round = add(
      new Mesh(
        new SphereGeometry(100, 40, 24),
        material(S.ROUND_VERT, S.ROUND_FRAG, { side: BackSide, depthWrite: false })
      ),
      1
    );
    const next = dice(314);
    const count = small ? 70 : 130;
    const air = new BufferGeometry();
    const fill = (size: number) =>
      new BufferAttribute(Float32Array.from({ length: count * size }, next), size);
    air.setAttribute("position", fill(3));
    air.setAttribute("own", fill(4));
    add(
      new Points(
        air,
        material(S.PETAL_VERT, S.PETAL_FRAG, {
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

  static load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): GeorgiaScene {
    return new GeorgiaScene(makeRenderer(canvas, small, soft, true), small);
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.tall = width < height;
    this.camera.aspect = width / height;
    this.camera.fov = this.tall ? 56 : 46;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height;
  }

  /** Where a branch ends, and its size, for the visitor who stands at `p`. */
  private reach(p: number): [number, number, number, number] {
    const [x, y, z, size] = this.tall ? REACH.tall : REACH.wide;
    const from = walkTo(p);
    return [x, eye(from) + y, from + z, size];
  }

  draw({ time, p, rise, day, lean }: StateMoment) {
    const { camera, uniforms: u } = this;
    const over = smooth(0, 0.95, rise);
    const z = mix(walkTo(p), WALK.end, over);
    const step = Math.sin(time * 0.45) * 0.012;
    camera.position.set(lean[0] * 0.14, eye(z) + over * 0.5 + step, z);
    this.look.set(
      lean[0] * 0.3,
      camera.position.y + mix(this.tall ? -0.5 : 0.35, 0.9, over) - lean[1] * 0.1,
      z - 10
    );
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    this.round.position.copy(camera.position);
    this.round.updateMatrixWorld();
    u.uTime.value = time;
    u.uDay.value = day;
    // in full flower through the opening, ripe before the last part comes in
    u.uSeason.value =
      smooth(0.03, 0.9, p) * 0.55 + Math.min(1, Math.max(0, (p - 0.03) / 0.87)) * 0.45;
    u.uOpen.value = smooth(0.05, 0.6, rise);
    u.uGone.value = smooth(0.66, 1, rise);
    this.pass();
    this.hang();
    this.stand(time, day);
    this.renderer.render(this.scene, camera);
  }

  /** Trees the visitor has walked past are not drawn. */
  private pass() {
    for (const { trees, spots } of this.trees) {
      const [at, own] = ["at", "own"].map((name) => trees.getAttribute(name));
      let n = 0;
      for (const { at: a, size, turn, seed, sway } of spots) {
        if (a[2] > this.camera.position.z + 1.9) continue;
        at.setXYZW(n, ...a, size);
        own.setXYZ(n++, turn, seed, sway);
      }
      if (trees.instanceCount === n) continue;
      trees.instanceCount = n;
      at.needsUpdate = own.needsUpdate = true;
    }
  }

  /** Each branch reaches in from past the edge of the screen, however far ahead it still is. */
  private hang() {
    const { camera } = this;
    const at = this.near.geometry.getAttribute("at");
    const edge = Math.tan((camera.fov / 360) * Math.PI) * camera.aspect;
    BRANCHES.forEach((p, i) => {
      const [x, y, z, size] = this.reach(p);
      const away = Math.max(0, camera.position.z - z);
      at.setXYZW(i, Math.max(x, edge * away + 0.15 - 3 * size), y, z, size);
    });
    at.needsUpdate = true;
  }

  /** The swallowtail on the first branch. */
  private stand(time: number, day: number) {
    const [x, y, z, size] = this.reach(0);
    const w = this.wing;
    // asleep, it is seen from its side
    const turn = mix(3.0, this.tall ? 2.5 : 2.15, day);
    (w.uAt.value as Vector4).set(x + 0.3 * size, y + 0.17 * size, z + 0.05, turn);
    w.uSize.value = 0.46 * size;
    // slow, with a rest between; shut for the night
    const beat = 0.5 + 0.5 * Math.sin(time * 1.15 + Math.sin(time * 0.31) * 1.6);
    w.uFold.value = mix(1.46, 0.22 + beat * beat * 0.85, day);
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
