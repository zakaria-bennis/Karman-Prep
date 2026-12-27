// Karman's everyday face, still. The drawing is karman/FaceArt.tsx, the same one he acts with (karman/Karman.tsx),
// so he is one fox everywhere.
import { FaceArt } from "./karman/FaceArt";

export function Fox({ size = 40 }: { size?: number }) {
  return (
    <svg
      viewBox="-60 -112 120 128"
      width={size}
      height={(size * 128) / 120}
      aria-hidden="true"
      focusable="false"
    >
      <FaceArt />
    </svg>
  );
}
