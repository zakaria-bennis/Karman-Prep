/*
 * The logo as solid letters standing in the lake (founder, 2026-12-24: "more three-dimensional"). Their outlines
 * are cut from the logo's own strokes (scripts/dev/lake-letters.ts), then given a thickness and a rounded edge.
 * The fox's head is a solid too, with the logo's own drawing of him laid on untouched: his face is never redrawn.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CustomBlending,
  ExtrudeGeometry,
  Group,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  ShapeUtils,
  Vector2,
  Vector3,
  type IUniform,
  type Texture,
} from "three";
import { LOGO_TONES, LOGO_VIEWBOX, logoMarkup } from "@/lib/brand/logo";
import { OUTLINES } from "./letters-outline";
import { BEVEL, DEPTH } from "./letters-size";
import { FACE_FRAG, FACE_VERT, GLOW_FRAG, GLOW_VERT, LETTER_VERT, letterFrag } from "./paint";

type Uniforms = Record<string, IUniform>;
type Point = [number, number];

/** The middle of the word and its width, in the logo's units. */
export const WORD = { middle: 314, width: 628 } as const;

const readRing = (text: string): Point[] =>
  text.split(" ").map((p) => p.split(",").map((v) => Number(v) / 10) as Point);

/** Where a ring's points end up once its edge is rounded, and which way each faces. In a tight inner corner the
 *  edges would run into each other: there they meet in one point. */
function grow(ring: Point[]) {
  const count = ring.length;
  /* the outside runs one way round and a hole the other, so this points out of the letter for both */
  const facing = ring.map((_, i): Point => {
    const [px, py] = ring[(i + count - 1) % count];
    const [nx, ny] = ring[(i + 1) % count];
    const len = Math.hypot(nx - px, ny - py) || 1;
    return [(ny - py) / len, -(nx - px) / len];
  });
  const edge = ring.map(([x, y], i): Point => [x + facing[i][0] * BEVEL, y + facing[i][1] * BEVEL]);
  for (let round = 0; round < 6; round++)
    ring.forEach((a, i) => {
      const j = (i + 1) % count;
      const [b, c, d] = [ring[j], edge[i], edge[j]];
      if ((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]) >= 0) return;
      edge[i] = edge[j] = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2];
    });
  return { facing, edge };
}

/** One letter: a flat front, an edge rounded in `steps`, and sides that run straight back. The back is never
 *  seen, so it is left open. */
export function letterGeometry(rings: Point[][], steps: number): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const index: number[] = [];
  const [outer, ...holes] = rings.map((r) => r.map(([x, y]) => new Vector2(x, y)));
  for (const p of [outer, ...holes].flat()) {
    pos.push(p.x, p.y, DEPTH / 2);
    nor.push(0, 0, 1);
  }
  for (const face of ShapeUtils.triangulateShape(outer, holes)) index.push(...face);
  for (const ring of rings) {
    const start = pos.length / 3;
    const count = ring.length;
    const { facing, edge } = grow(ring);
    for (let row = 0; row <= steps + 1; row++) {
      const a = (Math.min(row, steps) / steps) * (Math.PI / 2);
      const out = Math.sin(a);
      const z = row > steps ? -DEPTH / 2 : DEPTH / 2 - BEVEL * (1 - Math.cos(a));
      ring.forEach(([x, y], i) => {
        pos.push(x + (edge[i][0] - x) * out, y + (edge[i][1] - y) * out, z);
        nor.push(facing[i][0] * out, facing[i][1] * out, Math.cos(a));
      });
    }
    for (let row = 0; row <= steps; row++)
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        const [a, b] = [start + row * count + i, start + row * count + j];
        index.push(a, a + count, b + count, a, b + count, b);
      }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(index);
  return g;
}

