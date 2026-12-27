// The Reading and Writing half of the Library's hero: an open book, and what rises from the pages. Its shape and the
// evening light on it come from bookLight.ts; the print is real text, set here in a serif; the pages turn live, and the
// letters that lift off them are bookLetters.ts.
import { gsap } from "gsap";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { boundLeather } from "./bookCover";
import { arch, bookLight, FOLD, H, lightBook, OPEN, paper, T, W } from "./bookLight";
import { buildLetters } from "./bookLetters";
import { LEAVES } from "./pageArt";
import { FACES, MEDALLION_FROM_TOP, type Face } from "./coverArt";
import type { Page } from "./bookPages";
import type { Press } from "./press";
import type { Stage } from "./stage";

const SEG = 18;

/** Fine noise, used as the grain of the leather. */
function grain(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const img = g.createImageData(128, 128);
  let seed = 3;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 110 + (seed % 90);
    img.data.set([v, v, v, 255], i);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 4);
  return t;
}

export interface Book {
  /** The book and all that belongs to it; the stage positions this. */
  root: THREE.Group;
  lively(on: boolean): void;
  /** Chosen: the book closes in the middle of the screen and takes you in. The timeline's label "open"
   *  is when the sky should open onto the page, and `focus` is where, in world units. */
  leave(station: THREE.Group): { tl: gsap.core.Timeline; focus: THREE.Vector2 };
}

