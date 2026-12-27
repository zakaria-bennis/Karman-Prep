// The Math half's own marvel (founder, 2026-12-23: "I wanted an observatory", as if "shot with a real camera"): an old
// stone observatory on a rock in the lake, its copper dome open to the sky and the telescope out.
// It was modelled and lit in code, in Blender (scripts/art/library/observatory.py), and is kept as two pictures of the
// same view: one by the moon alone, one by its own lamps alone. Here they are laid one over the other, so the lamps can
// breathe and brighten, and stood on the water, which gives them back. A fine light goes up from the telescope to the
// constellations, and signs written in light rise out of the open dome, as letters do from the book, and turn to stars.
import { gsap } from "gsap";
import * as THREE from "three";
import type { Stage } from "./stage";

/** The pictures' size here, and places on them: from the left and from the top, 0 to 1. */
const WIDE = 5.4;
const TALL = WIDE * 0.75;
const WATER = 0.889;
const SLOT = [0.346, 0.262] as const;
const LENS = [0.357, 0.088] as const;
const place = ([x, y]: readonly [number, number]) =>
  new THREE.Vector2((x - 0.5) * WIDE, (0.5 - y) * TALL);

const SIGNS = ["π", "√", "x", "θ", "∑", "∫", "∞", "φ", "Δ"];

function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** A sign written in light. */
const sign = (text: string) =>
  picture(192, 128, (g) => {
    g.font = "italic 600 74px Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(255, 186, 84, 1)";
    g.shadowBlur = 20;
    g.fillStyle = "#ffeec4";
    // x as it is written by hand: two curves, back to back (founder, 2026-12-23)
    const x = new Path2D(
      "M70 50q12-16 22 2q8 14 0 28q-10 18-22 2M122 50q-12-16-22 2q-8 14 0 28q10 18 22 2"
    );
    g.strokeStyle = g.fillStyle;
    g.lineWidth = 6.5;
    g.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      if (text === "x") g.stroke(x);
      else g.fillText(text, 96, 66);
    }
  });
