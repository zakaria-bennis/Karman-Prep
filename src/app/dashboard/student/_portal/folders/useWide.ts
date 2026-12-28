import { useSyncExternalStore } from "react";

/* a computer, or a tablet on its side */
const WIDE = "(min-width: 960px)";
const isWide = () => typeof matchMedia === "function" && matchMedia(WIDE).matches;
const onWide = (tell: () => void) => {
  if (typeof matchMedia !== "function") return () => undefined;
  const m = matchMedia(WIDE);
  m.addEventListener("change", tell);
  return () => m.removeEventListener("change", tell);
};

/** True with the room to show every shelf at once. */
export const useWide = () => useSyncExternalStore(onWide, isWide, () => false);
