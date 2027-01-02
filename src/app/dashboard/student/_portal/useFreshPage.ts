// The portal's data read again from the server, in place: after a quiz, a lesson, or a new day.
//
// It asks for the address the page stands at, and not router.refresh(). A move inside the portal only writes the
// address (Shell.tsx), so the router still holds the page as it was first read. A refresh then does not fit the
// address, and is tried once more by itself; when anything else happens in between, as the way back over a quiz's
// step (play/backCloses.ts) or a second refresh, the router gives up and loads the whole page anew: a white
// flash, and what was open is gone (found 2026-12-30). And it asks only once a closed quiz's step is taken back.
// And never for a page the student has left, or is leaving: the wait for that step is up to 1.2 seconds, and a link
// pressed meanwhile was dropped for the old page's sake (found 2027-01-01). The portal then owes itself the new
// numbers, and reads them when the student comes back to it (useNewDay.ts).
"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { onTheWayOut } from "@/lib/student/moving";
import { afterTheWayBack } from "./play/backCloses";

let owed = false;
/** Whether new numbers were asked for and not read, because the student went to another page. Told once. */
export function takeOwed(): boolean {
  const was = owed;
  owed = false;
  return was;
}

export function useFreshPage(): () => void {
  const router = useRouter();
  return useCallback(() => {
    const from = window.location.pathname;
    afterTheWayBack(() => {
      if (typeof window === "undefined") return; // the whole page is gone
      const { pathname, search } = window.location;
      if (pathname !== from || onTheWayOut()) {
        owed = true;
        return;
      }
      router.replace(pathname + search, { scroll: false });
    });
  }, [router]);
}
