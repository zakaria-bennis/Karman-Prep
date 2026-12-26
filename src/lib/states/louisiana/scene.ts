/*
 * A flight over the marsh at the edge of the Gulf, just after sunrise. A line of brown pelicans, Louisiana's state
 * bird, glides along beside the visitor, and a slow beat of the wings goes down the line. Reading the page carries
 * the flight on over winding water and cordgrass; at its end the visitor climbs, the marsh clears like mist, and
 * Karman's valley is there. By night the moon lies on the water. What flies here is in shapes.ts, what it looks
 * like in shaders.ts, and when it draws in ../engine.ts.
 */
import {
  BackSide,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type BufferGeometry,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type IUniform,
  type WebGLRenderer,
} from "three";
import { makeRenderer } from "@/lib/places/kit";
import { mix, smooth } from "../numbers";
import type { StateMoment, StateScene } from "../scene";
import * as S from "./shaders";
import { pelican, tufts } from "./shapes";

/** How high the visitor flies, how far the page carries them, and how fast the flight drifts on by itself. */
const HIGH = 4.6;
const FAR = 74;
const DRIFT = 0.55;
/** The water the flight follows (shaders.ts, bayou). */
const bayou = (z: number) => Math.sin(z * 0.062) * 5.2 + Math.sin(z * 0.023 + 1.3) * 4.5;

type Bird = { at: [number, number, number]; size: number };
/** The line, from the nearest to the farthest, as places beside the visitor: to the right of the words where the
 *  screen is wide, under them where it is narrow. */
const LINE: Record<"wide" | "tall", readonly Bird[]> = {
  wide: [
    { at: [2.0, -0.38, -4.9], size: 1.25 },
    { at: [3.9, -0.1, -8.4], size: 1.25 },
    { at: [5.0, 0.1, -12.6], size: 1.25 },
    { at: [5.6, 0.35, -17.2], size: 1.25 },
    { at: [5.7, 0.7, -22.4], size: 1.25 },
    { at: [5.2, 1.1, -28.5], size: 1.25 },
  ],
  tall: [
    { at: [0.3, -1.62, -5.0], size: 1.05 },
    { at: [1.5, -1.45, -8.4], size: 1.15 },
    { at: [2.2, -1.75, -12.4], size: 1.2 },
    { at: [2.5, -2.2, -17], size: 1.25 },
    { at: [2.3, -2.75, -22.4], size: 1.25 },
    { at: [1.7, -3.35, -28.5], size: 1.25 },
  ],
};

export class LouisianaScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.1, 400);
  private look = new Vector3();
  private uniforms: Record<string, IUniform>;
  private birds: InstancedBufferGeometry;
  private round: Mesh;
  private tall = false;
  private moon = [0, 0];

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
      uBox: { value: small ? 26 : 36 },
      uCam: { value: this.camera.position },
      uMoon: { value: new Vector3(0, 0, -1) },
    };
    const add = (g: BufferGeometry, vertexShader: string, fragmentShader: string, more = {}) => {
      const thing = new Mesh(
        g,
        new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, ...more })
      );
      thing.frustumCulled = false;
      this.scene.add(thing);
      return thing;
    };

    const one = pelican(!small);
    this.birds = new InstancedBufferGeometry();
    this.birds.index = one.index;
    for (const name of ["position", "normal", "tint"])
      this.birds.setAttribute(name, one.getAttribute(name));
    const count = LINE.wide.length;
    this.birds.setAttribute("at", new InstancedBufferAttribute(new Float32Array(count * 4), 4));
    this.birds.setAttribute("own", new InstancedBufferAttribute(new Float32Array(count * 3), 3));
    this.birds.instanceCount = count;
    add(this.birds, S.BIRD_VERT, S.BIRD_FRAG, { side: DoubleSide });

    add(tufts(small ? 3400 : 6400, small ? 7 : 9), S.GRASS_VERT, S.GRASS_FRAG, {
      side: DoubleSide,
    });
    const land = new PlaneGeometry(600, 600);
    land.rotateX(-Math.PI / 2);
    add(land, S.LAND_VERT, S.LAND_FRAG);
    this.round = add(new SphereGeometry(300, 40, 24), S.ROUND_VERT, S.ROUND_FRAG, {
      side: BackSide,
      depthWrite: false,
    });
    this.round.renderOrder = 1;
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
    // The moon: under the menu and beside the heading, never behind a word. A phone has no room for that: there
    // it is just out of the picture, and only its light on the water shows.
    const phone = width / height < 0.65;
    this.moon = phone ? [0.4, 0.2] : this.tall ? [0.19, 0.2] : [0.41, 0.165];
  }

  draw({ time, p, rise, day, lean }: StateMoment) {
    const { camera, uniforms: u } = this;
    const over = smooth(0, 1, rise);
    const z = -p * FAR - over * 16 - time * DRIFT;
    // the flight swings with the water, later and less than it does
    const x = (bayou(z - 5) + bayou(z - 14)) * 0.5;
    const ahead = (bayou(z - 14) + bayou(z - 23)) * 0.5 - x;
    const high = HIGH + Math.sin(time * 0.37) * 0.07 + over * over * 7;
    camera.position.set(x + lean[0] * 0.25, high, z);
    this.look.set(
      x + ahead * 0.55 + lean[0] * 0.6,
      high + mix(this.tall ? -1.5 : -0.75, 1.6, over) - lean[1] * 0.25,
      z - 10
    );
    camera.lookAt(this.look);
    camera.rotateZ(-ahead * 0.012);
    camera.updateMatrixWorld();
    this.round.position.copy(camera.position);
    this.round.updateMatrixWorld();
    // it keeps its place in the picture while the flight turns
    u.uMoon.value.set(this.moon[0] + ahead * 0.055, this.moon[1], -1).normalize();
    u.uTime.value = time;
    u.uDay.value = day;
    u.uOpen.value = smooth(0.08, 0.72, rise);
    u.uGone.value = smooth(0.62, 1, rise);
    this.fly(time, p, over, ahead);
    this.renderer.render(this.scene, camera);
  }

  /** Each bird holds its place in the line, a little loosely. */
  private fly(time: number, p: number, over: number, ahead: number) {
    const [at, own] = ["at", "own"].map((name) => this.birds.getAttribute(name));
    const { x, y, z } = this.camera.position;
    LINE[this.tall ? "tall" : "wide"].forEach(({ at: [dx, dy, dz], size }, i) => {
      const slow = Math.sin(time * 0.21 + i * 1.3);
      // they draw ahead as the page goes on, and climb away at its end
      const on = p * 1.4 + over * 7;
      at.setXYZW(
        i,
        x + dx + slow * 0.12 + (ahead * -dz) / 24,
        y + dy + Math.sin(time * 0.33 + i * 0.9) * 0.07 + over * 1.5,
        z + dz - on + Math.sin(time * 0.17 + i * 2.1) * 0.22,
        // the line curves: the nearest one is seen from its side, with its bill
        Math.PI / 2 + (this.tall ? 0.5 : 0.42) / (1 + i * 0.7) - ahead * 0.045 + slow * 0.03
      );
      own.setXYZ(i, size, i, -ahead * 0.05 + Math.sin(time * 0.27 + i) * 0.05);
    });
    at.needsUpdate = own.needsUpdate = true;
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
