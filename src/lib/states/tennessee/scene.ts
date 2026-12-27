/*
 * A grassy bald in the Great Smoky Mountains in June, when the flame azaleas are out: a mountaintop with no trees
 * on it, the trail worn through the oat grass, and the ridges below going off one behind another, each bluer than
 * the last, with the morning mist still lying between them. The visitor walks the trail as they read, past one
 * azalea after another, down to the bald's edge, where the mist clears and Karman's valley stands in its place.
 * By night the ridges are under the stars and the Smokies' own fireflies light together over the grass: a run of
 * flashes, then all dark, then again.
 * What stands here is in shapes.ts and land.ts, what it looks like in shaders.ts, and when it draws in ../engine.ts.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  CustomBlending,
  DataTexture,
  DoubleSide,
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
import { many } from "../pieces";
import type { StateMoment, StateScene } from "../scene";
import { EYE, ground, SHADE, shade, shrubs, trail, tufts, WALK } from "./land";
import * as S from "./shaders";
import { azalea, tuft } from "./shapes";

export class TennesseeScene implements StateScene {
  private scene = new Scene();
  private camera = new PerspectiveCamera(46, 1, 0.05, 220);
  private look = new Vector3();
  private uniforms: Record<string, IUniform>;
  private round: Mesh;
  private tall = false;

  private constructor(
    private renderer: WebGLRenderer,
    small: boolean
  ) {
    renderer.setClearColor(0x000000, 0);
    const all = shrubs(small);
    const shadows = new DataTexture(
      shade(all),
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
      uPulse: { value: 0 },
      uPx: { value: 1 },
      uCam: { value: this.camera.position },
      uShade: { value: shadows },
      uShadeAt: { value: new Vector4(SHADE.x, SHADE.z, SHADE.wide, SHADE.long) },
    };
    const material = (vertexShader: string, fragmentShader: string, more = {}) =>
      new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, ...more });
    const add = <T extends Mesh | Points>(thing: T, order = 0) => {
      thing.frustumCulled = false;
      thing.renderOrder = order;
      this.scene.add(thing);
      return thing;
    };
    const plants = material(S.PLANT_VERT, S.PLANT_FRAG, { side: DoubleSide });
    add(new Mesh(many(azalea("fine"), all.near), plants));
    add(new Mesh(many(azalea("plain"), all.far), plants));
    add(new Mesh(many(tuft(), tufts(small)), plants));

    const land = new PlaneGeometry(64, 64, small ? 56 : 96, small ? 56 : 96);
    land.rotateX(-Math.PI / 2);
    land.translate(0, 0, -22);
    const p = land.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
    land.computeVertexNormals();
    add(new Mesh(land, material(S.LAND_VERT, S.LAND_FRAG)));

    this.round = add(
      new Mesh(
        new SphereGeometry(150, 48, 28),
        material(S.ROUND_VERT, S.ROUND_FRAG, { side: BackSide, depthWrite: false })
      ),
      1
    );

    const next = dice(271);
    const count = small ? 190 : 380;
    const air = new BufferGeometry();
    const fill = (size: number) =>
      new BufferAttribute(Float32Array.from({ length: count * size }, next), size);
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

  static load(canvas: HTMLCanvasElement, small: boolean, soft: boolean): TennesseeScene {
    return new TennesseeScene(makeRenderer(canvas, small, soft, true), small);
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
    const over = smooth(0, 0.95, rise);
    const z = mix(mix(WALK.from, WALK.to, p), WALK.end, over);
    // on a narrow screen the visitor keeps to the trail's right edge, so the azaleas beside it are in the picture
    const side = this.tall ? 0.62 : 0;
    const x = trail(z) + side * (1 - over);
    const step = Math.sin(time * 0.45) * 0.012;
    camera.position.set(x + lean[0] * 0.14, ground(trail(z), z) + EYE + over * 0.9 + step, z);
    const ahead = z - 10;
    this.look.set(
      trail(ahead) * 0.6 + mix(this.tall ? 1.3 : 0.9, 0, over) + lean[0] * 0.3,
      camera.position.y + mix(this.tall ? -2.1 : -1.05, -0.6, over) - lean[1] * 0.1,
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
    // the grass under the fireflies takes their light, in the same run of flashes (shaders.ts)
    const beat = (time + 5.1) % 11;
    const within = (beat / 0.52) % 1;
    u.uPulse.value =
      beat < 0.52 * 6 ? smooth(0, 0.12, within) * Math.exp(-Math.max(0, within - 0.12) * 7) : 0;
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
