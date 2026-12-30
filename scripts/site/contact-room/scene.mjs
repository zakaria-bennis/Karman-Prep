// The writing room behind the Contact page (founder, 2026-12-29): the room of our own cabin, from the valley's village
// (src/lib/valley/village), seen straight on, with letters on a cord and Karman's portrait. make.mjs runs it in a
// browser and saves what it draws. Meters from the cabin's door: x to the right, y up, the window's wall at z -5.2.
import * as THREE from "three";
import { ValleyScene } from "@/lib/valley/scene";
import { letters, picture, portrait, random, shade } from "./paper.mjs";

const WALL = -5.2;
const CORD_Z = -4.78;
/** The glass of the window: left, right, bottom, top. */
const PANE = [-1.85, 0.68, 0.98, 2.5];
/** The lamp on the writing table. */
const LAMP = [0.4, 1.17, -4.92];

/* The room's own light. By day the lamp is off: snow light comes in at the window, and the sun lays the window's shape
   on the table and the floor. By night there is the lamp, and a blue dark. */
const LIGHT = /* glsl */ `
  vec3 wc = vec3(-.585, 1.74, -5.12), toW = wc - vL; float d2 = dot(toW, toW); vec3 lw = toW / sqrt(d2);
  float face = max(dot(Ns, lw) * .8 + .2, 0.) * max(-lw.z + .12, 0.) * 3.6 / (d2 + 1.1);
  vec3 S = normalize(vec3(-.30, .95, -.86)); float far = max((vL.z + 5.12) / -S.z, 0.); vec2 q = vL.xy + S.xy * far; float so = .012 + far * .022;
  float patch_ = smoothstep(-1.80 - so, -1.80 + so, q.x) * smoothstep(.64 + so, .64 - so, q.x) * smoothstep(1.02 - so, 1.02 + so, q.y) * smoothstep(2.46 + so, 2.46 - so, q.y);
  patch_ *= smoothstep(.02, .02 + so, abs(q.x + 1.0)) * smoothstep(.02, .02 + so, abs(q.x + .16)) * smoothstep(.02, .02 + so, abs(q.y - 1.95)) * step(-5.1, vL.z) * max(dot(Ns, S), 0.);
  vec3 dayC = t * (vec3(1.02, 1.05, 1.10) * (.56 + .40 * vB.x + .10 * Ns.y) + vec3(1.05, 1.16, 1.34) * face * 2.3 + vec3(4.6, 4.1, 3.3) * patch_ + vec3(.10, .055, .025) * vB.z);
  vec3 nightC = t * (vec3(.060, .074, .135) * (.65 + .5 * vB.x) + vec3(.10, .15, .34) * face * .8 + vec3(7., 3.7, 1.55) * vec3(.90, 1.04, 1.12) * vB.z * 1.02);
  vec3 col = mix(nightC, dayC, uDay) + glow * mix(1.35, .16, uDay) + (vM > 26.5 && vM < 27.5 ? vec3(.62, .56, .46) * uDay * .8 : vec3(0.));`;

/** The evening outside is a deep blue, and only lamplight in a window keeps its color. */
const EVENING = /* glsl */ `
vec3 evening(vec3 c, float lamps) {
  float l = dot(c, vec3(.3, .5, .2)), lit = lamps * smoothstep(.22, .45, c.r - c.b) * smoothstep(.5, .8, c.r);
  return mix(mix(vec3(.035, .06, .15) + l * vec3(.26, .42, .80), c, lit), c, uDay);
}
`;
function evening(material, lamps) {
  material.fragmentShader = material.fragmentShader
    .replace("void main()", `${EVENING}void main()`)
    .replace(/finish\((c|col)\) \+/, (_, c) => `evening(finish(${c}), ${lamps}) +`);
}

/** Leaves out the faces that `out` picks, by their three corners. */
function without(mesh, out) {
  const { index, attributes } = mesh.geometry;
  const p = attributes.position;
  const kept = [];
  for (let i = 0; i < index.count; i += 3) {
    const face = [0, 1, 2].map((k) => index.getX(i + k));
    if (!out(face.map((v) => [p.getX(v), p.getY(v), p.getZ(v)]))) kept.push(...face);
  }
  mesh.geometry.setIndex(kept);
}

/** The floor, laid again whole, because the cabin's own has none under its rug: boards of the same wood, with the shade
 *  and the lamplight the old boards had (`old`: x, z, shade, lamplight). */
