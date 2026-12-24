/*
 * The lettering on the works and on the wall beside them (words.json, written by scripts/dev/gallery/pieces.py), set
 * in the page's own typeface.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
} from "three";
import type { WorkKey } from "./plan";
import WORDS from "./words.json";

interface Word {
  text: string;
  at: number[];
  size: number;
  align: string;
  ink: string;
  turn: number;
  weight: number;
}

/** Letters are drawn this many pixels to the meter. */
const FINE = 760;
const EDGE = 6;

export function lettering(key: WorkKey, family: string) {
  const words = (WORDS as Record<string, Word[]>)[key];
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  const font = (w: Word) => `${w.weight} ${w.size * 1.18 * FINE}px ${family}`;
  /* one under another in one picture */
  let y = 0;
  const lines = words.map((w) => {
    pen.font = font(w);
    const line = {
      w,
      wide: Math.ceil(pen.measureText(w.text).width) + EDGE * 2,
      tall: Math.ceil(w.size * 1.6 * FINE) + EDGE * 2,
      y,
    };
    y += line.tall;
    return line;
  });
  canvas.width = Math.max(...lines.map((l) => l.wide));
  canvas.height = y;
  pen.fillStyle = "#fff";
  pen.textBaseline = "middle";
  const pos: number[] = [];
  const at: number[] = [];
  const ink: number[] = [];
  const index: number[] = [];
  lines.forEach(({ w, wide, tall, y: top }, k) => {
    pen.font = font(w);
    pen.fillText(w.text, EDGE, top + tall / 2);
    const [x0, z, y0] = [w.at[0], -w.at[1], w.at[2]];
    const long = wide / FINE;
    const left =
      w.align === "left" ? -EDGE / FINE : w.align === "right" ? EDGE / FINE - long : -long / 2;
    const half = tall / FINE / 2;
    const a = (w.turn * Math.PI) / 180;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const px = left + u * long;
      const py = (0.5 - v) * 2 * half;
      pos.push(
        x0 + px * Math.cos(a) - py * Math.sin(a),
        y0 + px * Math.sin(a) + py * Math.cos(a),
        z + 0.0015
      );
      at.push((u * wide) / canvas.width, (top + v * tall) / canvas.height);
      ink.push(w.ink === "foil" ? 2 : z < 0.01 ? 1 : 0);
    }
    index.push(k * 4, k * 4 + 3, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 1);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geometry.setAttribute("at", new BufferAttribute(new Float32Array(at), 2));
  geometry.setAttribute("ink", new BufferAttribute(new Float32Array(ink), 1));
  geometry.setIndex(index);
  const picture = new CanvasTexture(canvas);
  picture.flipY = false;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.magFilter = LinearFilter;
  picture.anisotropy = 8;
  return { geometry, picture };
}
