// The Math half's own marvel (founder, 2026-12-23): what the open book is to Reading and Writing. A brass orrery hangs
// over the lake: rings within rings, engraved in degrees and radians, each on its own axis; five small worlds going
// round on their arms; and at the middle a sun burning inside a crystal of twenty faces, the solid Kepler put at the
// heart of his own. Signs written in light drift up out of it, as letters do from the book.
import { gsap } from "gsap";
import * as THREE from "three";
import {
  DEGREES,
  RADIANS,
  TAU,
  band,
  engraving,
  flatRing,
  saturnRings,
  sign,
  softLight,
  worldFace,
  type World,
} from "./orreryParts";
import type { Stage } from "./stage";

/** How far out each world goes round, how large it is, how fast, and where it starts. */
const WORLDS: {
  kind: World;
  far: number;
  size: number;
  speed: number;
  from: number;
  lift: number;
}[] = [
  { kind: "ember", far: 0.47, size: 0.062, speed: 0.62, from: 2.4, lift: 0.02 },
  { kind: "earth", far: 0.66, size: 0.108, speed: 0.4, from: 0.4, lift: -0.03 },
  { kind: "giant", far: 0.87, size: 0.145, speed: 0.22, from: 3.7, lift: 0.03 },
  { kind: "ice", far: 1.03, size: 0.09, speed: 0.16, from: 5.4, lift: -0.02 },
];
const SIGNS = ["π", "√", "x²", "θ", "∑", "÷", "∞", "y", "%", "≤", "f(x)", "△"];

export interface Orrery {
  root: THREE.Group;
  lively(on: boolean): void;
  /** Chosen: it comes to the middle and you go in between its rings, to the sun. "open" is when the sky opens. */
  leave(station: THREE.Group): { tl: gsap.core.Timeline; focus: THREE.Vector2 };
}