/** The fox's outline in the logo (brand/logo.ts, OUTLINE), and where his head sits on the first a. */
const FOX: Point[] = [
  [-34, -80],
  [-8, -56],
  [0, -58],
  [8, -56],
  [34, -80],
  [30, -42],
  [40, -32],
  [30, 0],
  [0, 8],
  [-30, 0],
  [-40, -32],
  [-30, -42],
];
const FOX_AT = { x: 50.5, y: 23.5, scale: 1.17 } as const;
/** The part of the logo his face is photographed from: his head and its ears, with a little air. */
const FACE = { x: 84.5, y: -130, w: 120, h: 130 } as const;

/** The logo's own drawing of the fox's head as a picture, his eyes open or shut. */
async function face(shut: boolean, width: number): Promise<Texture> {
  const box = document.createElement("div");
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="k-logo" data-tone="dark" viewBox="${LOGO_VIEWBOX}">${logoMarkup("lake")}</svg>`;
  const svg = box.firstElementChild as SVGSVGElement;
  svg.querySelectorAll("[data-part]").forEach((n) => {
    if (n.getAttribute("data-part") !== "fox" && !n.closest('[data-part="fox"]')) n.remove();
  });
  if (shut)
    svg
      .querySelector('[data-part="lid"]')
      ?.setAttribute("transform", "translate(0 -27.6) scale(1 .12) translate(0 28)");
  const height = Math.round((width * FACE.h) / FACE.w);
  svg.setAttribute("viewBox", `${FACE.x} ${FACE.y} ${FACE.w} ${FACE.h}`);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  /* the logo's own rules size it as a whole word; Safari would squeeze his head to fit them (seen in the iPhone
     simulator, 2026-12-24) */
  svg.style.cssText = `width:${width}px;height:${height}px;aspect-ratio:auto`;
  const img = new Image();
  img.src = `data:image/svg+xml;utf8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(img, 0, 0, width, height);
  const t = new CanvasTexture(canvas);
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

/** His soft shadow on the letter behind him. */
function shadow(): Texture {
  const size = 280;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = "#000";
    g.fillRect(0, 0, size, size);
    /* only the shadow lands on the picture (Safari has no blur filter for a canvas) */
    g.shadowColor = "#fff";
    g.shadowBlur = 18;
    g.shadowOffsetX = size * 2;
    g.fillStyle = "#fff";
    g.beginPath();
    for (const [x, y] of FOX) g.lineTo(140 - size * 2 + x * 2.34, size - 83 + y * 2.34);
    g.closePath();
    g.fill();
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = NoColorSpace;
  return t;
}

/** The air the letters' light fills around the word, and how many dots of its picture to a unit of the logo. */
const AIR = 190;
const DOTS = 0.6;
const GLOW = { w: WORD.width + 2 * AIR, h: 164 + 2 * AIR } as const;

/** The light around the letters, as a picture: their own outlines, spread a little (red), more (green) and far
 *  (blue). */
function glow(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(GLOW.w * DOTS);
  canvas.height = Math.round(GLOW.h * DOTS);
  const g = canvas.getContext("2d");
  if (g) {
    g.fillStyle = "#000";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = "lighter";
    /* only the spread light lands on the picture (Safari has no blur filter for a canvas) */
    const away = canvas.width * 2;
    g.shadowOffsetX = away;
    const shapes = new Path2D();
    const at = (x: number, y: number) =>
      [(x - WORD.middle + GLOW.w / 2) * DOTS - away, (GLOW.h - AIR - y) * DOTS] as const;
    for (const { x, rings } of OUTLINES)
      for (const ring of rings) {
        readRing(ring).forEach(([px, py], i) => {
          if (i) shapes.lineTo(...at(x + px, py));
          else shapes.moveTo(...at(x + px, py));
        });
        shapes.closePath();
      }
    for (const [color, blur, times] of [
      ["#f00", 26, 1],
      ["#0f0", 84, 2],
      ["#00f", 210, 3],
    ] as const) {
      g.shadowColor = color;
      g.shadowBlur = blur * DOTS;
      g.fillStyle = color;
      for (let i = 0; i < times; i++) g.fill(shapes, "evenodd");
    }
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = NoColorSpace;
  return t;
}

export interface Word {
  group: Group;
  /** The six letters, left to right, and the middle of each. */
  letters: { part: Group; middle: number }[];
  /** The fox's head: it turns and blinks. */
  fox: Group;
  blink(shut: boolean): void;
  /** The light around the letters, and how bright it is, 0 to 1. */
  halo: Mesh;
  light(much: number): void;
  dispose(): void;
}

const rgb = (hex: string) =>
  new Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

export async function makeWord(uniforms: Uniforms, small: boolean): Promise<Word> {
  const [open, shut] = await Promise.all([
    face(false, small ? 480 : 960),
    face(true, small ? 480 : 960),
  ]);
  const group = new Group();
  const dark = shadow();
  const own = { ...uniforms, uInk: { value: rgb(LOGO_TONES.dark.ink) }, uShadow: { value: dark } };
  const letters = OUTLINES.map(({ name, x, width, rings }) => {
    const part = new Group();
    part.position.x = x;
    part.add(
      new Mesh(
        letterGeometry(rings.map(readRing), small ? 4 : 7),
        new ShaderMaterial({
          uniforms: own,
          vertexShader: LETTER_VERT,
          fragmentShader: letterFrag(name === "a1" ? "behind the fox" : "letter"),
          transparent: true,
        })
      )
    );
    group.add(part);
    return { part, middle: x + width / 2 };
  });

  const fox = new Group();
  const k = FOX_AT.scale * 0.975;
  const head = new ExtrudeGeometry(new Shape(FOX.map(([x, y]) => new Vector2(x * k, -y * k))), {
    depth: 22,
    bevelEnabled: true,
    bevelThickness: 2,
    bevelSize: 1.2,
    bevelSegments: 3,
  });
  head.translate(0, 0, -26);
  fox.add(
    new Mesh(
      head,
      new ShaderMaterial({
        uniforms: { ...own, uInk: { value: rgb("#CC8020") } },
        vertexShader: LETTER_VERT,
        fragmentShader: letterFrag("fox"),
        transparent: true,
      })
    )
  );
  const front = { ...uniforms, uFace: { value: open } };
  const plate = new Mesh(
    new PlaneGeometry(FACE.w, FACE.h),
    new ShaderMaterial({
      uniforms: front,
      vertexShader: FACE_VERT,
      fragmentShader: FACE_FRAG,
      transparent: true,
      depthWrite: false,
    })
  );
  plate.renderOrder = 4;
  plate.position.set(0, FACE.h / 2 - FOX_AT.y, 0.35);
  fox.add(plate);
  fox.position.set(FOX_AT.x, FOX_AT.y, DEPTH / 2 + 27);
  letters[1].part.add(fox);

  const halo = { ...uniforms, uGlow: { value: glow() }, uLit: { value: 0 } };
  const sheet = new PlaneGeometry(GLOW.w, GLOW.h, 1, 2);
  /* its middle row lies on the water's edge, where the light turns onto the water */
  for (const i of [2, 3]) {
    sheet.getAttribute("position").setY(i, AIR - GLOW.h / 2);
    sheet.getAttribute("uv").setY(i, AIR / GLOW.h);
  }
  const light = new Mesh(
    sheet,
    new ShaderMaterial({
      uniforms: halo,
      vertexShader: GLOW_VERT,
      fragmentShader: GLOW_FRAG,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    })
  );
  /* right behind the letters, and over the lake */
  light.position.set(WORD.middle, GLOW.h / 2 - AIR, -DEPTH / 2 - 4);
  light.renderOrder = 3;
  group.add(light);

  return {
    group,
    letters,
    fox,
    blink: (closed) => {
      front.uFace.value = closed ? shut : open;
    },
    halo: light,
    light: (much) => {
      halo.uLit.value = much;
    },
    dispose: () => [open, shut, dark, halo.uGlow.value].forEach((t) => t.dispose()),
  };
}
