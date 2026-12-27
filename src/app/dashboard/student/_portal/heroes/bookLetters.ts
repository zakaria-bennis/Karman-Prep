// What rises from the Library's open book: letters lift off the print and light as they climb, and at the top of their
// rise fold into paper birds that fly off over the meadow (founder: "the occasional gliding bird").
import * as THREE from "three";

/** One letter written in light, with an amber edge so it reads on the pale sky as well as on the page. */
function glyph(char: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.font = "italic 600 78px Georgia, 'Times New Roman', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.shadowColor = "rgba(255, 150, 44, 0.9)";
  g.shadowBlur = 16;
  g.strokeStyle = "rgba(196, 98, 14, 0.95)";
  g.lineWidth = 3.5;
  g.strokeText(char, 64, 66);
  g.shadowBlur = 7;
  g.fillStyle = "#fff4d6";
  g.fillText(char, 64, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* A folded paper bird, flying toward +z: a keel, a neck that rises to a bent head, a raised tail, and two wings of two
   panels each. 14 triangles; only the wings move. */
const BODY = [
  // the keel, left and right
  [0.026, 0.02, 0.07, 0, -0.045, 0.03, 0.026, 0.02, -0.08],
  [-0.026, 0.02, 0.07, -0.026, 0.02, -0.08, 0, -0.045, 0.03],
  // the neck, and the head folded down from it
  [0.02, 0.01, 0.06, 0, 0.115, 0.165, 0, -0.04, 0.04],
  [-0.02, 0.01, 0.06, 0, -0.04, 0.04, 0, 0.115, 0.165],
  [0, 0.115, 0.165, 0.012, 0.09, 0.155, 0, 0.066, 0.225],
  [0, 0.115, 0.165, 0, 0.066, 0.225, -0.012, 0.09, 0.155],
  // the tail
  [0.02, 0.01, -0.07, 0, -0.03, -0.03, 0, 0.1, -0.2],
  [-0.02, 0.01, -0.07, 0, 0.1, -0.2, 0, -0.03, -0.03],
].flat();
const WINGS = 6 * 9;

function paperBird(material: THREE.Material) {
  const geo = new THREE.BufferGeometry();
  const at = new Float32Array(BODY.length + WINGS);
  at.set(BODY);
  geo.setAttribute("position", new THREE.BufferAttribute(at, 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  /** The wings: how far up the inner panel stands, and the outer one, which follows it. */
  const flap = (inner: number, outer: number) => {
    let n = BODY.length;
    const put = (...points: number[][]) => {
      for (const p of points) for (const v of p) at[n++] = v;
    };
    for (const s of [-1, 1]) {
      const my = 0.02 + Math.sin(inner) * 0.15;
      const mx = s * (0.024 + Math.cos(inner) * 0.15);
      const tip = [mx + s * Math.cos(outer) * 0.18, my + Math.sin(outer) * 0.18, -0.085];
      const rf = [s * 0.024, 0.02, 0.06];
      const rb = [s * 0.024, 0.02, -0.07];
      const mf = [mx, my, 0.05];
      const mb = [mx, my, -0.075];
      put(rf, mf, rb, mf, mb, rb, mf, tip, mb);
    }
    geo.attributes.position.needsUpdate = true;
  };
  return { mesh, flap };
}

const LETTERS = "aegkRnstwy&Qmfbd".split("");
const EMBER = new THREE.Color(0xffa347);
const LIT = new THREE.Color(0xffffff);
const smooth = (a: number, b: number, v: number) => {
  const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export function buildLetters(
  root: THREE.Group,
  book: THREE.Group,
  clippingPlanes: THREE.Plane[],
  page: { wide: number; tall: number; z: number }
) {
  const paper = new THREE.MeshStandardMaterial({
    color: 0xfff1d8,
    emissive: 0xa8744a,
    emissiveIntensity: 0.55,
    roughness: 0.85,
    side: THREE.DoubleSide,
    flatShading: true,
    clippingPlanes,
  });
  const flock = LETTERS.map((char, i) => {
    const letter = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glyph(char),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        clippingPlanes,
      })
    );
    letter.renderOrder = 3;
    const bird = paperBird(paper);
    root.add(letter, bird.mesh);
    const seed = (i * 0.618) % 1;
    const side = i % 2 ? 1 : -1;
    // the place on the page it lifts from
    const from = new THREE.Vector3(
      side * page.wide * (0.22 + 0.6 * ((i * 0.29) % 1)),
      page.tall * (0.36 - 0.6 * seed),
      page.z
    );
    return { letter, bird, phase: i / LETTERS.length, seed, from, speed: 0.058 + (i % 5) * 0.005 };
  });

  const start = new THREE.Vector3();
  const head = new THREE.Vector3();
  const none = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const turn = new THREE.Matrix4();

  /** `shown` is 1 while the book is open; the letters go as it shuts, and the birds fly on. */
  return (t: number, dt: number, rush: number, shown: number) =>
    flock.forEach(({ letter, bird, from, seed, ...own }, i) => {
      const f = flock[i];
      f.phase = (own.phase + dt * own.speed * rush) % 1;
      const k = f.phase;
      const rise = Math.min(1, k / 0.42);
      const climb = 1 - (1 - rise) ** 1.8;
      start.copy(from).applyMatrix4(book.matrix);
      const x = start.x * (1 + climb * 0.3) + Math.sin(k * 9 + seed * 20) * 0.1 * climb;
      const y = start.y + climb * (0.85 + seed * 0.5);
      const z = start.z + (0.85 - start.z) * smooth(0, 0.5, rise);
      // the letter: ink on the page, light by the time it is clear of it
      const fold = smooth(0.36, 0.43, k);
      letter.position.set(x, y, z);
      const size = 0.09 + 0.25 * smooth(0, 0.8, rise);
      letter.scale.set(size * (1 - fold), size, 1);
      letter.material.color.lerpColors(EMBER, LIT, smooth(0.02, 0.16, k));
      letter.material.opacity = smooth(0, 0.035, k) * (1 - fold * 0.4) * shown;
      letter.material.rotation = Math.sin(k * 6 + seed * 9) * 0.35 * climb;
      letter.visible = fold < 1;
      // the bird it folds into: each keeps its own heading, climbs, and is gone
      const fly = Math.max(0, (k - 0.38) / 0.62);
      bird.mesh.visible = fly > 0;
      if (fly <= 0) return;
      // most go left, over the meadow; to the right the night begins
      const heading = 0.35 + seed * 2.75;
      const far = (0.7 * fly + fly * fly) * 3.3;
      head.set(Math.cos(heading), 0.12 + Math.sin(heading) * 0.36, 0.45 - 0.9 * fly).normalize();
      const drift = Math.sin(fly * 8 + seed * 6) * 0.14 * fly;
      bird.mesh.position.set(x + head.x * far, y + head.y * far + drift, z + head.z * far * 0.4);
      bird.mesh.quaternion.setFromRotationMatrix(turn.lookAt(head, none, up));
      bird.mesh.rotateZ(Math.sin(fly * 5 + seed * 12) * 0.3);
      bird.mesh.scale.setScalar((1.15 + seed * 0.5) * smooth(0, 0.1, fly) * (1 - 0.35 * fly));
      // a few beats, then a glide
      const beat = t * (7.5 + seed * 3) + seed * 40;
      const working = 0.18 + 0.82 * smooth(-0.2, 0.5, Math.sin(t * 0.9 + seed * 17));
      bird.flap(
        0.22 + Math.sin(beat) * 0.62 * working,
        0.02 + Math.sin(beat - 0.9) * 0.8 * working
      );
    });
}