export function buildOrrery(stage: Stage, clip: THREE.Plane): Orrery {
  const clippingPlanes = [clip];
  const root = new THREE.Group();
  const machine = new THREE.Group();
  root.add(machine);

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd8a24a,
    metalness: 1,
    roughness: 0.27,
    clippingPlanes,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x8a5a24,
    metalness: 1,
    roughness: 0.38,
    clippingPlanes,
  });
  const engraved = (names: string[]) =>
    new THREE.MeshStandardMaterial({
      map: engraving(names),
      color: 0xe9b862,
      metalness: 0.92,
      roughness: 0.34,
      clippingPlanes,
    });
  const inRadians = engraved(RADIANS);
  const inDegrees = engraved(DEGREES);

  // the sun lights the brass and the worlds from inside; a cool moon catches the outer edges
  const sunlight = new THREE.PointLight(0xffb95e, 5.5, 0, 1.6);
  const moonlight = new THREE.DirectionalLight(0xa9c4ff, 1.1);
  moonlight.position.set(3, 4, 2.5);
  root.add(moonlight, moonlight.target);

  // ---- the rings, each hung inside the last ----
  const outer = new THREE.Group();
  outer.add(flatRing(1.27, 1.42, 0.05, brass, inRadians));
  outer.rotation.set(1.28, 0, 0.42);
  const middle = new THREE.Group();
  middle.add(band(1.24, 0.13, 0.022, brass, inDegrees));
  middle.rotation.set(0.42, 0, -0.3);
  const inner = new THREE.Group();
  inner.add(flatRing(1.12, 1.18, 0.034, dark, inDegrees));
  inner.rotation.set(1.62, 0.2, -0.9);
  machine.add(outer, middle, inner);
  // the pins each ring turns on
  const pin = (at: number, ring: THREE.Group, angle: number) => {
    for (const side of [0, Math.PI]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14), brass);
      knob.position.set(Math.cos(angle + side) * at, 0, Math.sin(angle + side) * at);
      ring.add(knob);
    }
  };
  pin(1.455, outer, 0.6);
  pin(1.255, middle, 1.9);
  pin(1.2, inner, 0.2);

  // ---- the axis through it all, with a finial at each end ----
  const axis = new THREE.Group();
  axis.rotation.z = -0.3;
  axis.add(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 3.1, 14), dark));
  for (const side of [1, -1]) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.15, 20), brass);
    tip.position.y = side * 1.62;
    if (side < 0) tip.rotation.z = Math.PI;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), brass);
    bead.position.y = side * 1.5;
    axis.add(tip, bead);
  }
  machine.add(axis);

  // ---- the sun, inside its crystal ----
  const heart = new THREE.Group();
  machine.add(heart);
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 40, 28),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.1, 0.95), clippingPlanes })
  );
  heart.add(sun, sunlight);
  const solid = new THREE.IcosahedronGeometry(0.27, 0);
  const crystal = new THREE.Group();
  crystal.add(
    new THREE.Mesh(
      solid,
      new THREE.MeshPhysicalMaterial({
        color: 0xfff0d2,
        metalness: 0,
        roughness: 0.04,
        transparent: true,
        opacity: 0.17,
        envMapIntensity: 3,
        flatShading: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        clippingPlanes,
      })
    )
  );
  // its thirty edges in thin brass, a bead where they meet
  const edges = new THREE.EdgesGeometry(solid).attributes.position;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < edges.count; i += 2) {
    const a = new THREE.Vector3().fromBufferAttribute(edges, i);
    const b = new THREE.Vector3().fromBufferAttribute(edges, i + 1);
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0066, 0.0066, a.distanceTo(b), 8),
      brass
    );
    bar.position.copy(a).lerp(b, 0.5);
    bar.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    crystal.add(bar);
  }
  heart.add(crystal);

  const light = (map: THREE.Texture, size: number, z: number) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        clippingPlanes,
      })
    );
    s.scale.setScalar(size);
    s.position.z = z;
    return s;
  };
  const near = light(
    softLight([
      [0, "rgba(255,232,176,.95)"],
      [0.16, "rgba(255,196,100,.42)"],
      [0.45, "rgba(255,150,60,.1)"],
      [1, "rgba(255,130,40,0)"],
    ]),
    2.1,
    0.02
  );
  const far = light(
    softLight([
      [0, "rgba(255,190,110,.3)"],
      [0.5, "rgba(255,140,70,.08)"],
      [1, "rgba(255,120,60,0)"],
    ]),
    6.4,
    -1.6
  );
  far.renderOrder = -3;
  root.add(far, near);

  // ---- the worlds, each at the end of its arm, its path a thread of brass ----
  const plane = new THREE.Group();
  plane.rotation.set(0.36, 0, 0.17);
  machine.add(plane);
  const ball = new THREE.SphereGeometry(1, 40, 28);
  const worlds = WORLDS.map(({ kind, far: r, size, lift, ...rest }) => {
    const thread = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0042, 8, 160), dark);
    thread.rotation.x = Math.PI / 2;
    const arm = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, r - 0.29, 10), brass);
    rod.rotation.z = Math.PI / 2;
    rod.position.x = 0.29 + (r - 0.29) / 2;
    const body = new THREE.Mesh(
      ball,
      new THREE.MeshStandardMaterial({
        map: worldFace(kind),
        roughness: kind === "earth" ? 0.5 : 0.85,
        metalness: 0,
        emissive: 0x223050,
        emissiveIntensity: 0.5,
        clippingPlanes,
      })
    );
    body.scale.setScalar(size);
    body.position.set(r, lift, 0);
    body.rotation.z = 0.3;
    arm.add(rod, body);
    if (kind === "giant") {
      const geo = new THREE.RingGeometry(size * 1.4, size * 2.35, 96, 1);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.floor(i / 97), 0.5);
      const rings = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          map: saturnRings(),
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          clippingPlanes,
        })
      );
      rings.position.copy(body.position);
      rings.rotation.set(-1.15, 0.28, 0);
      arm.add(rings);
    }
    let moon: THREE.Mesh | null = null;
    if (kind === "earth") {
      moon = new THREE.Mesh(
        ball,
        new THREE.MeshStandardMaterial({ map: worldFace("moon"), roughness: 0.95, clippingPlanes })
      );
      moon.scale.setScalar(0.028);
      arm.add(moon);
    }
    plane.add(thread, arm);
    return { arm, body, moon, r, lift, ...rest };
  });

  // ---- signs in light, and the gold dust they rise in ----
  const signs = SIGNS.map((text, i) => {
    const s = light(sign(text), 1, 0);
    root.add(s);
    return {
      s,
      phase: i / SIGNS.length,
      seed: (i * 0.618) % 1,
      speed: 0.05 + ((i * 7) % 5) * 0.006,
    };
  });
  const DUST = 420;
  const dustGeo = new THREE.BufferGeometry();
  const seeds = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++)
    seeds.set([(i * 0.61803) % 1, (i * 0.7549) % 1, (i * 0.5698) % 1], i * 3);
  dustGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
  dustGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
  const dustUniforms = {
    uTime: { value: 0 },
    uPx: { value: 1 },
    uClip: { value: new THREE.Vector4() },
  };
  const dust = new THREE.Points(
    dustGeo,
    new THREE.ShaderMaterial({
      uniforms: dustUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aSeed; uniform float uTime, uPx; varying float vA; varying vec2 vW;
        void main() {
          float t = fract(aSeed.x + uTime * (.012 + .012 * aSeed.y));
          float a = aSeed.y * 6.2832 + uTime * (.1 + .12 * aSeed.z), r = .5 + 1.15 * sqrt(aSeed.z);
          vec3 p = vec3(cos(a) * r, (t - .42) * 3., sin(a) * r);
          vec4 w = modelMatrix * vec4(p, 1.); vW = w.xy;
          vA = smoothstep(0., .15, t) * smoothstep(1., .6, t) * (.45 + .55 * sin(uTime * (1. + aSeed.z * 2.) + aSeed.x * 40.));
          gl_Position = projectionMatrix * viewMatrix * w; gl_PointSize = uPx * (.4 + aSeed.y * aSeed.y);
        }`,
      fragmentShader: `uniform vec4 uClip; varying float vA; varying vec2 vW;
        void main() { if (dot(uClip.xy, vW) + uClip.w < 0.) discard; float r = length(gl_PointCoord - .5);
          gl_FragColor = vec4(vec3(1., .82, .5), (exp(-r * r * 90.) + .18 * exp(-r * 9.)) * smoothstep(.5, .3, r) * max(vA, 0.)); }`,
    })
  );
  dust.frustumCulled = false;
  root.add(dust);

  // gsap turns this up when the mouse is on Math: everything goes round faster
  const rush = { v: 1 };
  let turned = 3;
  if (!stage.still) {
    gsap.from(machine.scale, {
      x: 0.001,
      y: 0.001,
      z: 0.001,
      duration: 0.7,
      ease: "back.out(1.3)",
      delay: 0.35,
    });
    gsap.to(machine.position, {
      y: 0.07,
      duration: 3.6,
      ease: "sine.inOut",
      repeat: -1,
      yoyo: true,
    });
  }
  stage.onLayout((l) => {
    dustUniforms.uPx.value = (stage.renderer.domElement.height / (2 * l.halfH)) * 0.085;
  });
  stage.onFrame((t, dt) => {
    turned += dt * rush.v;
    const a = turned;
    outer.rotation.y = a * 0.05;
    outer.rotation.x = 1.28 + Math.sin(a * 0.13) * 0.16;
    middle.rotation.set(0.42 + Math.sin(a * 0.11) * 0.1, a * -0.08, -0.3);
    inner.rotation.set(1.62 + a * 0.09, 0.2, -0.9);
    crystal.rotation.set(a * 0.17, a * 0.23, 0);
    worlds.forEach((w) => {
      w.arm.rotation.y = -(w.from + a * w.speed);
      w.body.rotation.y = a * 0.8;
      w.moon?.position.set(w.r + Math.cos(a * 1.7) * 0.17, w.lift + 0.02, Math.sin(a * 1.7) * 0.17);
    });
    const breath = 1 + Math.sin(t * 1.3) * 0.05 + (rush.v - 1) * 0.06;
    near.scale.setScalar(2.1 * breath);
    near.position.y = far.position.y = machine.position.y;
    sunlight.intensity = 5.5 * breath;
    signs.forEach(({ s, phase, seed, speed }) => {
      const p = (phase + a * speed) % 1;
      const angle = seed * TAU + p * 2.4;
      const r = 0.35 + p * 1.25;
      s.position.set(Math.cos(angle) * r, -0.2 + p * 1.95, Math.sin(angle) * 0.6 + 0.4);
      const size = 0.2 + p * 0.14;
      s.scale.set(size * 1.5, size, 1);
      s.material.rotation = Math.sin(a * 0.5 + seed * 9) * 0.2;
      s.material.opacity = Math.min(1, p * 6) * Math.min(1, (1 - p) * 2.6) * 0.95;
    });
    dustUniforms.uTime.value = a;
    dustUniforms.uClip.value.set(clip.normal.x, clip.normal.y, 0, clip.constant);
  });

  return {
    root,
    lively(on) {
      gsap.to(rush, { v: on ? 4 : 1, duration: 0.7, overwrite: true });
    },
    leave(station) {
      const focus = new THREE.Vector2(0, 0);
      const scale = station.scale.x;
      const tl = gsap
        .timeline()
        .to(rush, { v: 9, duration: 0.5, ease: "power2.in", overwrite: true }, 0)
        .to(station.position, { x: 0, y: 0, duration: 0.85, ease: "power3.inOut" }, 0)
        .to(
          station.scale,
          {
            x: scale * 1.15,
            y: scale * 1.15,
            z: scale * 1.15,
            duration: 0.8,
            ease: "power2.inOut",
          },
          0
        )
        // in between the rings, to the sun
        .to(stage.camera.position, { z: 0.45, duration: 0.95, ease: "power2.in" }, 0.7)
        .to(near.material, { opacity: 0, duration: 0.3 }, 1.35)
        .set(root, { visible: false }, 1.65)
        .addLabel("open", 1.4);
      return { tl, focus };
    },
  };
}
