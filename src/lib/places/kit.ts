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
  /** True for a picture that lets what is behind the canvas through (lib/globe/engine.ts). */
  clear = false,
  smoothEdges = !small,
  /** True for a scene seen through windows (lib/gallery/works/stage.ts). */
  stencil = false
): WebGLRenderer {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: smoothEdges,
    alpha: clear,
    stencil,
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

const one = new Uint8Array(4);
/** Waits until the graphics card has really finished the picture, so it can be timed. gl.finish() only passes the word
 *  on: in Safari and Chrome it is back in 0.1 ms, whatever the picture takes. A pixel can only be read once it is there. */
export function waitForCard(renderer: WebGLRenderer) {
  const gl = renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
}

/** A picture ready for a texture. */
export type Picture = ImageBitmap | HTMLImageElement;

/** The file of each picture that was unpacked off the page, for a graphics card that asks again (texture). */
const files = new WeakMap<Picture, Blob>();

/** Fetches a picture and unpacks it away from the page. (Unpacked as the graphics card took it, the four large ones of
 *  a place held a slow phone for 0.7 s on every page; 2026-12-26.) */
export async function picture(src: string): Promise<Picture> {
  if (typeof createImageBitmap === "function") {
    const got = await fetch(src);
    if (!got.ok) throw new Error(`${src} is missing`);
    const file = await got.blob();
    try {
      // its numbers as they are written: nothing is multiplied by the alpha, or turned into the screen's colours
      const bitmap = await createImageBitmap(file, {
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
      });
      files.set(bitmap, file);
      return bitmap;
    } catch {
      // a browser that cannot: the ordinary way
    }
  }
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** A picture as plain numbers for a shader, not as colours to convert. */
export function texture(img: Picture, repeats = false): Texture {
  const t = new Texture(img as HTMLImageElement);
  const file = files.get(img);
  if (file)
    // on the card, the unpacked picture has no more use, and is a phone's memory. The file itself stays: a card that was
    // taken away and given back asks for everything again
    t.onUpdate = () => {
      t.onUpdate = null;
      const again = new Image();
      const url = URL.createObjectURL(file);
      again.src = url;
      t.image = again;
      t.addEventListener("dispose", () => URL.revokeObjectURL(url));
      (img as ImageBitmap).close();
    };
  t.flipY = false;
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = repeats ? RepeatWrapping : ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
