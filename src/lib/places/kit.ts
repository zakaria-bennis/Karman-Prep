/*
 * What every live place shares: the site's valley (lib/valley) and the places being made for behind the
 * portals and the quiz (lib/places/<name>/scene.ts). The brief for making one is
 * prototypes/PLACES-BRIEF-2026-12-23.md.
 */
import {
  ClampToEdgeWrapping,
  NoColorSpace,
  RepeatWrapping,
  Texture,
  WebGLRenderer,
  LinearSRGBColorSpace,
} from "three";

/** One moment of a place. */
export interface PlaceMoment {
  /** Seconds, for everything that moves. It only grows, for hours: nothing may jump or run out. */
  time: number;
  /** 0 in dark mode's light (dusk or night), 1 in light mode's (day); in between while the light turns. */
  day: number;
  /** Where the pointer leans the view, -1 to 1 each way. */
  lean: [number, number];
}

/** A live place. Each lib/places/<name>/scene.ts exports `load: LoadPlace`. */
export interface Place {
  /** The size to draw, in real pixels. */
  size(width: number, height: number): void;
  draw(moment: PlaceMoment): void;
  /** Waits for the graphics card, so a picture can be timed. */
  finish(): void;
  dispose(): void;
}

/** Loads a place onto a canvas. `small` is a phone: fewer triangles and lighter shaders. Rejects when the
 *  device cannot draw it. `soft` lets the picture scripts draw without a graphics card. */
export type LoadPlace = (
  canvas: HTMLCanvasElement,
  small: boolean,
  soft: boolean
) => Promise<Place>;

/** Where a place's files are served from (public/places/<name>/<file>). A stand-alone page moves it. */
export const placeFile = (name: string, file: string): string =>
  `${(globalThis as { __placeBase?: string }).__placeBase ?? "/places/"}${name}/${file}`;

/** The renderer every place uses. Rejects a browser that only pretends to have a graphics card. `smoothEdges`: the
 *  card smooths the edges of shapes. A phone goes without unless the place needs it. */
export function makeRenderer(
  canvas: HTMLCanvasElement,
  small: boolean,
  soft: boolean,
  /** True for a picture that lets what is behind the canvas through (lib/states). */
  clear = false,
  smoothEdges = !small
): WebGLRenderer {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: smoothEdges,
    alpha: clear,
    powerPreference: "high-performance",
  });
  if (!soft && imitation(renderer)) {
    renderer.dispose();
    throw new Error("no graphics card");
  }
  // the shaders finish their own colours (FINISH)
  renderer.outputColorSpace = LinearSRGBColorSpace;
  return renderer;
}

/** True where the browser only pretends to have a graphics card and draws on the main processor instead (an
 *  old computer, a remote desktop): seconds a picture. The browser's own switch for this
 *  (failIfMajorPerformanceCaveat) lets Chrome's imitation through (measured 2026-12-23), so ask its name. */
export function imitation(renderer: WebGLRenderer): boolean {
  const gl = renderer.getContext();
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

export async function picture(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** A picture as plain numbers for a shader, not as colours to convert. */
export function texture(img: HTMLImageElement, repeats = false): Texture {
  const t = new Texture(img);
  t.flipY = false;
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = repeats ? RepeatWrapping : ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
