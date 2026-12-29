// Karman's everyday face, still. The drawing is karman/FaceArt.tsx, the same one he acts with (karman/Karman.tsx),
// so he is one fox everywhere.
import { useId, type ReactNode } from "react";
import type { MakeHat } from "./animals/kinds";
import { FaceArt } from "./karman/FaceArt";
import { restingIn } from "./karman/hat";

export function Fox({
  size = 40,
  hat,
  children,
}: {
  size?: number;
  /** What he wears: a hat made for his head, and flat drawings. */
  hat?: MakeHat;
  children?: ReactNode;
}) {
  const id = useId().replace(/[^\w-]/g, "");
  return (
    <svg
      viewBox="-60 -112 120 128"
      width={size}
      height={(size * 128) / 120}
      aria-hidden="true"
      focusable="false"
      // what he wears may reach past his picture
      overflow={hat || children ? "visible" : undefined}
    >
      <FaceArt {...(hat && restingIn(hat, id))}>{children}</FaceArt>
    </svg>
  );
}
