/*
 * One of Florida's clear springs, seen from under the water: white sand, limestone, eelgrass leaning in the
 * current, a school of small fish, and a manatee. By day it glides through the sunbeams; by night it rests on
 * the sand in the moonlight. Manatees spend winter in these springs because the water stays warm.
 * The page starts near the bottom and rises as it is read. What things look like is in shaders.ts, the animal's
 * shape in manatee.ts, and when it draws in ../engine.ts.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Euler,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
  ZeroFactor,
  type IUniform,
  type WebGLRenderer,
} from "three";
import { makeRenderer } from "@/lib/places/kit";
import { loft, type Ring } from "../loft";
import type { StateMoment, StateScene } from "../scene";
import { body, EYE, eye, flipper } from "./manatee";
import * as S from "./shaders";

const FLOOR = -5;
const SUN = new Vector3(-0.3, 0.86, 0.36).normalize();

/** The same numbers every visit, so the spring is one place. */
function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How high the sand lies: low swells, and a bank that climbs toward the far side. */
const sandAt = (x: number, z: number) =>
  FLOOR +
  Math.sin(x * 0.42 + 1.3) * Math.cos(z * 0.31) * 0.22 +
  Math.sin(x * 1.1 + z * 0.8) * 0.06 +
  Math.max(0, -z - 11) * 0.07 +
  Math.max(0, Math.abs(x) - 6) * 0.1;

