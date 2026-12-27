/*
 * The marsh behind Grand Isle, the barrier island at the end of Louisiana's Highway 1. The visitor drifts out
 * beside a fishing pier as the page is read: past the cordgrass, a brown pelican on an old piling, crab-trap
 * floats and a skiff, to the pier's end, where a shrimp boat works the open Gulf. By day the sun is low and its
 * road lies on the water; by night the boat's lamps and the moon do the same. Over the Gulf, at the page's end,
 * is Karman's valley. What things look like is in shaders.ts and things.ts, their shapes in shapes.ts, and when
 * it draws in ../engine.ts.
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
import { many, type Spot } from "../pieces";
import type { StateMoment, StateScene } from "../scene";
import { boat, BOAT_LAMPS, skiff } from "./boat";
import * as C from "./creatures";
import { banks, floats, grass } from "./land";
import { glider, pelican } from "./pelican";
import * as S from "./shaders";
import { clump, float, LANTERN, perch, PERCH_TOP, pier, SKIFF_AT } from "./shapes";
import * as T from "./things";

/** Where the shrimp boat lies, and which way it heads: broadside to the visitor, its bow to the west. */
const BOAT = { x: -9.5, z: -76, turn: 2.84 };

/** The way out: from the marsh to the pier's end while the page is read, and on over the Gulf at its end. */
const WAY = { from: 3, to: -44, end: -66 };

export class LouisianaScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.05, 400);
  private look = new Vector3();
  private uniforms: Record<string, IUniform>;
  private bird: Record<string, IUniform>;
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
      uBoat: { value: new Vector4(BOAT.x, BOAT.z, 0, 1) },
      uLamp: { value: new Vector3(...LANTERN) },
    };
    const material = (vertexShader: string, fragmentShader: string, more = {}) =>
      new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, ...more });
    const add = <T extends Mesh | Points>(thing: T, order = 0) => {
      thing.frustumCulled = false;
      thing.renderOrder = order;
      this.scene.add(thing);
      return thing;
    };
    this.bird = { uAt: { value: new Vector4(0, PERCH_TOP, 0, 0) }, uTurn: { value: 0 } };
    /** The thing itself, and the same thing in the water. */
    const twice = (g: BufferGeometry, vertex: string, fragment: string, own = {}) => {
      for (const flip of [1, -1])
        add(
          new Mesh(
            g,
            material(vertex, fragment, {
              uniforms: {
                ...this.uniforms,
                uAt: { value: new Vector4(0, 0, 0, 0) },
                ...own,
                uFlip: { value: flip },
              },
              side: DoubleSide,
            })
          )
        );
    };
    twice(pier(), T.WOOD_VERT, T.WOOD_FRAG);
    twice(perch(), T.WOOD_VERT, T.WOOD_FRAG, this.bird);
    twice(banks(), T.MUD_VERT, T.MUD_FRAG);
    // the cordgrass, in two kinds of clump; only the rows by the water are drawn again in it
    const spots = grass(small);
    for (const half of [0, 1]) {
      const one = clump(small ? 9 : 14, 41 + half * 30);
      const here = spots.filter((_, i) => i % 2 === half);
      for (const flip of [1, -1])
        add(
          new Mesh(
            many(one, flip > 0 ? here : here.filter((spot) => spot.sway === 1)),
            material(T.GRASS_VERT, T.GRASS_FRAG, {
              uniforms: { ...this.uniforms, uFlip: { value: flip } },
              side: DoubleSide,
            })
          )
        );
    }
    twice(many(float(), floats()), T.FLOAT_VERT, T.FLOAT_FRAG);
    twice(pelican(!small), C.BIRD_VERT, C.BIRD_FRAG, this.bird);
    const afloat = (x: number, z: number, turn: number, rock: number) => ({
      uAt: { value: new Vector4(x, 0, z, turn) },
      uRock: { value: rock },
    });
    const shrimper = afloat(BOAT.x, BOAT.z, BOAT.turn, 1);
    twice(boat(), C.BOAT_VERT, C.BOAT_FRAG, shrimper);
    twice(skiff(), C.BOAT_VERT, C.BOAT_FRAG, afloat(SKIFF_AT[0], SKIFF_AT[2], 1.5, 0.5));

    // lamps: the boat's, and the one at the pier's head
    const light = {
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    };
    const lamps = (list: readonly (readonly number[])[], own: Record<string, IUniform>) => {
      const g = new BufferGeometry();
      g.setAttribute(
        "position",
        new BufferAttribute(Float32Array.from(list.flatMap((l) => l.slice(0, 3))), 3)
      );
      g.setAttribute("lamp", new BufferAttribute(Float32Array.from(list.map((l) => l[3])), 1));
      for (const flip of [1, -1])
        add(
          new Points(
            g,
            material(C.LAMP_VERT, C.LAMP_FRAG, {
              ...light,
              uniforms: { ...this.uniforms, ...own, uFlip: { value: flip } },
            })
          ),
          3
        );
    };
    lamps(BOAT_LAMPS, shrimper);
    lamps([[...LANTERN, 4]], afloat(0, 0, 0, 0));

    // a line of pelicans, far out over the Gulf
    const next = dice(7);
    const flock: Spot[] = Array.from({ length: small ? 5 : 7 }, (_, i) => ({
      at: [0, 9 + i * 0.5 + next() * 0.6, -150 - i * 5],
      size: 2.3,
      turn: 0,
      seed: i * 0.021,
      sway: i,
    }));
    const birds = many(glider(), flock);
    add(new Mesh(birds, material(C.FLOCK_VERT, C.FLOCK_FRAG, { side: DoubleSide })));

    this.round = add(
      new Mesh(
        new SphereGeometry(300, 40, 24),
        material(S.ROUND_VERT, S.ROUND_FRAG, { side: BackSide, depthWrite: false })
      ),
      1
    );
  }

  static load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): LouisianaScene {
    return new LouisianaScene(makeRenderer(canvas, small, soft, true), small);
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
    const over = smooth(0, 0.9, rise);
    const z = mix(mix(WAY.from, WAY.to, p), WAY.end, over);
    camera.position.set(lean[0] * 0.14, 1.25 + Math.sin(time * 0.5) * 0.02 + over * 1.2, z);
    // a phone's first words cover the top of the screen: the view tips up there, and the pelican stands under them
    const up = this.tall ? 0.6 + 0.95 * (1 - smooth(0.05, 0.35, p)) : 0.55;
    this.look.set(lean[0] * 0.35, 1.25 + mix(up, 1.6, over) - lean[1] * 0.12, z - 8);
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    this.round.position.copy(camera.position);
    this.round.updateMatrixWorld();
    u.uTime.value = time;
    u.uDay.value = day;
    u.uOpen.value = smooth(0.04, 0.6, rise);
    u.uGone.value = smooth(0.62, 1, rise);
    this.sit(time, p, day);
    this.renderer.render(this.scene, camera);
  }

  /** The old pilings and the pelican on them: beside the first words, and again near the pier's end. */
  private sit(time: number, p: number, day: number) {
    const [x, z, turn] =
      p < 0.5 ? (this.tall ? [0.45, -4.6, 2.3] : [2.1, -4.3, 2.55]) : [1.45, -38.5, 2.75];
    (this.bird.uAt.value as Vector4).set(x, PERCH_TOP, z, turn);
    // it looks one way for a while, then another; by night it hardly stirs
    const slow = Math.sin(time * 0.19) + Math.sin(time * 0.11 + 1.7) * 0.6;
    this.bird.uTurn.value = Math.tanh(slow * 2.4) * 0.55 * mix(0.15, 1, day);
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