/** What a sign becomes. */
const star = () =>
  picture(64, 64, (g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.09, "rgba(240, 246, 255, 0.95)");
    grad.addColorStop(0.2, "rgba(190, 214, 255, 0.22)");
    grad.addColorStop(1, "rgba(150, 190, 255, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  });
const softLight = () =>
  picture(256, 256, (g) => {
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(255, 226, 160, 0.9)");
    grad.addColorStop(0.3, "rgba(255, 190, 100, 0.4)");
    grad.addColorStop(1, "rgba(255, 160, 70, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  });

export interface Observatory {
  root: THREE.Group;
  lively(on: boolean): void;
  /** Chosen: you go in at the open dome. "open" is when the sky opens onto the page. */
  leave(station: THREE.Group): { tl: gsap.core.Timeline; focus: THREE.Vector2 };
}

const VERT = `varying vec2 vUv; varying vec3 vW;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

export function buildObservatory(stage: Stage, clip: THREE.Plane): Observatory {
  const root = new THREE.Group();
  const uniforms = {
    uMoon: { value: null as THREE.Texture | null },
    uLamp: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uLit: { value: 1 },
    uShown: { value: 0 },
    uClip: { value: new THREE.Vector4() },
  };
  // the pictures, and as much again below the water line for what the lake gives back
  const below = 0.42;
  const sheet = new THREE.PlaneGeometry(WIDE, TALL * (WATER + below));
  sheet.translate(0, TALL * (0.5 - (WATER + below) / 2), 0);
  const building = new THREE.Mesh(
    sheet,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: VERT,
      fragmentShader: `uniform sampler2D uMoon, uLamp; uniform float uTime, uLit, uShown; uniform vec4 uClip; varying vec2 vUv; varying vec3 vW;
        void main() {
          if (dot(uClip.xyz, vW) + uClip.w < 0.) discard;
          float down = (1. - vUv.y) * ${(WATER + below).toFixed(4)}, deep = down - ${WATER.toFixed(4)};
          vec2 at = vec2(vUv.x, down);
          float kept = 1.;
          if (deep > 0.) {
            /* still water, a little broken: longer ripples the nearer they are */
            float far = deep / ${below.toFixed(4)};
            float wave = sin(deep * 210. / (.25 + far) + uTime * 1.3) + .6 * sin(deep * 95. / (.2 + far) - uTime * .9 + vUv.x * 9.);
            at = vec2(vUv.x + wave * (.0012 + .006 * far), ${WATER.toFixed(4)} - deep * 1.04 + wave * .004 * far);
            kept = (.62 - .4 * far) * smoothstep(1., .55, far) * (.9 + .1 * wave);
          }
          vec4 moon = texture2D(uMoon, vec2(at.x, 1. - at.y));
          vec3 lamp = texture2D(uLamp, vec2(at.x, 1. - at.y)).rgb;
          float breath = uLit * (.95 + .03 * sin(uTime * 1.7) + .02 * sin(uTime * 4.3 + 1.));
          vec3 glow = min(lamp * breath, vec3(1.));
          vec3 col = 1. - (1. - moon.rgb) * (1. - glow);
          if (deep > 0.) col *= vec3(.72, .84, .95);
          float edge = smoothstep(0., .03, vUv.x) * smoothstep(1., .97, vUv.x);
          gl_FragColor = vec4(col, moon.a * kept * uShown * edge);
        }`,
    })
  );
  building.frustumCulled = false;
  building.visible = false;
  building.renderOrder = 1;
  root.add(building);

  const loader = new THREE.TextureLoader();
  let wanted = true;
  const pictures = ["moon", "lamp"].map((name) =>
    loader.loadAsync(`/library/observatory-${name}.webp`)
  );
  void Promise.all(pictures).then(
    ([moon, lamp]) => {
      if (!wanted) return [moon, lamp].forEach((t) => t.dispose());
      [moon, lamp].forEach((t) => {
        t.colorSpace = THREE.NoColorSpace;
        t.anisotropy = 4;
      });
      uniforms.uMoon.value = moon;
      uniforms.uLamp.value = lamp;
      building.visible = true;
      if (stage.still) {
        uniforms.uShown.value = 1;
        stage.redraw();
      } else gsap.to(uniforms.uShown, { value: 1, duration: 0.6, ease: "power2.out" });
    },
    // the lake and its stars stand without it
    () => {}
  );

  // ---- the light from the telescope, up to the stars it is measuring ----
  const lens = place(LENS);
  const beamUniforms = {
    uClip: uniforms.uClip,
    uShown: uniforms.uShown,
    uTime: uniforms.uTime,
    uBright: { value: 1 },
  };
  const beamShape = new THREE.PlaneGeometry(0.9, 5);
  beamShape.translate(0, 2.5, 0);
  const beam = new THREE.Mesh(
    beamShape,
    new THREE.ShaderMaterial({
      uniforms: beamUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: VERT,
      fragmentShader: `uniform vec4 uClip; uniform float uShown, uBright, uTime; varying vec2 vUv; varying vec3 vW;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        /* dust, drifting up through the light */
        float motes(vec2 p) { vec2 i = floor(p), f = fract(p) - .5; float h = hash(i);
          return step(.82, h) * smoothstep(.2, .0, length(f - (vec2(hash(i + 3.), hash(i + 7.)) - .5) * .5)) * (.5 + .5 * sin(uTime * (1. + h * 2.) + h * 90.)); }
        void main() { if (dot(uClip.xyz, vW) + uClip.w < 0.) discard;
          float off = abs(vUv.x - .5) * 2., w = .17 + .3 * vUv.y;
          float a = exp(-pow(off / w, 2.) * 2.4) * .3 + exp(-pow(off / (w * .28), 2.)) * .16;
          a += exp(-pow(off / w, 2.) * 3.) * motes(vec2(vUv.x * 14. + sin(uTime * .3 + vUv.y * 9.) * .3, vUv.y * 78. - uTime * .55)) * .5;
          gl_FragColor = vec4(vec3(1., .9, .68), a * pow(1. - vUv.y, 1.5) * smoothstep(0., .015, vUv.y) * uShown * uBright); }`,
    })
  );
  beam.position.set(lens.x, lens.y, 0);
  beam.rotation.z = 0.26;
  beam.frustumCulled = false;
  root.add(beam);

  // ---- signs in light, out of the open dome: as they climb they shrink to points, and join the stars ----
  const slot = place(SLOT);
  const point = star();
  const lightOf = (map: THREE.Texture) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        clippingPlanes: [clip],
      })
    );
    s.renderOrder = 2;
    root.add(s);
    return s;
  };
  const signs = SIGNS.map((text, i) => ({
    sign: lightOf(sign(text)),
    star: lightOf(point),
    phase: i / SIGNS.length,
    seed: (i * 0.618) % 1,
  }));

  const rush = { v: 1 };
  let risen = 3;
  stage.onFrame((t, dt) => {
    risen += dt * rush.v;
    uniforms.uTime.value = t;
    uniforms.uClip.value.set(clip.normal.x, clip.normal.y, clip.normal.z, clip.constant);
    beam.rotation.z = 0.26 + Math.sin(t * 0.12) * 0.035;
    signs.forEach(({ sign: s, star: far, phase, seed }) => {
      const p = (phase + risen * 0.05) % 1;
      const out = 1 - (1 - p) ** 1.7;
      s.position.set(
        slot.x + (seed * 2 - 1) * (0.1 + out * 1.15) + Math.sin(p * 7 + seed * 20) * 0.07,
        slot.y - 0.12 + out * 1.95,
        0.2
      );
      const gone = Math.max(0, Math.min(1, (p - 0.52) / 0.16));
      const size = (0.13 + Math.min(p, 0.4) * 0.3) * (1 - gone);
      s.scale.set(size * 1.5, size, 1);
      s.material.rotation = Math.sin(risen * 0.5 + seed * 9) * 0.16;
      s.material.opacity = Math.min(1, p * 9) * (1 - gone * gone) * uniforms.uShown.value;
      far.position.copy(s.position);
      far.scale.setScalar(0.2 + 0.1 * Math.sin(Math.PI * gone));
      far.material.opacity =
        gone *
        Math.min(1, (1 - p) * 4) *
        (0.8 + 0.2 * Math.sin(t * 3 + seed * 30)) *
        uniforms.uShown.value;
    });
  });

  return {
    root,
    lively(on) {
      gsap.to(uniforms.uLit, { value: on ? 1.3 : 1, duration: 0.7, overwrite: true });
      gsap.to(beamUniforms.uBright, { value: on ? 1.9 : 1, duration: 0.7, overwrite: true });
      gsap.to(rush, { v: on ? 3.4 : 1, duration: 0.7, overwrite: true });
    },
    leave(station) {
      wanted = false;
      const scale = station.scale.x * root.scale.x;
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softLight(),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: false,
          blending: THREE.AdditiveBlending,
        })
      );
      glow.renderOrder = 10;
      glow.scale.set(0.5, 0.5, 1);
      station.parent?.add(glow);
      // the open dome comes to the middle, its lamplight swells, and you go in at it
      const tl = gsap
        .timeline()
        .to(uniforms.uLit, { value: 1.7, duration: 0.7, ease: "power2.in", overwrite: true }, 0)
        .to(rush, { v: 9, duration: 0.5, ease: "power2.in", overwrite: true }, 0)
        .to(
          station.position,
          { x: -slot.x * scale, y: -slot.y * scale, duration: 0.85, ease: "power3.inOut" },
          0
        )
        .to(glow.material, { opacity: 0.9, duration: 0.6, ease: "power2.in" }, 0.55)
        .to(stage.camera.position, { z: 0.9, duration: 0.95, ease: "power2.in" }, 0.5)
        .to(glow.material, { opacity: 0, duration: 0.22, ease: "power1.in" }, 1.3)
        .set(root, { visible: false }, 1.45)
        .addLabel("open", 1.24);
      return { tl, focus: new THREE.Vector2(0, 0) };
    },
  };
}
