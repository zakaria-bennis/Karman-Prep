// A picture for a shader, read and turned over off the main thread, so its arrival never holds the page: the Library's
// four large ones held a slow phone for a third of a second (2026-12-26).
import * as THREE from "three";

let turns: Promise<boolean> | null = null;

/** Whether this browser turns a picture over as it reads it: asked of a picture of two points, once. An older Safari
 *  leaves it as it was. */
function readsTurned(): Promise<boolean> {
  return (turns ??= (async () => {
    try {
      const two = new ImageData(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 255]), 1, 2);
      const turned = await createImageBitmap(two, { imageOrientation: "flipY" });
      const c = document.createElement("canvas");
      c.width = 1;
      c.height = 2;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      g.drawImage(turned, 0, 0);
      return g.getImageData(0, 1, 1, 1).data[0] > 200;
    } catch {
      return false;
    }
  })());
}

export async function lightPicture(src: string, anisotropy: number): Promise<THREE.Texture> {
  let t: THREE.Texture;
  if (await readsTurned()) {
    const got = await fetch(src);
    if (!got.ok) throw new Error(`${src} is missing`);
    const picture = await createImageBitmap(await got.blob(), {
      imageOrientation: "flipY",
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    });
    t = new THREE.Texture(picture as unknown as HTMLImageElement);
    t.flipY = false;
    t.needsUpdate = true;
    t.addEventListener("dispose", () => picture.close());
  } else t = await new THREE.TextureLoader().loadAsync(src);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = anisotropy;
  return t;
}
