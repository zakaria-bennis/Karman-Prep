// The mock-up's world: the site's own valley (same land, light, sky, mist and snow) with a cabin standing in it.
import * as T from "three";
import { gridHeights, heightAt, look, GRID, type Heights } from "@/lib/valley/land";
import { LAND, LAND_VERT, SKY_FRAG, SKY_VERT, FLAKE_FRAG, FLAKE_VERT, landFrag } from "@/lib/valley/shader";
import { FLAT_VERT } from "@/lib/valley/lake/paint";
import { CABIN_VERT, cabinFrag, groundFrag, WATER_FRAG, TREE_VERT, treeFrag, GROUND_VERT, landLift } from "./paint";

export let S = 1 / 22;
const q = new URLSearchParams(location.search);
const bin = async (n: string) => new Uint8Array(await (await fetch(n)).arrayBuffer());
async function tex(src: string, rep = false) {
  const i = new Image(); i.src = src; await i.decode(); const t = new T.Texture(i);
  t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.flipY = false;
  if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t;
}
function read(b: ArrayBuffer) {
  const [n, m] = new Uint32Array(b, 0, 2); let o = 8; const g = new T.BufferGeometry();
  for (const [k, s] of [["position", 3], ["normal", 3], ["uvw", 3], ["bake", 4]] as const) { g.setAttribute(k, new T.BufferAttribute(new Float32Array(b, o, n * s), s)); o += n * s * 4; }
  g.setIndex(new T.BufferAttribute(new Uint32Array(b, o, m), 1)); return g;
}
export interface Site { x: number; y: number; z: number; yaw: number; variant: string; lake?: number; flat: number; extra?: string[]; room?: number; village?: boolean; turn?: number; up?: number }
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function make(canvas: HTMLCanvasElement, site: Site) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  const raw = new Response(new Blob([await bin("/valley/height.bin")]).stream().pipeThrough(new DecompressionStream("deflate")));
  const heights: Heights = gridHeights(new Uint8Array(await raw.arrayBuffer()));
  if (site.village) S = 1 / 40;
  // the clearing: the land is levelled round the cabin and blends back into the slope
  const was = heights.slice();
  const R1 = site.flat * S, R2 = R1 * 2.4;
  const mixAt = (x: number, y: number) => 1 - smooth(R1, R2, Math.hypot(x - site.x, (y - site.y)));
  const level = (x: number, y: number) => { const m = mixAt(x, y); return heightAt(was, x, y) * (1 - m) + site.z * m; };
  for (let j = 0; j < GRID.h; j++) for (let i = 0; i < GRID.w; i++) {
    const x = LAND.x0 + ((i + .5) / GRID.w) * (LAND.x1 - LAND.x0), y = LAND.y0 + ((j + .5) / GRID.h) * (LAND.y1 - LAND.y0);
    const m = mixAt(x, y); if (m > 0 && !site.room && !site.village) heights[j * GRID.w + i] = level(x, y) - .05 * smooth(.0, .5, m);
  }
  let flat: T.DataTexture | null = null;
  if (site.village) {
    heights.set(new Float32Array((await bin("/w/out/v-height.bin")).buffer)); const mk = new Float32Array((await bin("/w/out/v-mask.bin")).buffer);
    const half = new Uint8Array(mk.length); for (let i = 0; i < mk.length; i++) half[i] = Math.round(mk[i] * 255);
    flat = new T.DataTexture(half, GRID.w, GRID.h, T.RedFormat, T.UnsignedByteType); flat.minFilter = flat.magFilter = T.LinearFilter; flat.unpackAlignment = 1; flat.needsUpdate = true;
    was.set(heights);
    for (let j = 0; j < GRID.h; j++) for (let i = 0; i < GRID.w; i++) { const x = LAND.x0 + ((i + .5) / GRID.w) * (LAND.x1 - LAND.x0), y = LAND.y0 + ((j + .5) / GRID.h) * (LAND.y1 - LAND.y0);
      const e = Math.max(Math.abs(x - site.x), Math.abs(y - site.y - 20 * S)) / S; heights[j * GRID.w + i] -= .04 * (1 - smooth(104, 124, e)); }
  }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(44, 1, .004, 300);
  const u: Record<string, T.IUniform> = {
    uTime: { value: 0 }, uDay: { value: 0 }, uBreath: { value: 1 }, uPx: { value: 1 }, uCam: { value: camera.position },
    uNoise: { value: await tex("/valley/noise.webp", true) }, uLand: { value: await tex("/valley/land.webp") }, uOpen: { value: await tex("/valley/open.webp") },
    uLake: { value: 0 }, uSite: { value: new T.Vector4(site.x, site.z, -site.y, R1) }, uLit: { value: 1 }, uTurn: { value: site.turn ?? site.yaw }, uFire: { value: 1 },
    uMirror: { value: null }, uProj: { value: new T.Matrix4() }, uCut: { value: -99 }, uLevel: { value: site.lake ?? -9 }, uShade: { value: 1 }, uFlat: { value: flat }, uWide: { value: site.village ? 1 : 0 },
  };
  for (const k of ["uLand", "uOpen"]) { u[k].value.wrapS = u[k].value.wrapT = T.ClampToEdgeWrapping; }
  const mat = (v: string, f: string, o: object = {}) => new T.ShaderMaterial({ uniforms: u, vertexShader: v, fragmentShader: f, defines: site.village ? (site.room ? { VILLAGE: 1, ROOM: 1 } : { VILLAGE: 1 }) : site.lake !== undefined ? { LAKE: 1 } : {}, ...o });
  // land
  const cols = 520, rows: number[] = []; for (let y: number = LAND.y0; y < LAND.y1; y += .05 * Math.max(1, (y - 30) / 5)) rows.push(y);
  const pos = new Float32Array(cols * rows.length * 3); let k = 0;
  for (const y of rows) { const mid = .9 * Math.sin(y * .16 + .4); for (let i = 0; i < cols; i++) { const s = (i / (cols - 1)) * 2 - 1; const x = Math.min(LAND.x1, Math.max(LAND.x0, mid + 18 * (.45 * s + .55 * s ** 3))); pos[k++] = x; pos[k++] = heightAt(heights, x, y); pos[k++] = -y; } }
  const idx = new Uint32Array((cols - 1) * (rows.length - 1) * 6); k = 0;
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, c = a + cols; idx.set([a, a + 1, c + 1, a, c + 1, c], k); k += 6; }
  const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.BufferAttribute(pos, 3)); lg.setIndex(new T.BufferAttribute(idx, 1));
  const land = new T.Mesh(lg, mat(LAND_VERT, landLift(landFrag(16)).replace(/void main\(\) \{(?![\s\S]*void main)/, "uniform float uTurn;\nvoid main() {\n#ifdef ROOM\n if (dot(vP.xz - uSite.xz, vec2(sin(uTurn), cos(uTurn))) > -.006) discard;\n#endif\n")));
  const dome = new T.Mesh(new T.SphereGeometry(120, 48, 32), mat(SKY_VERT, SKY_FRAG, { side: T.BackSide, depthWrite: false })); dome.renderOrder = 1;
  const add = (m: T.Object3D) => { m.frustumCulled = false; scene.add(m); return m; };
  add(land); add(dome);
  const home = new T.Matrix4().makeRotationY(site.yaw).scale(new T.Vector3(S, S, S)).setPosition(site.x, site.z, -site.y);
  // cabin and its ground
  const cg = read((await bin(`/w/out/${site.variant}.bin`)).buffer as ArrayBuffer);
  const cabin = new T.Mesh(cg, mat(CABIN_VERT, cabinFrag(16), { side: T.DoubleSide })); cabin.applyMatrix4(home); cabin.renderOrder = -2; if (!site.room) add(cabin);
  const gg = read((await bin(`/w/out/${site.variant}-ground.bin`)).buffer as ArrayBuffer);
  if (site.village) { const n = gg.getAttribute("position").count, uu = gg.getAttribute("uvw"), bl = new Float32Array(n); for (let i = 0; i < n; i++) { bl[i] = uu.getY(i); uu.setY(i, 0); } gg.setAttribute("blend", new T.BufferAttribute(bl, 1)); gg.applyMatrix4(home); } else { // drape: the patch is the clearing in the middle and the land's own shape at its edge
    const p = gg.getAttribute("position"), v = new T.Vector3(), blend = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const up = v.y; v.y = 0; v.applyMatrix4(home); const m = mixAt(v.x, -v.z); blend[i] = m; p.setXYZ(i, v.x, level(v.x, -v.z) + up * S * smooth(.02, .5, m) - .02 * (1 - smooth(.0, .12, m)), v.z); }
    gg.setAttribute("blend", new T.BufferAttribute(blend, 1)); const keep = gg.getAttribute("normal"); gg.computeVertexNormals(); void keep;
  }
  const inv = home.clone().invert(); u.uInv = { value: inv };
  const ground = new T.Mesh(gg, mat(GROUND_VERT, groundFrag(16))); ground.renderOrder = -1; if (!site.room || site.village) add(ground);
  for (const e of site.extra ?? []) { const g = read((await bin(`/w/out/${e}.bin`)).buffer as ArrayBuffer); const m = new T.Mesh(g, mat(CABIN_VERT, cabinFrag(16), { side: T.DoubleSide })); m.applyMatrix4(e === "inside" && site.village ? home.clone().multiply(new T.Matrix4().makeRotationY(site.turn ?? 0).setPosition(0, site.up ?? 0, 0)) : home); m.renderOrder = -3; add(m); }
  const flakes = new T.BufferGeometry(); { let sd = 7; const nx = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const c = 900;
    flakes.setAttribute("position", new T.BufferAttribute(Float32Array.from({ length: c * 3 }, nx), 3)); flakes.setAttribute("r", new T.BufferAttribute(Float32Array.from({ length: c }, nx), 1)); }
  const snow = new T.Points(flakes, mat(FLAKE_VERT, FLAKE_FRAG, { transparent: true, depthWrite: false })); snow.renderOrder = 5; add(snow);
  // water
  let mirror: T.WebGLRenderTarget | null = null, water: T.Mesh | null = null; const below = new T.PerspectiveCamera();
  if (site.lake !== undefined) {
    mirror = new T.WebGLRenderTarget(8, 8, { samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); u.uMirror.value = mirror.texture;
    water = new T.Mesh(new T.PlaneGeometry(40, 80), mat(FLAT_VERT, WATER_FRAG, { transparent: true })); water.rotation.x = -Math.PI / 2; water.position.set(0, site.lake, -site.y - 10); add(water); water.renderOrder = 1.2;
  }
  const api = {
    u, scene, camera, renderer, heights, home, site, mat, add, S, T,
    local: (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyMatrix4(home),
    homeCam: (p: number, t = 40) => { const l = look(was, p, t, [0, 0]); return { eye: [l.eye[0], l.eye[2], -l.eye[1]], at: [l.at[0], l.at[2], -l.at[1]], roll: l.roll }; },
    draw(o: { eye: number[]; at: number[]; roll?: number; fov: number; day: number; time: number; w: number; h: number; lift: number; shift?: [number, number]; fire?: number; flakes?: number }) {
      renderer.setPixelRatio(1); if (canvas.width !== o.w || canvas.height !== o.h) renderer.setSize(o.w, o.h, false);
      camera.fov = o.fov; camera.aspect = o.w / o.h; camera.position.set(o.eye[0], o.eye[1], o.eye[2]); camera.up.set(o.roll ?? 0, 1, 0); camera.lookAt(o.at[0], o.at[1], o.at[2]);
      if (o.shift) camera.setViewOffset(camera.aspect, 1, o.shift[0], o.shift[1], camera.aspect, 1); else camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      u.uDay.value = o.day; u.uTime.value = o.time; u.uBreath.value = 1 + .1 * Math.sin(o.time * .13); u.uPx.value = o.h; u.uLit.value = o.lift; u.uFire.value = o.fire ?? 1; dome.position.copy(camera.position); snow.visible = (o.flakes ?? 1) > 0;
      if (water && mirror) {
        const L = site.lake!; mirror.setSize(o.w, o.h); water.visible = false; snow.visible = false; ground.visible = true;
        const e = camera.position, d = new T.Vector3(); camera.getWorldDirection(d); below.fov = o.fov; below.aspect = o.w / o.h; below.near = .004; below.far = 300;
        below.position.set(e.x, 2 * L - e.y, e.z); below.up.set(0, 1, 0); below.lookAt(e.x + d.x, 2 * L - e.y - d.y, e.z + d.z); if (o.shift) below.setViewOffset(below.aspect, 1, o.shift[0], -o.shift[1], below.aspect, 1); else below.clearViewOffset(); below.updateProjectionMatrix(); below.updateMatrixWorld();
        const pl = new T.Plane(new T.Vector3(0, 1, 0), -L + .0005); renderer.clippingPlanes = []; u.uShade.value = 1; const cam0 = e.clone(); void pl; void cam0;
        u.uCut.value = L; renderer.setRenderTarget(mirror); renderer.render(scene, below); renderer.setRenderTarget(null); u.uCut.value = -99;
        u.uProj.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(below.projectionMatrix).multiply(below.matrixWorldInverse); water.visible = true; snow.visible = (o.flakes ?? 1) > 0;
      }
      renderer.render(scene, camera); renderer.getContext().finish();
    },
  };
  return api;
}
void q;
(window as unknown as { make: unknown }).make = make;
