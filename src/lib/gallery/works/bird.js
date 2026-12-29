/* Learning to fly. A chick jumps from its nest alone, flaps hard and comes down on the rock; it tries again, and cannot stay up. Its mother opens her wings
   beside it, and flies just ahead; behind her it finds out how. She turns back and lands, and it goes on without her, into the painting. The nest is empty. */
import { THREE, V, mix, smooth } from "./kit";
import { VERT } from "./form";
import { Bird } from "./bird-body";
import { plumage } from "./bird-plume";
import { END, EYE, LOOP, SIZE, moment } from "./bird-story";
import { VALLEY } from "./bird-view";
import { Grains } from "./soft";

const STRAW = { defines: { STRAW: "" }, base: V(0.4, 0.28, 0.14), rough: [0.86, 0.92], bump: 0.4, grain: 120 };
/* when they blink, more or less together with a turn of the head */
const BLINKS = [1.4, 3.1, 4.9, 7.4, 9.8, 12.2, 15.1, 18.6, 20.4, 22.7, 25.6, 28.3, 30.9];

export default async function make(stage) {
  const [body, bare, nest, rock, down] = await Promise.all([
    ...["body", "bare", "nest", "rock"].map((n) => stage.shape(`robin-${n}`)),
    stage.film("robin-down"),
  ]);
  const { shared, small } = stage,
    painter = { value: V(...EYE) },
    orb = { value: V(-0.66, 2.66, 0) };
  stage.put(rock, "rock", { defines: { MOSSY: "" } });
  stage.put(nest, STRAW);
  const birds = {};
  for (const k of ["mother", "chick"]) {
    const bird = new Bird([...down.down.a], [...down.frame.a], SIZE[k], small, k === "chick" ? 0.52 : 1);
    birds[k] = { bird, skin: plumage(stage, bird, [body, bare], { young: k === "chick", painter, few: small }) };
    await stage.breathe();
  }

  const sky = new THREE.Mesh(
    stage.pane(),
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: VALLEY,
      side: THREE.DoubleSide,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...shared, uMove: { value: new THREE.Matrix4() }, uNear: { value: 0 }, uSun: { value: V(0, 0, 1) }, uOrb: orb },
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -4;
  stage.group.add(sky);

  /* dust where the chick comes down */
  const dust = new Grains(stage);
  for (const [t, x, many] of [
    [4.38, 0.1, 70],
    [6.52, 0.13, 46],
  ])
    dust.burst(t, V(x, 0.6, 0.86), Math.round(many * (small ? 0.6 : 1)), (t_, p, d1, d0) => {
      const a = d0() * 6.283,
        r = 0.4 + 0.6 * d0();
      dust.add(
        t_ + 0.04 * d0(),
        [p.x + 0.07 * r * Math.cos(a), p.y, p.z + 0.07 * r * Math.sin(a)],
        [0.34 * r * Math.cos(a), 0.05 + 0.12 * d0(), 0.3 * r * Math.sin(a) + 0.02 * d1()],
        0.5 + 0.6 * d0(),
        0.014 + 0.02 * d0(),
        0.5,
        4.5,
        0
      );
    });
  dust.done();

  return {
    long: END + LOOP,
    still: 14.9,
    once: true,
    wall: 0.8,
    play(_, day, all) {
      const now = moment(all),
        inLoop = all <= END ? all : END + ((all - END) % LOOP);
      ["mother", "chick"].forEach((k, i) => {
        const { bird, skin } = birds[k];
        bird.pose(now[k]);
        skin.show();
        skin.own.uBlink.value = BLINKS.reduce((x, b) => {
          const s = inLoop - b - i * 0.43;
          return Math.max(x, smooth(s, 0, 0.04) * (1 - smooth(s, 0.07, 0.14)));
        }, 0);
      });
      dust.u.uClock.value = all;
      dust.u.uTall.value = stage.tall;
      dust.u.uLive.value = all <= END ? 1 : 0;
      dust.u.uDust.value.set(1.0, 0.95, 0.86).multiplyScalar(mix(1.3, 1, day));
      shared.uPaneAt.value.copy(orb.value).setZ(0.03);
      shared.uPaneSun.value.set(mix(0.62, 1.0, day), mix(0.78, 0.86, day), mix(1.0, 0.64, day)).multiplyScalar(mix(0.85, 2.5, day));
      shared.uPaneSky.value.set(mix(0.16, 0.8, day), mix(0.22, 0.88, day), mix(0.36, 0.94, day)).multiplyScalar(mix(1.1, 1.05, day));
      shared.uDim.value = 1;
    },
  };
}
