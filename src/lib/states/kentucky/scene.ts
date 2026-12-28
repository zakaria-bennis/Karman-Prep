/*
 * A horse pasture in Kentucky's Inner Bluegrass on a clear afternoon: rolling grass, a long white plank fence, a
 * bay mare grazing on its far side with her foal beside her, goldenrod along the fence line, a cardinal on a post,
 * one tall tulip poplar in the field, and a white barn on the next rise. The visitor walks the
 * fence line as they read, past the cardinal, the horses and the tree, to the gate at the field's end, which
 * stands open onto Karman's valley. By night the same field is under the stars, the barn's windows are lit, and
 * fireflies rise out of the grass.
 * What stands here is in shapes.ts, animals.ts and land.ts, what it looks like in shaders.ts, and when it draws in
 * ../engine.ts.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  CustomBlending,
  DataTexture,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RedFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  UnsignedByteType,
  Vector3,
  Vector4,
  type IUniform,
  type WebGLRenderer,
} from "three";
import { makeRenderer } from "@/lib/places/kit";
import { dice, mix, smooth } from "../numbers";
import type { Spot } from "../pieces";
import type { StateMoment, StateScene } from "../scene";
import { cardinal, horse } from "./animals";
import {
  EYE,
  FOAL,
  GATE,
  goldenrod,
  ground,
  HERD,
  MARE,
  path,
  PERCH,
  PERCH_2,
  SHADE,
  shade,
  TREES,
  tufts,
  WALK,
} from "./land";
import * as S from "./shaders";
import { barn, farTree, fences, goldenrodPlant, poplar, tuft } from "./shapes";

/** Copies of one shape, each in its own place: \`at\` is where and how big, \`own\` its turn and two numbers of its own. */
function placed(one: BufferGeometry, spots: readonly Spot[]): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.index = one.index;
  for (const [name, attribute] of Object.entries(one.attributes)) g.setAttribute(name, attribute);
  g.setAttribute(
    "at",
    new InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => [...s.at, s.size])), 4)
  );
  g.setAttribute(
    "own",
    new InstancedBufferAttribute(
      new Float32Array(spots.flatMap((s) => [s.turn, s.seed, s.sway])),
      3
    )
  );
  g.instanceCount = spots.length;
  return g;
}
const HERE: Spot = { at: [0, 0, 0], size: 1, turn: 0, seed: 0.5, sway: 1 };
const stands = (
  x: number,
  z: number,
  turn: number,
  size: number,
  coat: number,
  own: number
): Spot => ({
  at: [x, ground(x, z), z],
  size,
  turn,
  seed: coat,
  sway: own,
});

