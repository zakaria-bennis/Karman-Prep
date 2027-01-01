// The portal's data read again from the server, in place: after a quiz, a lesson, or a new day.
//
// It asks for the address the page stands at, and not router.refresh(). A move inside the portal only writes the
// address (Shell.tsx), so the router still holds the page as it was first read. A refresh then does not fit the
// address, and is tried once more by itself; when anything else happens in between, as the way back over a quiz's
// step (play/backCloses.ts) or a second refresh, the router gives up and loads the whole page anew: a white
// flash, and what was open is gone (found 2026-12-30). And it asks only once a closed quiz's step is taken back.
"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { afterTheWayBack } from "./play/backCloses";

export function useFreshPage(): () => void {
  const router = useRouter();
  return useCallback(() => {
    afterTheWayBack(() => {
      const { pathname, search } = window.location;
      router.replace(pathname + search, { scroll: false });
    });
  }, [router]);
}
