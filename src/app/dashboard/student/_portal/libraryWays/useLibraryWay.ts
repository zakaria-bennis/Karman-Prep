import { useSyncExternalStore } from "react";
/** Which test Library the design page shows (?library=1, 2 or 3), if any. */
export const useLibraryWay = () =>
  useSyncExternalStore(
    () => () => {},
    () => /[?&]library=([123])/.exec(window.location.search)?.[1] ?? null,
    () => null
  );