function floor(material, old) {
  const [at, up, uvw, bake, index] = [[], [], [], [], []];
  const r = random(41);
  const [wide, z0, z1, steps] = [0.27, -5.2, 0.6, 58];
  for (let x = -3.6, n = 0; x < 3.7; x += wide, n++) {
    const seed = r() * 9;
    const first = at.length / 3;
    for (let i = 0; i <= steps; i++) {
      const z = z0 + ((z1 - z0) * i) / steps;
      for (const e of [0, 1]) {
        const across = x + 0.002 + e * (wide - 0.004);
        let [shade, light, all] = [0, 0, 0];
        for (const [ox, oz, a, b] of old) {
          const near = Math.exp(-((ox - across) ** 2 + (oz - z) ** 2) * 90) + 1e-30;
          [shade, light, all] = [shade + a * near, light + b * near, all + near];
        }
        at.push(across, 0.036, z);
        up.push(0, 1, 0);
        uvw.push(z, e * wide, seed);
        bake.push(shade / all, 0, light / all, 11 / 255);
      }
      if (i) {
        const k = first + i * 2;
        index.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(up, 3));
  g.setAttribute("uvw", new THREE.Float32BufferAttribute(uvw, 3));
  g.setAttribute("bake", new THREE.Float32BufferAttribute(bake, 4));
  g.setIndex(index);
  const boards = new THREE.Mesh(g, material);
  boards.frustumCulled = false;
  boards.renderOrder = -5;
  /* what shows between them */
  const under = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 7),
    new THREE.MeshBasicMaterial({ color: "#1c0f07" })
  );
  under.name = "under";
  under.rotation.x = -Math.PI / 2;
  under.position.set(0, 0.02, -2.4);
  under.renderOrder = -5;
  const all = new THREE.Group();
  all.add(boards, under);
  return all;
}