export function buildBook(stage: Stage, clip: THREE.Plane, pages: Page[], press: Press): Book {
  const clippingPlanes = [clip];
  const root = new THREE.Group();
  const book = new THREE.Group();
  book.rotation.set(-0.76, 0.26, 0.04);
  root.add(book);

  // the evening sun, for the few parts that are lit live: the spine, the ribbon and the paper birds
  const key = new THREE.DirectionalLight(0xffc98c, 1.9);
  key.position.set(-2.6, 3.4, 2.2);
  root.add(key, key.target);
  const light = bookLight();

  const leather = new THREE.MeshPhysicalMaterial({
    color: 0x6f3423,
    roughness: 0.62,
    clearcoat: 0.3,
    clearcoatRoughness: 0.55,
    bumpMap: grain(),
    bumpScale: 0.6,
    clippingPlanes,
  });
  // The outside of the binding faces away until the book closes: each face is dressed once the scene stands, one at a
  // time, or at the latest as the book begins to close.
  const bare = new Map<Face, () => void>();
  const outside = (face: Face, geo: THREE.PlaneGeometry) => {
    const plate = new THREE.Mesh<THREE.PlaneGeometry, THREE.Material>(geo, leather);
    plate.rotation.y = Math.PI;
    plate.visible = false;
    bare.set(face, () => {
      bare.delete(face);
      const dressed = boundLeather(clippingPlanes, press.now(face));
      for (const t of [dressed.map, dressed.bumpMap, dressed.roughnessMap])
        if (t) stage.renderer.initTexture(t);
      plate.material = dressed;
      plate.visible = true;
    });
    return plate;
  };
  FACES.forEach((face, i) =>
    gsap.delayedCall(2.5 + i * 0.5, () =>
      press.get(face).then((printed) => printed && bare.get(face)?.())
    )
  );
  let medallion!: THREE.Mesh;
  const hinges: { hinge: THREE.Group; side: number }[] = [];

  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.rotation.y = -side * OPEN;
    hinges.push({ hinge, side });
    // the tooled outside of the cover: the front is the left half, as in any book read left to right
    const plate = outside(side < 0 ? "front" : "back", new THREE.PlaneGeometry(W + 0.11, H + 0.13));
    plate.position.set((side * (W + 0.16)) / 2, 0, -0.0412);
    if (side < 0) medallion = plate;
    // the page that lies open on this side
    const geo = new THREE.PlaneGeometry(W * 0.985, H * 0.985, SEG, 1);
    const pos = geo.attributes.position;
    for (let j = 0; j <= SEG; j++) {
      const u = j / SEG;
      for (const k of [j, j + SEG + 1]) {
        pos.setX(k, side * W * 0.985 * u);
        pos.setZ(k, arch(u));
      }
    }
    const lying = new THREE.Mesh(
      geo,
      paper(
        light,
        pages[side < 0 ? 0 : 1],
        { value: side < 0 ? 1 : 0 },
        side < 0 ? "back" : "front"
      )
    );
    lying.position.z = FOLD + 0.004;
    hinge.add(plate, lying);
    book.add(hinge);
  }
  const spine = new THREE.Mesh(new RoundedBoxGeometry(0.2, H + 0.18, 0.13, 3, 0.03), leather);
  spine.position.z = -0.015;
  const spineFace = outside("spine", new THREE.PlaneGeometry(0.17, H + 0.1));
  spineFace.position.z = -0.0655;
  spine.add(spineFace);
  book.add(spine);

  // the bottom of the fold, where the two blocks of pages are sewn
  const sewn = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, H * 0.97),
    new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 1, clippingPlanes })
  );
  sewn.position.z = FOLD - 0.012;
  book.add(sewn);

  // the light of the book: a warm glow that lies on the open pages and breathes
  const glowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255, 226, 150, 0.75)");
    grad.addColorStop(0.5, "rgba(255, 196, 96, 0.25)");
    grad.addColorStop(1, "rgba(255, 180, 80, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      clippingPlanes,
    })
  );
  aura.position.set(0, 0.35, 0.9);
  aura.scale.set(6.4, 4.6, 1);
  root.add(aura);

  // a silk ribbon that hangs out of the foot of the book and sways
  const ribbonGeo = new THREE.PlaneGeometry(0.1, 1, 1, 12);
  const ribbon = new THREE.Mesh(
    ribbonGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x6d1512,
      roughness: 0.5,
      sheen: 1,
      sheenRoughness: 0.35,
      sheenColor: new THREE.Color(0xd9654a),
      side: THREE.DoubleSide,
      clippingPlanes,
    })
  );
  ribbon.position.set(0.14, -H / 2 - 0.004, FOLD + 0.13);
  book.add(ribbon);

  // leaves that lift, curl and turn. Each is one sheet with print on both faces.
  const leaves = Array.from({ length: LEAVES }, (_, i) => {
    const geo = new THREE.PlaneGeometry(W * 0.97, H * 0.975, SEG, 1);
    const group = new THREE.Group();
    const over = { value: 0 };
    group.add(
      new THREE.Mesh(geo, paper(light, pages[3 + i * 2], over, "front")),
      new THREE.Mesh(geo, paper(light, pages[2 + i * 2], over, "back"))
    );
    group.position.z = FOLD + 0.012 + i * 0.004;
    book.add(group);
    return { geo, p: 0, over, group };
  });
  const bend = (leaf: (typeof leaves)[number], stir = 0) => {
    const pos = leaf.geo.attributes.position;
    const p = leaf.p + stir;
    const turn = OPEN + (Math.PI - 2 * OPEN) * p;
    const curl = Math.sin(Math.PI * p) * 1.15;
    for (let j = 0; j <= SEG; j++) {
      const u = j / SEG;
      const a = turn + curl * (0.32 - u * 0.85);
      const along = W * 0.97 * u;
      const up = arch(u) * (1 - 2 * p);
      const x = Math.cos(a) * along - Math.sin(a) * up;
      const z = Math.sin(a) * along + Math.cos(a) * up;
      for (const k of [j, j + SEG + 1]) {
        pos.setX(k, x);
        pos.setZ(k, z);
      }
    }
    pos.needsUpdate = true;
    leaf.geo.computeVertexNormals();
  };
  // Always forward, as a book is read: a page lifts, is carried over and settles; once the next has covered it, it goes
  // back under the others, out of sight. Now and then the wind takes two or three together.
  const order = leaves.map((_, i) => i);
  const flip = gsap.timeline({ paused: stage.still, autoRemoveChildren: true });
  let landed: number | null = null;
  const stack = () =>
    order.forEach((leaf, i) => {
      // on the right the next to turn lies on top; on the left, the last that came over
      const z = FOLD + 0.012;
      leaves[leaf].group.position.z = z + (leaves[leaf].p > 0.5 ? 0.02 : (LEAVES - i) * 0.004);
    });
  const turnNext = (gusts: number) => {
    // a page still being printed is not turned to
    if (pages.some((page) => !page.printed)) {
      flip.call(() => turnNext(gusts), [], flip.time() + 0.2);
      return;
    }
    const leaf = order.shift()!;
    order.push(leaf);
    const page = leaves[leaf];
    const from = flip.time();
    flip.to(page, { p: 1, duration: 1.9 - gusts * 0.18, ease: "sine.inOut" }, from);
    flip.call(
      () => {
        // the page it came to lie on is covered now
        if (landed !== null && landed !== leaf) leaves[landed].p = 0;
        landed = leaf;
      },
      [],
      from + 1.9 - gusts * 0.18
    );
    const more = gusts > 0;
    flip.call(
      () => turnNext(more ? gusts - 1 : [0, 2, 0, 1][Math.floor(Math.random() * 4)]),
      [],
      from + (more ? 0.62 : 3.4 + Math.random() * 2)
    );
  };
  leaves.forEach((leaf) => bend(leaf));
  if (!stage.still) flip.call(() => turnNext(1), [], 1.2);

  const letters = buildLetters(root, book, clippingPlanes, { wide: W, tall: H, z: FOLD + 0.16 });

  const rush = { v: 1 };
  const print = { shown: 1 };
  // it comes up once its light has arrived; without it the meadow stands alone
  book.visible = false;
  let gone = false;
  lightBook(light).then(
    (halves) => {
      if (gone) return;
      hinges.forEach(({ hinge }, i) => hinge.add(halves[i]));
      book.visible = true;
      if (stage.still) return stage.redraw();
      gsap.from(book.scale, {
        x: 0.001,
        y: 0.001,
        z: 0.001,
        duration: 0.55,
        ease: "back.out(1.4)",
      });
    },
    () => {}
  );
  if (!stage.still) {
    gsap.to(book.position, { y: 0.09, duration: 3.1, ease: "sine.inOut", repeat: -1, yoyo: true });
    gsap.to(book.rotation, { z: 0.068, duration: 4.3, ease: "sine.inOut", repeat: -1, yoyo: true });
  }

  stage.onFrame((t, dt) => {
    stack();
    const top = leaves[order[0]];
    leaves.forEach((leaf, i) => {
      // the page that is next stirs in the air before it goes
      const stir =
        leaf === top && leaf.p < 0.02 && !stage.still
          ? 0.011 + 0.008 * Math.sin(t * 1.9) + 0.005 * Math.sin(t * 4.7)
          : 0;
      bend(leaf, stir);
      leaf.over.value = light.uTurned.value[i] = leaf.p;
    });
    light.uClip.value.set(clip.normal.x, clip.normal.y, clip.normal.z, clip.constant);
    aura.material.opacity = 0.09 + Math.sin(t * 1.4) * 0.03 + (rush.v - 1) * 0.06;
    // the ribbon: pinned at the top, swinging more the lower it hangs
    const rp = ribbonGeo.attributes.position;
    for (let i = 0; i <= 12; i++) {
      const v = i / 12;
      const sway =
        (Math.sin(t * 1.3 + v * 3.4) * 0.12 + Math.sin(t * 2.9 + v * 6.0) * 0.04) * v * v;
      for (const k of [i * 2, i * 2 + 1]) {
        rp.setX(k, (k % 2 ? 0.05 : -0.05) + sway);
        rp.setY(k, -v * 0.5);
        rp.setZ(k, -v * v * 0.35);
      }
    }
    rp.needsUpdate = true;
    ribbonGeo.computeVertexNormals();

    letters(t, dt, rush.v, print.shown);
  });

  return {
    root,
    lively(on) {
      const s = on ? 1.07 : 1;
      gsap.to(book.scale, {
        x: s,
        y: s,
        z: s,
        duration: 1,
        ease: "elastic.out(1, 0.5)",
        overwrite: "auto",
      });
      gsap.to(book.rotation, {
        x: on ? -0.6 : -0.76,
        duration: 1,
        ease: "elastic.out(1, 0.6)",
        overwrite: "auto",
      });
      gsap.to(flip, { timeScale: on ? 3.4 : 1, duration: 0.4 });
      gsap.to(rush, { v: on ? 3.2 : 1, duration: 0.5 });
    },
    leave(station) {
      gone = true;
      bare.forEach((dress) => dress());
      // the book comes to the middle of the screen and shuts evenly, both halves at once, in one
      // movement that breathes in first; then it takes you in
      leaves.forEach((leaf) => (leaf.group.visible = false));
      flip.pause();
      const S = 1.15;
      const shut = Math.PI / 2 - 0.015;
      // it turns its front cover to you in the same movement, centred, its spine a little to the left
      const turn = Math.PI / 2 + 0.3;
      const half = (W + 0.16) / 2;
      // where the book will be once it has turned to you: the camera flies to that spot
      const end = {
        rotation: { x: -0.05, y: turn, z: 0 },
        position: { x: -half * S * Math.sin(turn), z: -half * S * Math.cos(turn) },
      };

      const tl = gsap
        .timeline()
        .to(rush, { v: 0.2, duration: 0.3 }, 0)
        .to(print, { shown: 0, duration: 0.25 }, 0)
        .to(station.position, { x: 0, y: 0, duration: 0.95, ease: "power3.inOut" }, 0)
        .to(aura.scale, { x: 0.01, y: 0.01, duration: 0.35 }, 0.1)
        .to(book.scale, { x: 0.95, y: 0.95, z: 0.95, duration: 0.16, ease: "power2.out" }, 0)
        .to(book.scale, { x: S, y: S, z: S, duration: 0.8, ease: "power3.inOut" }, 0.16)
        .to(spine.scale, { x: 2.95, duration: 0.7, ease: "power3.inOut" }, 0.14)
        .to(ribbon.scale, { y: 0.001, duration: 0.4, ease: "power2.in" }, 0.1)
        .to(book.rotation, { ...end.rotation, duration: 0.95, ease: "power3.inOut" }, 0.1)
        .to(book.position, { ...end.position, duration: 0.95, ease: "power3.inOut" }, 0.1);
      hinges.forEach(({ hinge, side }) => {
        tl.to(hinge.rotation, { y: -side * shut, duration: 0.7, ease: "power3.inOut" }, 0.14);
        // each half stands the thickness of its pages away from the middle, as a spine holds them, so
        // the two blocks of pages meet face to face and neither passes through the other
        tl.to(hinge.position, { x: side * (T + 0.05), duration: 0.7, ease: "power3.inOut" }, 0.14);
      });
      // a little settle as the two halves meet
      tl.to(book.scale, { x: S * 1.03, y: S * 0.985, duration: 0.12, ease: "power2.out" }, 0.84).to(
        book.scale,
        { x: S, y: S, duration: 0.3, ease: "power2.out" },
        0.96
      );

      // the camera flies into the gilt fox in the cover's medallion
      const fox = new THREE.Vector3(0, (0.5 - MEDALLION_FROM_TOP) * (H + 0.13), 0);
      const target = (() => {
        // pose the book as it will end, read the spot, and put everything back
        const was = {
          st: station.position.clone(),
          sc: book.scale.clone(),
          ro: book.rotation.clone(),
          po: book.position.clone(),
          sp: spine.scale.clone(),
          hs: hinges.map(({ hinge }) => [hinge.rotation.y, hinge.position.x]),
        };
        station.position.set(0, 0, station.position.z);
        book.scale.setScalar(S);
        book.rotation.set(end.rotation.x, end.rotation.y, end.rotation.z);
        book.position.set(end.position.x, book.position.y, end.position.z);
        hinges.forEach(({ hinge, side }) => {
          hinge.rotation.y = -side * shut;
          hinge.position.x = side * (T + 0.05);
        });
        station.updateMatrixWorld(true);
        const at = medallion.localToWorld(fox);
        station.position.copy(was.st);
        book.scale.copy(was.sc);
        book.rotation.copy(was.ro);
        book.position.copy(was.po);
        spine.scale.copy(was.sp);
        hinges.forEach(({ hinge }, k) => {
          hinge.rotation.y = was.hs[k][0];
          hinge.position.x = was.hs[k][1];
        });
        station.updateMatrixWorld(true);
        return at;
      })();
      const focus = new THREE.Vector2(target.x, target.y);

      // a warm light that blooms where you go in and covers the moment the book passes you
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: false,
          blending: THREE.AdditiveBlending,
        })
      );
      glow.renderOrder = 10;
      glow.position.copy(target);
      glow.scale.set(0.3, 0.3, 1);
      station.parent?.add(glow);

      const cam = stage.camera.position;
      const go = 0.9;
      const fly = 0.95;
      tl.to(glow.material, { opacity: 0.85, duration: 0.5, ease: "power2.inOut" }, go - 0.25)
        .to(glow.scale, { x: 1.2, y: 1.2, duration: 0.5, ease: "power2.out" }, go - 0.25)
        .to(
          cam,
          { x: target.x, y: target.y, z: target.z + 0.35, duration: fly, ease: "power2.in" },
          go
        )
        .to(glow.material, { opacity: 0, duration: 0.2, ease: "power1.in" }, go + fly - 0.2)
        // the book passes behind you as the sky opens onto the page, once the book fills the screen
        .set(root, { visible: false }, go + fly)
        .addLabel("open", go + fly - 0.2);
      return { tl, focus };
    },
  };
}
