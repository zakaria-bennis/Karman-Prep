// The book's printed pages on the graphics card.
import * as THREE from "three";
import { breathe } from "@/lib/perf/breathe";
import { texture } from "./bookCover";
import { LATER, PAGES, SEEN, type Press } from "./press";

/** One page, as a shader's value: plain paper until its print has come. */
export interface Page {
  value: THREE.Texture;
  printed: boolean;
}

/** Resolves once the pages seen first are there. The rest follow, a breath after each, unless `all` are waited for (a
 *  scene that holds still is drawn once). */
export async function bookPages(
  press: Press,
  renderer: THREE.WebGLRenderer,
  all: boolean
): Promise<Page[]> {
  const paper = new THREE.DataTexture(new Uint8Array([243, 230, 205, 255]), 1, 1);
  paper.colorSpace = THREE.SRGBColorSpace;
  paper.needsUpdate = true;
  const pages = Array.from({ length: PAGES }, (): Page => ({ value: paper, printed: false }));
  const lay = async (numbers: readonly number[]) => {
    for (const n of numbers) {
      const print = await press.get(n);
      if (!print) return;
      const t = texture(print[0], true);
      renderer.initTexture(t);
      pages[n].value = t;
      pages[n].printed = true;
      await breathe();
    }
  };
  await lay(SEEN);
  if (all) await lay(LATER);
  else void lay(LATER);
  return pages;
}