export class KentuckyScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.05, 260);
  private look = new Vector3();
  private uniforms: Record<string, IUniform>;
  private round: Mesh;
  private tall = false;

  private constructor(
    private renderer: WebGLRenderer,
    small: boolean
  ) {
    renderer.setClearColor(0x000000, 0);
    const big = poplar(small);
    const shadows = new DataTexture(
      shade(big.crown),
      SHADE.cols,
      SHADE.rows,
      RedFormat,
      UnsignedByteType
    );
    shadows.magFilter = shadows.minFilter = LinearFilter;
    shadows.wrapS = shadows.wrapT = ClampToEdgeWrapping;
    shadows.needsUpdate = true;
    this.uniforms = {
      uTime: { value: 0 },
      uDay: { value: 1 },
      uOpen: { value: 0 },
      uGone: { value: 0 },
      uPx: { value: 1 },
      uCam: { value: this.camera.position },
      uShade: { value: shadows },
      uShadeAt: { value: new Vector4(SHADE.x, SHADE.z, SHADE.wide, SHADE.long) },
      uGate: { value: new Vector3(path(GATE), GATE, 0) },
    };
    const material = (vertexShader: string, fragmentShader: string, more = {}, own = {}) =>
      new ShaderMaterial({
        uniforms: { ...this.uniforms, ...own },
        vertexShader,
        fragmentShader,
        ...more,
      });
    const add = <T extends Mesh | Points>(thing: T, order = 0) => {
      thing.frustumCulled = false;
      thing.renderOrder = order;
      this.scene.add(thing);
      return thing;
    };
    const solid = material(S.SOLID_VERT, S.SOLID_FRAG, { side: DoubleSide });
    const plants = material(S.PLANT_VERT, S.PLANT_FRAG, { side: DoubleSide });
    const beast = material(S.ANIMAL_VERT, S.ANIMAL_FRAG, {}, { uBird: { value: 0 } });
    const bird = material(S.ANIMAL_VERT, S.ANIMAL_FRAG, {}, { uBird: { value: 1 } });

    // the nearest things first, so the graphics card can skip what they hide
    add(new Mesh(placed(fences(), [HERE]), solid));
    const perched = (
      [x, z]: readonly [number, number],
      turn: number,
      hen: number,
      own: number
    ): Spot => ({
      at: [x, ground(x, z) + 1.405, z],
      size: 1.25,
      turn,
      seed: hen,
      sway: own,
    });
    add(
      new Mesh(
        placed(cardinal(), [perched(PERCH, 2.2, 0, 0.3), perched(PERCH_2, 2.9, 1, 0.7)]),
        bird
      )
    );
    add(new Mesh(placed(horse(true, false, !small), [stands(...MARE, 1, 0, 0.1)]), beast));
    add(new Mesh(placed(horse(false, true, !small), [stands(...FOAL, 0.66, 1, 0.6)]), beast));
    const far = HERD.map(([x, z, turn, coat], i) =>
      stands(x, z, turn, 0.96 + (i % 2) * 0.06, coat, i * 0.23)
    );
    add(
      new Mesh(
        placed(
          horse(true, false, false),
          far.filter((_, i) => i !== 1)
        ),
        beast
      )
    );
    add(new Mesh(placed(horse(false, false, false), [far[1]]), beast));

    const here: Spot = { ...HERE, at: big.at };
    add(new Mesh(placed(big.wood, [here]), solid));
    add(new Mesh(placed(big.leaves, [here]), plants));
    const other = farTree();
    const next = dice(9);
    const stand = TREES.map(
      ([x, z, size, turn]): Spot => ({
        at: [x, ground(x, z), z],
        size,
        turn,
        seed: next(),
        sway: 1,
      })
    );
    add(new Mesh(placed(other.wood, stand), solid));
    add(new Mesh(placed(other.leaves, stand), plants));
    add(new Mesh(placed(barn(), [HERE]), solid));
    add(new Mesh(placed(goldenrodPlant(), goldenrod(small)), plants));
    add(new Mesh(placed(tuft(), tufts(small)), plants));

    const cells = small ? 80 : 130;
    const land = new PlaneGeometry(260, 230, cells, cells);
    land.rotateX(-Math.PI / 2);
    land.translate(0, 0, -78);
    const p = land.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
    land.computeVertexNormals();
    add(new Mesh(land, material(S.LAND_VERT, S.LAND_FRAG)));

    this.round = add(
      new Mesh(
        new SphereGeometry(190, 48, 28),
        material(S.ROUND_VERT, S.ROUND_FRAG, { side: BackSide, depthWrite: false })
      ),
      1
    );

    const count = small ? 150 : 300;
    const air = new BufferGeometry();
    const roll = dice(313);
    const fill = (size: number) =>
      new BufferAttribute(Float32Array.from({ length: count * size }, roll), size);
    air.setAttribute("position", fill(3));
    air.setAttribute("own", fill(4));
    add(
      new Points(
        air,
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

  static load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): KentuckyScene {
    return new KentuckyScene(makeRenderer(canvas, small, soft, true), small);
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.tall = width < height;
    this.camera.aspect = width / height;
    this.camera.fov = this.tall ? 60 : 46;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height;
  }

  draw({ time, p, rise, day, lean }: StateMoment) {
    const { camera, uniforms: u } = this;
    const over = smooth(0, 0.95, rise);
    const z = mix(mix(WALK.from, WALK.to, p), WALK.end, over);
    const x = path(z);
    const step = Math.sin(time * 0.45) * 0.012;
    camera.position.set(x + lean[0] * 0.14, ground(x, z) + EYE + over * 0.5 + step, z);
    // the walker looks ahead and a little over the fence, where the horses are; through the gate, straight on
    const ahead = z - 10;
    this.look.set(
      path(ahead) + mix(this.tall ? 2.2 : 4.2, 0, smooth(0, 0.3, rise)) + lean[0] * 0.3,
      camera.position.y + mix(this.tall ? -1.5 : -0.75, -0.5, over) - lean[1] * 0.1,
      ahead
    );
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    this.round.position.copy(camera.position);
    this.round.updateMatrixWorld();
    u.uTime.value = time;
    u.uDay.value = day;
    u.uOpen.value = smooth(0.05, 0.6, rise);
    u.uGone.value = smooth(0.66, 1, rise);
    this.renderer.render(this.scene, camera);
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
    (this.uniforms.uShade.value as DataTexture).dispose();
    this.renderer.dispose();
  }
}