function sand(small: boolean): BufferGeometry {
  const n = small ? 90 : 150;
  const g = new PlaneGeometry(56, 44, n, n).rotateX(-Math.PI / 2).translate(0, 0, -18);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setY(i, sandAt(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  return g;
}

/** A block of limestone: worn round, flat in its beds, standing a little in the sand. */
function rock(seed: number, fine: boolean): BufferGeometry {
  const g = new IcosahedronGeometry(1, fine ? 22 : 12);
  const p = g.getAttribute("position");
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.sin(v.x * 2.3 + seed) * Math.cos(v.z * 2.7 - seed * 1.7) * 0.2;
    const b = Math.sin(v.y * 5.1 + v.x * 3.1 + seed * 2.3) * 0.07;
    const c = Math.sin(v.z * 8.3 + seed) * Math.sin(v.x * 7.7 - seed) * 0.035;
    const d = Math.sin(v.x * 14 + v.y * 9 + seed) * Math.sin(v.z * 13 - v.y * 11) * 0.016;
    // the beds the stone was laid down in show as shallow ledges, not as steps
    const ledge = Math.sin(v.y * 11 + Math.sin(v.x * 2.1 + seed) * 1.6 + v.z) * 0.032;
    v.multiplyScalar(1 + a + b + c + d + ledge);
    v.y *= 0.7;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Where the blocks lie: across, away, how wide, how tall, turned. */
const ROCKS: [number, number, number, number, number][] = [
  [-5.6, -8.2, 2.3, 2.5, 0.4],
  [-7.6, -11.5, 3.4, 4.6, 1.9],
  [-3.5, -12.6, 1.5, 1.1, 2.8],
  [6.6, -10.6, 2.6, 2.7, 4.1],
  [8.8, -14.0, 3.9, 5.2, 0.9],
  [4.1, -14.6, 1.7, 1.2, 5.3],
  [0.4, -17.5, 2.9, 1.7, 3.3],
  [-2.5, -5.2, 0.5, 0.36, 1.1],
  [3.6, -6.6, 0.62, 0.42, 2.2],
];

function grass(count: number): InstancedBufferGeometry {
  const blade = new PlaneGeometry(1, 1, 1, 7).translate(0, 0.5, 0);
  const g = new InstancedBufferGeometry();
  g.index = blade.index;
  g.setAttribute("position", blade.getAttribute("position"));
  const next = dice(41);
  const root = new Float32Array(count * 4);
  const look = new Float32Array(count * 3);
  // meadows with bare sand between them, thinner at their edges
  const meadows: [number, number, number][] = [
    [-3.7, -6.7, 1.5],
    [-1.4, -10.6, 2.0],
    [4.9, -8.6, 1.7],
    [2.1, -12.4, 1.9],
    [-6.2, -5.4, 1.3],
    [7.2, -7.0, 1.5],
    [-1.9, -15.6, 2.7],
  ];
  for (let i = 0; i < count; i++) {
    const [mx, mz, r] = meadows[i % meadows.length];
    const a = next() * Math.PI * 2;
    const d = r * Math.sqrt(next()) * (0.7 + next() * 0.5);
    const x = mx + Math.cos(a) * d * 1.35;
    const z = mz + Math.sin(a) * d;
    root.set([x, sandAt(x, z) - 0.03, z, (0.42 + next() * 0.78) * (1.15 - (d / r) * 0.45)], i * 4);
    look.set([next() * Math.PI, next(), next()], i * 3);
  }
  g.setAttribute("root", new InstancedBufferAttribute(root, 4));
  g.setAttribute("look", new InstancedBufferAttribute(look, 3));
  g.instanceCount = count;
  return g;
}

/** A small sunfish, nose toward +x: deep and thin, with a forked tail and one long fin along its back. */
const FISH: readonly Ring[] = [
  [0.5, 0, 0.004, 0.004, 0.004],
  [0.47, 0, 0.032, 0.036, 0.034],
  [0.38, 0.004, 0.056, 0.088, 0.078],
  [0.24, 0.01, 0.068, 0.148, 0.13],
  [0.08, 0.012, 0.064, 0.17, 0.148],
  [-0.08, 0.008, 0.05, 0.142, 0.126],
  [-0.22, 0.002, 0.03, 0.085, 0.078],
  [-0.32, 0, 0.016, 0.046, 0.044],
  [-0.38, 0, 0.008, 0.072, 0.07],
  [-0.46, 0, 0.004, 0.128, 0.124],
  [-0.5, 0, 0.002, 0.138, 0.134],
];
function school(count: number): InstancedBufferGeometry {
  const one = loft(FISH, {
    along: 44,
    around: 18,
    shape: ([x, y, z]) => {
      const fin = Math.exp(-(((x + 0.02) / 0.17) ** 2)) * Math.max(0, y - 0.1) * 0.5;
      const fork = x < -0.42 ? (0.13 - Math.abs(y)) * 0.42 : 0;
      return [x + Math.max(0, fork), y + fin, z];
    },
  });
  const g = new InstancedBufferGeometry();
  g.index = one.index;
  g.setAttribute("position", one.getAttribute("position"));
  g.setAttribute("normal", one.getAttribute("normal"));
  const next = dice(97);
  const spot = new Float32Array(count * 4);
  const own = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const upper = i % 3 === 0;
    spot.set(
      [
        (upper ? 2.6 : -3.2) + (next() - 0.5) * 4.6,
        (upper ? -1.5 : -2.7) + (next() - 0.5) * 1.3,
        -8.5 - next() * 5,
        (upper ? 0.25 : Math.PI - 0.3) + (next() - 0.5) * 0.35,
      ],
      i * 4
    );
    own.set([0.2 + next() * 0.17, next()], i * 2);
  }
  g.setAttribute("spot", new InstancedBufferAttribute(spot, 4));
  g.setAttribute("own", new InstancedBufferAttribute(own, 2));
  g.instanceCount = count;
  return g;
}

function specks(count: number): BufferGeometry {
  const next = dice(7);
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new BufferAttribute(
      Float32Array.from({ length: count * 3 }, () => next()),
      3
    )
  );
  g.setAttribute(
    "own",
    new BufferAttribute(
      Float32Array.from({ length: count }, () => next()),
      1
    )
  );
  return g;
}

/** Where an animal is: its place, which way it faces, and how its nose tips. */
type Pose = [x: number, y: number, z: number, heading: number, tip: number];
const blend = (a: Pose, b: Pose, t: number) => a.map((v, i) => mix(v, b[i], t)) as Pose;

export class FloridaScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.05, 90);
  private look = new Vector3();
  private whole = new Matrix4();
  private limbs: { mesh: Mesh; side: number }[] = [];
  private uniforms: Record<string, IUniform>;
  private skin: Record<string, IUniform>;
  private tall = false;
  /** A tablet held upright: the score box covers the middle, so the view tilts up and the manatee is below it. */
  private tilt = 0;

  private constructor(
    private renderer: WebGLRenderer,
    small: boolean
  ) {
    renderer.setClearColor(0x000000, 0);
    this.uniforms = {
      uTime: { value: 0 },
      uDay: { value: 1 },
      uPx: { value: 1 },
      uAspect: { value: 1 },
      uLine: { value: 9 },
      uCam: { value: this.camera.position },
      uSunAt: { value: new Vector2() },
      uUnder: { value: new Vector4() },
    };
    this.skin = {
      uBeat: { value: 0 },
      uArch: { value: 1 },
      uTurn: { value: 0 },
      uWhole: { value: this.whole },
    };
    const stand = (
      geometry: BufferGeometry,
      vertexShader: string,
      fragmentShader: string,
      more = {}
    ) => {
      const mesh = new Mesh(
        geometry,
        new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, ...more })
      );
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return mesh;
    };

    this.animal(!small);
    stand(sand(small), S.PLAIN_VERT, S.SAND_FRAG);
    const shapes = [1.7, 4.2, 8.9].map((seed) => rock(seed, !small));
    ROCKS.forEach(([x, z, wide, high, turn], i) => {
      const block = stand(shapes[i % shapes.length], S.PLAIN_VERT, S.ROCK_FRAG);
      block.position.set(x, sandAt(x, z) + high * 0.22, z);
      block.scale.set(wide, high, wide * 0.8);
      block.rotation.y = turn;
      block.updateMatrixWorld();
    });
    stand(grass(small ? 1500 : 4200), S.GRASS_VERT, S.GRASS_FRAG, { side: DoubleSide });
    stand(school(small ? 16 : 30), S.FISH_VERT, S.FISH_FRAG, { side: DoubleSide });
    stand(
      new PlaneGeometry(120, 120, 1, 1).rotateX(Math.PI / 2).translate(0, 0, -20),
      S.PLAIN_VERT,
      S.TOP_FRAG,
      { side: DoubleSide }
    );
    const around = stand(new SphereGeometry(60, 24, 16), S.PLAIN_VERT, S.SEA_FRAG, {
      side: BackSide,
      depthWrite: false,
    });
    around.renderOrder = 1;

    const light = {
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    };
    stand(new PlaneGeometry(2, 2), S.FULL_VERT, S.BEAM_FRAG, light).renderOrder = 3;
    const dust = new Points(
      specks(small ? 90 : 220),
      new ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: S.MOTE_VERT,
        fragmentShader: S.MOTE_FRAG,
        ...light,
        depthTest: true,
      })
    );
    dust.frustumCulled = false;
    dust.renderOrder = 4;
    this.scene.add(dust);
    stand(new PlaneGeometry(2, 2), S.FULL_VERT, S.LENS_FRAG, {
      ...light,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneMinusSrcAlphaFactor,
    }).renderOrder = 5;
  }

  private animal(fine: boolean) {
    const part = (geometry: BufferGeometry, limb: Matrix4, isLimb: number, isEye: number) => {
      const mesh = new Mesh(
        geometry,
        new ShaderMaterial({
          uniforms: {
            ...this.uniforms,
            ...this.skin,
            uLimb: { value: limb },
            uIsLimb: { value: isLimb },
            uEye: { value: isEye },
          },
          vertexShader: S.SKIN_VERT,
          fragmentShader: S.SKIN_FRAG,
        })
      );
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return mesh;
    };
    part(body(fine), new Matrix4(), 0, 0);
    const [arm, ball] = [flipper(fine), eye()];
    for (const side of [-1, 1]) {
      part(ball, new Matrix4().makeTranslation(EYE[0], EYE[1], EYE[2] * side), 0, 1);
      this.limbs.push({ mesh: part(arm, new Matrix4(), 1, 0), side });
    }
  }

  static load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): FloridaScene {
    return new FloridaScene(makeRenderer(canvas, small, soft, true), small);
  }

  size(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.tall = width < height;
    this.tilt = this.tall && width / height > 0.6 ? 1.2 : 0;
    this.camera.aspect = width / height;
    this.camera.fov = this.tall ? 58 : 46;
    this.camera.updateProjectionMatrix();
    this.uniforms.uPx.value = height;
    this.uniforms.uAspect.value = width / height;
  }

  draw({ time, p, rise, day, lean }: StateMoment) {
    const { camera, uniforms: u } = this;
    // up from the sand as the page is read, and through the top of the water at its end
    // (the lens goes through it slowly: the water line crosses the screen as fast as the page scrolls)
    const under = mix(-3.55, -1.15, smooth(0, 0.92, p));
    const y =
      rise < 0.24
        ? mix(under, -0.14, smooth(0, 1, rise / 0.24))
        : mix(-0.14, 0.15, (rise - 0.24) / 0.76);
    camera.position.set(lean[0] * 0.12, y + Math.sin(time * 0.31) * 0.02 * (1 - rise), 0);
    const up = 0.32 + this.tilt * (1 - smooth(0.06, 0.4, p));
    this.look.set(lean[0] * 0.3, y + mix(up, 0.02, rise) - lean[1] * 0.1, -6);
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    u.uTime.value = time;
    u.uDay.value = day;
    // the water line, on a lens a hand's width in front of the eye
    const near = 0.26 * Math.tan((camera.fov * Math.PI) / 360);
    u.uLine.value = -camera.position.y / near;
    (u.uSunAt.value as Vector2).set(0.18 - lean[0] * 0.03, mix(1.7, 1.2, smooth(0, 1, p)));
    this.swim(time, p, rise, day);
    this.renderer.render(this.scene, camera);
  }

  /** The manatee: beside the first words, away into the blue while the page is read, and up for air with you. */
  private swim(time: number, p: number, rise: number, day: number) {
    const tall = this.tall;
    const drift = Math.sin(time * 0.17) * 0.16;
    const glide: Pose = tall ? [0.12, -4.0, -6.8, 2.5, -0.02] : [1.52, -3.3, -6.2, 2.4, -0.03];
    const rest: Pose = tall ? [0.12, -4.5, -6.7, 2.46, 0] : [1.62, -4.52, -6.2, 2.44, 0];
    const away: Pose = [5.5, -2.9, -15, 0.5, 0.05];
    const breath: Pose = tall ? [0.3, -1.62, -6.2, 2.4, 0.1] : [1.62, -1.5, -5.9, 2.4, 0.1];
    let at = blend(rest, glide, day);
    at =
      p < 0.5 ? blend(at, away, smooth(0.1, 0.42, p)) : blend(away, breath, smooth(0.72, 0.97, p));
    const up = smooth(0.72, 0.97, p);
    const asleep = (1 - day) * (1 - smooth(0.06, 0.3, p));
    const beat = time * mix(1.05, 0.42, asleep);
    this.skin.uBeat.value = beat;
    this.skin.uArch.value = mix(mix(1.15, 0.62, asleep), 0.7, up);
    this.skin.uTurn.value = Math.sin(time * 0.11) * 0.25 * (1 - asleep);
    const place = new Vector3(
      at[0] + drift * (1 - asleep),
      at[1] + Math.sin(time * 0.36) * mix(0.06, 0.012, asleep) + rise * 0.1,
      at[2]
    );
    const turn = new Quaternion().setFromEuler(
      new Euler(
        (0.2 + Math.sin(time * 0.23) * 0.05) * (1 - asleep),
        at[3] + Math.sin(time * 0.13) * 0.05,
        at[4],
        "YZX"
      )
    );
    this.whole.compose(place, turn, new Vector3(1, 1, 1));
    for (const { mesh, side } of this.limbs) {
      const stroke = Math.sin(time * 0.62 + side * 0.5) * 0.12 * (1 - asleep);
      // which way the arm points, and which way its flat side faces
      const along = new Vector3(
        mix(-0.62, 0.3, asleep) + stroke,
        mix(-0.8, -0.42, asleep),
        side * mix(0.3, 0.8, asleep)
      ).normalize();
      const flat = new Vector3(0.25, mix(0.1, 1.6, asleep), side).projectOnPlane(along).normalize();
      const limb = (mesh.material as ShaderMaterial).uniforms.uLimb.value as Matrix4;
      limb
        .makeBasis(along, flat, new Vector3().crossVectors(along, flat))
        .setPosition(0.7, -0.17, side * 0.175);
    }
    const height = place.y - FLOOR;
    (this.uniforms.uUnder.value as Vector4).set(
      place.x - SUN.x * height,
      place.z - SUN.z * height,
      at[3],
      0.95 * Math.exp(-height * 0.35)
    );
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
