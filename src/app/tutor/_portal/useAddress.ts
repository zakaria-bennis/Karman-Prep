"use client";
// What the portal's address asks for, and a fresh read of the data behind each move. The page on show follows a press,
// Back and Forward by itself, never the router: its answer waits for every read under way. And a read made just after
// a move leaves the router without the page it came from (the move keeps that page's place in the router), so once
// Back had reached it the router waited for ever, and every press after that changed only the address. A read after
// Back and Forward gives it the page again.
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export function useAddress(refresh: () => void): [URLSearchParams, (search: string) => void] {
  const heard = useSearchParams().toString();
  const [at, setAt] = useState({ search: heard, moves: 0 });

  // an address written without a press here: a link, or one cleaned of what it said once
  const was = useRef(heard);
  useEffect(() => {
    if (was.current === heard) return;
    was.current = heard;
    // the router may be telling of an older move
    const search = new URLSearchParams(window.location.search).toString();
    setAt((x) => (x.search === search ? x : { ...x, search }));
  }, [heard]);

  const moveTo = useCallback(
    (search: string) => setAt((x) => ({ search, moves: x.moves + 1 })),
    []
  );
  useEffect(() => {
    if (at.moves) refresh();
  }, [at.moves, refresh]);

  useEffect(() => {
    let later: ReturnType<typeof setTimeout>;
    const moved = () => {
      const search = new URLSearchParams(window.location.search).toString();
      setAt((x) => (x.search === search ? x : { ...x, search }));
      // once the router has heard of it too: it drops a read asked for before
      clearTimeout(later);
      later = setTimeout(refresh);
    };
    window.addEventListener("popstate", moved);
    return () => {
      clearTimeout(later);
      window.removeEventListener("popstate", moved);
    };
  }, [refresh]);

  return [useMemo(() => new URLSearchParams(at.search), [at.search]), moveTo];
}