window.boot = async (foxSource, plan) => {
  const canvas = document.querySelector("canvas");
  const valley = await ValleyScene.load(canvas, false, true);
  await valley.addCabin("in", () => false);
  valley.renderer.outputColorSpace = THREE.SRGBColorSpace;
  valley.snow.visible = false;
  const room = valley.village.group;
  const inside = room.children.find((o) =>
    o.material?.fragmentShader?.includes("lampC * vec3(.90")
  );
  inside.material.fragmentShader = inside.material.fragmentShader
    .replace(/vec3 col = t \* \(sunC[\s\S]*?glow \* mix\(1\.35, \.95, uDay\);/, LIGHT)
    .replace(
      "sunC * pow(max(dot(Ns, H), 0.), gloss) * vB.y * .6 + lampC * vB.z * .12",
      "lampC * vB.z * .12 * (1. - uDay)"
    );
  const outside = room.children.filter((o) => o.renderOrder === -4)[0];
  outside.material = outside.material.clone();
  outside.material.uniforms = inside.material.uniforms;
  valley.scene.traverse((o) => {
    if (
      o.isMesh &&
      o.material !== inside.material &&
      o !== outside &&
      o.renderOrder !== 6 &&
      o.material.fragmentShader
    )
      if (!o.material.fragmentShader.includes("evening"))
        evening(o.material, o === valley.dome ? "0." : "1.");
  });
  const glass = room.children.find((o) => o.renderOrder === 6);
  glass.material.fragmentShader = glass.material.fragmentShader.replace(
    "vec3(.62, .30, .11)",
    "vec3(.10, .15, .34)"
  );
  /* the lamp on the table is off by day, so the window's frame has only the room's light, and its glass no lamp */
  outside.material.fragmentShader = outside.material.fragmentShader.replace(
    "body * lampC * vB.z",
    "body * lampC * mix(vB.z, .1, uDay)"
  );
  glass.material.fragmentShader = glass.material.fragmentShader.replace(
    "* lamp * .7",
    "* lamp * .7 * (1. - uDay)"
  );
  /* the lamp that hangs from the ceiling is over the visitor's head here */
  const made = inside.geometry.getAttribute("bake");
  const spot = inside.geometry.getAttribute("position");
  const hangs = new Set([9, 10, 17]);
  const { index } = inside.geometry;
  const kept = [];
  const old = [];
  for (let i = 0; i < index.count; i += 3) {
    const v = index.getX(i);
    const lampish =
      spot.getY(v) > 1.9 && spot.getZ(v) > -4.6 && hangs.has(Math.round(made.getW(v) * 255));
    const board = [0, 1, 2].every((k) => spot.getY(index.getX(i + k)) < 0.046);
    if (board && spot.getZ(v) < 0.8 && Math.abs(spot.getX(v)) < 3.7)
      for (const k of [0, 1, 2]) {
        const at = index.getX(i + k);
        old.push([spot.getX(at), spot.getZ(at), made.getX(at), made.getZ(at)]);
      }
    if (!lampish && !board) kept.push(v, index.getX(i + 1), index.getX(i + 2));
  }
  inside.geometry.setIndex(kept);
  /* 26 is the rug: it lies under the phone, so the title stands on bare boards */
  if (plan.rug)
    for (let i = 0; i < spot.count; i++)
      if (Math.round(made.getW(i) * 255) === 26) {
        spot.setX(i, plan.rug[0] + (spot.getX(i) + 0.27) * plan.rug[1]);
        spot.setZ(i, -3.7 + (spot.getZ(i) + 3.7) * plan.rug[2]);
      }
  /* the end of the beam over the window came through the curtain as a crack */
  for (let i = 0; i < spot.count; i++) {
    const [x, y, z] = [spot.getX(i), spot.getY(i), spot.getZ(i)];
    if (
      Math.round(made.getW(i) * 255) === 2 &&
      x > 0.7 &&
      x < 0.92 &&
      y > 2.45 &&
      y < 2.75 &&
      z < -5
    )
      spot.setZ(i, z - 0.06);
  }
  spot.needsUpdate = true;
  room.add(floor(inside.material, old));
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 5),
    new THREE.MeshBasicMaterial({ color: "#fff" })
  );
  sheet.position.set(-0.6, 1.7, -5.5);
  sheet.renderOrder = 5;
  sheet.visible = false;
  room.add(sheet);

  const fox = await picture(foxSource);
  const lamp = new THREE.DirectionalLight("#fff", 1);
  const air = new THREE.HemisphereLight("#fff", "#8a5428", 1);
  valley.scene.add(lamp, air);
  const put = (o, [x, y, z], turn = [0, 0, 0], onto = room) => {
    o.position.set(x, y, z);
    o.rotation.set(...turn);
    onto.add(o);
    return o;
  };
  const [px, py, pw, ph] = plan.portrait;
  if (plan.hangs) put(portrait(fox, pw, ph, 15), [px, py, CORD_Z + 0.03], [-0.03, 0, 0.012]);
  else {
    put(shade(pw * 1.2, ph * 1.2, 0.6), [px + 0.03, py - 0.06, WALL + 0.192]);
    put(portrait(fox, pw, ph, 7), [px, py, WALL + 0.2], [-0.03, 0, 0.008]);
  }

  // the cord sags between its nails; the letters on it are their own pictures, so they can sway (ContactRoom.tsx)
  const letter = letters(fox);
  const r = random(23);
  const twine = new THREE.MeshStandardMaterial({ color: "#d9bf90", roughness: 1 });
  const peg = new THREE.MeshStandardMaterial({ color: "#c08a4e", roughness: 0.8 });
  const [x0, x1, y0, y1, sag] = plan.cord;
  const at = (x) => {
    const t = (x - x0) / (x1 - x0);
    return [x, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), CORD_Z];
  };
  const line = Array.from(
    { length: 24 },
    (_, i) => new THREE.Vector3(...at(x0 + ((x1 - x0) * i) / 23))
  );
  room.add(
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 90, 0.009, 8), twine)
  );
  if (plan.hangs)
    for (const x of [px - pw * 0.35, px + pw * 0.35]) {
      const [, top] = at(x);
      const long = top - py - ph / 2;
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, long, 6), twine);
      put(string, [x, top - long / 2, CORD_Z + 0.02]);
    }
  for (const x of [x0, x1])
    put(new THREE.Mesh(new THREE.SphereGeometry(0.016, 16, 12), peg), at(x));
  // today's post: a loose pile on the table and one on the chest
  let n = 0;
  for (const [x, y, z, count, size] of plan.piles)
    for (let i = 0; i < count; i++) {
      const l = letter(n++, 0.05);
      l.scale.setScalar(size);
      put(
        l,
        [x + (r() - 0.5) * 0.05, y + 0.006 + i * 0.0085, z + (r() - 0.5) * 0.05],
        [-Math.PI / 2, 0, (r() - 0.5) * 0.9]
      );
    }

  const { center, width, top, aspect } = plan.view;
  const tall = width / aspect;
  const far = plan.view.eye[2] - WALL;
  const [ex, ey] = plan.view.eye;
  const view = {
    eye: plan.view.eye,
    look: [0, 0, -1],
    fov: (Math.atan(tall / 2 / far) * 360) / Math.PI,
    shift: [-(center - ex) / tall, -(top - tall / 2 - ey) / tall],
  };
  /** Where a point of the room is in the picture, in shares of its width and height. */
  const seen = ([x, y, z]) => {
    const k = far / (plan.view.eye[2] - z);
    return [(ex + (x - ex) * k - (center - width / 2)) / width, (top - (ey + (y - ey) * k)) / tall];
  };
  const mood = (day) => {
    lamp.color.set(day ? "#eaf2ff" : "#ffd29a");
    air.color.set(day ? "#ffffff" : "#ffd9a8");
    air.groundColor.set(day ? "#c9a784" : "#5a3a26");
    lamp.intensity = day ? 1.9 : 0.95;
    air.intensity = day ? 2.1 : 0.6;
    lamp.position.set(-0.3, 0.8, 1);
    valley.scene.traverse((o) => {
      if (o.name === "under") o.material.color.set(day ? "#9a713f" : "#1c0f07");
      if (o.name === "face") o.material.color.set(day ? "#fbf7ef" : "#c9ab86");
    });
  };
  const draw = (day) =>
    valley.draw({ time: 43, p: 0, day, lean: [0, 0], visit: { view, lifted: 1, birds: null } });

  window.places = () => {
    const [a, b] = [seen([PANE[0], PANE[3], WALL]), seen([PANE[1], PANE[2], WALL])];
    const size = (plan.letter * (far / (plan.view.eye[2] - CORD_Z))) / width;
    return {
      letters: plan.letters.map((x) => seen(at(x))),
      size,
      /* what of the window is in the picture, as its glass-*.webp is cut */
      pane: [...a, ...b].map((v) => Math.min(1, Math.max(0, v))),
      lamp: seen(LAMP),
    };
  };
  window.shot = (mode, w, h) => {
    valley.size(w, h);
    mood(mode === "day" ? 1 : 0);
    draw(mode === "day" ? 1 : 0);
    return canvas.toDataURL("image/png");
  };
  /** How much of the outside shows at each point of the window: what is drawn over a white sheet, less over a black. */
  window.glass = (w, h) => {
    valley.size(w, h);
    mood(1);
    const read = (color) => {
      sheet.visible = true;
      sheet.material.color.set(color);
      draw(1);
      const copy = document.createElement("canvas");
      [copy.width, copy.height] = [w, h];
      const g = copy.getContext("2d");
      g.drawImage(canvas, 0, 0);
      return [copy, g, g.getImageData(0, 0, w, h)];
    };
    const [, , white] = read("#fff");
    const [out, g, black] = read("#000");
    sheet.visible = false;
    for (let i = 0; i < white.data.length; i += 4) {
      const a = white.data[i + 1] - black.data[i + 1];
      black.data.set([255, 255, 255, a < 12 ? 0 : a], i);
    }
    const [l, t, r2, b] = window.places().pane.map((v, i) => Math.round(v * (i % 2 ? h : w)));
    g.putImageData(black, 0, 0);
    const cut = document.createElement("canvas");
    [cut.width, cut.height] = [r2 - l, b - t];
    cut.getContext("2d").drawImage(out, -l, -t);
    return cut.toDataURL("image/png");
  };
  /** The three letters by themselves, side by side, each hung by two pegs from the middle of its cell's top. */
  window.post = (mode, cell) => {
    mood(mode === "day" ? 1 : 0);
    if (mode === "night") lamp.color.set("#ffe4c4");
    if (mode === "night") [lamp.intensity, air.intensity] = [1.5, 1.35];
    const scene = new THREE.Scene();
    scene.add(lamp.clone(), air.clone());
    const high = 0.95;
    for (let i = 0; i < 3; i++) {
      const hang = new THREE.Group();
      const l = letter(i, 0.4 + 0.2 * i);
      l.position.set(0, -0.35, 0.02);
      hang.add(l);
      put(shade(0.94, 0.62, mode === "day" ? 0.24 : 0.4), [0.04, -0.4, -0.1], [0, 0, 0], hang);
      for (const d of [-1, 1])
        put(
          new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.17, 0.03), peg),
          [d * 0.3, -0.015, 0.06],
          [0, 0, d * 0.03],
          hang
        );
      put(hang, [i * 1.2 + 0.6, 0, 0], [0.03, 0.08 * (i - 1), 0], scene);
    }
    const camera = new THREE.OrthographicCamera(0, 3.6, 0.1, 0.1 - high, -5, 5);
    const { renderer } = valley;
    renderer.setSize(cell * 3, Math.round((cell * high) / 1.2), false);
    renderer.setClearColor(0, 0);
    const old = renderer.getContext().getContextAttributes().alpha;
    if (old) {
      renderer.render(scene, camera);
      return canvas.toDataURL("image/png");
    }
    const own = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    own.setSize(cell * 3, Math.round((cell * high) / 1.2), false);
    own.render(scene, camera);
    return own.domElement.toDataURL("image/png");
  };
};
