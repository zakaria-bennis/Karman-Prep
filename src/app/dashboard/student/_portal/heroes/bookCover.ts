// The leather the book's binding wears, from the pictures of one face (coverArt.ts): its colour, its press, its shine.
import * as THREE from "three";

/** What holds a drawn picture: turned over already if a second thread drew it. */
export type Picture = ImageBitmap | HTMLCanvasElement;

export function texture(picture: Picture, srgb: boolean): THREE.Texture {
  const t = new THREE.Texture(picture as HTMLCanvasElement);
  t.flipY = picture instanceof HTMLCanvasElement;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function boundLeather(clippingPlanes: THREE.Plane[], face: readonly Picture[]) {
  const [map, bumpMap, orm] = face.map((picture, i) => texture(picture, i === 0));
  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: 2.2,
    roughnessMap: orm,
    metalnessMap: orm,
    roughness: 1,
    metalness: 1,
    clearcoat: 0.25,
    clearcoatRoughness: 0.6,
    clippingPlanes,
  });
}
