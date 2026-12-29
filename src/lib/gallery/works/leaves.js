/* Leaves that open, stir in the wind and dry: a whole crown of them, or a few set one by one. */
import { THREE, V, smooth } from "./kit";
import { VERT } from "./form";
import { LEAVES } from "./can-paint";

/* one leaf: a midrib, and halves that meet it at a slant */
export function blade(wide, steps) {
  const g = new THREE.InstancedBufferGeometry(),
    p = [],
    idx = [];
  for (let i = 0; i <= steps; i++) {
    const v = i / steps,
      w = wide * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.78)), 0.9) + (i === 0 ? 0.012 : 0);
    for (const s of [-1, 0, 1]) p.push(s * w, v, 0);
  }
  for (let i = 0; i < steps; i++)
    for (const s of [0, 1]) {
      const a = i * 3 + s;
      idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setIndex(idx);
  return g;
}
export class Foliage {
  constructor(stage, geometry, u) {
    const own = {
      ...stage.shared,
      uMove: { value: new THREE.Matrix4() },
      uGrow: { value: 1 },
      uDry: { value: 0 },
      uPetal: { value: 0 },
      uTint: { value: V(1, 1, 1) },
      uTint2: { value: V(1, 1, 1) },
      uGone: { value: 0 },
      uSkin: { value: null },
      ...u,
    };
    this.u = own;
    const opt = (fragmentShader) => ({ defines: { LEAF: "" }, uniforms: own, vertexShader: VERT, fragmentShader, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial(opt(LEAVES)));
    this.cast = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial(
        opt(
          /* glsl */ `precision highp float; uniform vec3 uLamp; varying vec3 vBay; varying vec4 vTone; void main() { if (vTone.w < 0.004) discard; gl_FragColor = vec4(length(uLamp - vBay), 0.0, 0.0, 1.0); }`
        )
      )
    );
    this.mesh.frustumCulled = this.cast.frustumCulled = false;
    stage.group.add(this.mesh);
    stage.casters.add(this.cast);
    this.geometry = geometry;
  }
}
/* leaves that are told where to be, one by one */
export class Few extends Foliage {
  constructor(stage, n, wide, u) {
    const g = blade(wide, 9),
      a = {};
    for (const k of ["at", "way", "face", "more"]) g.setAttribute(k, (a[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)));
    g.instanceCount = n;
    super(stage, g, u);
    this.a = a;
  }
  /* `dry`: how much of the scene's drought this one has felt */
  set(i, at, y, f, size, open, chance, dry = 1) {
    const { a } = this;
    a.at.setXYZW(i, at.x, at.y, at.z, 1 - 0.055 * open - 0.0001);
    a.way.setXYZW(i, y.x, y.y, y.z, 0);
    a.face.setXYZW(i, f.x, f.y, f.z, open > 0.001 ? size / (0.55 + 0.45 * smooth(0.055 * open, 0, 0.16)) : 0);
    a.more.setXYZW(i, 9, chance, dry, 0.9);
  }
  done() {
    for (const k in this.a) this.a[k].needsUpdate = true;
  }
}
