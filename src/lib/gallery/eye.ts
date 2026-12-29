/* For the picture scripts (scripts/dev/museum/figure.mjs): the eye set down anywhere in a bay, looking anywhere. */
import { type PerspectiveCamera, Vector3 } from "three";
import { BAY, RADIUS } from "./plan";

/** Where it stands and what it looks at, in the bay's own frame, and half the picture's height at one meter. */
export type Eye = [
  x: number,
  y: number,
  z: number,
  atX: number,
  atY: number,
  atZ: number,
  tall: number,
];

const UP = new Vector3(0, 1, 0);

export function stare(
  camera: PerspectiveCamera,
  [x, y, z, u, v, w, tall]: Eye,
  stop: number,
  aspect: number
) {
  const a = stop * BAY;
  const at = (cx: number, cy: number, cz: number) =>
    new Vector3(cx, cy, cz - RADIUS).applyAxisAngle(UP, -a);
  const up = tall * 0.05;
  camera.projectionMatrix.makePerspective(-up * aspect, up * aspect, up, -up, 0.05, 60);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.position.copy(at(x, y, z));
  camera.lookAt(at(u, v, w));
}
