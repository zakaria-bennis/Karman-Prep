"use client";
// What the portal's address asks for, and a fresh read of the data behind each move. The page on show follows a press,
// Back and Forward by itself, never the router, which hears of a move only once it is done with what it has under way.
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
    const moved = () => {
      const search = new URLSearchParams(window.location.search).toString();
      setAt((x) => (x.search === search ? x : { ...x, search }));
      refresh();
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, [refresh]);

  return [useMemo(() => new URLSearchParams(at.search), [at.search]), moveTo];
}
