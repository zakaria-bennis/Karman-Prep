"use client";
// Reads the portal's data afresh behind the page on show. Never while the connection is gone: the router
// answers a read that failed by loading the whole page again, which threw away notes not saved yet. A read
// asked for offline is made once when the connection is back.
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useRef } from "react";
import { isOnline } from "@/lib/connection/online";

export function useQuietRefresh(): () => void {
  const router = useRouter();
  const owed = useRef(false);
  const refresh = useCallback(() => {
    owed.current = !isOnline();
    if (!owed.current) startTransition(() => router.refresh());
  }, [router]);
  useEffect(() => {
    const back = () => {
      if (owed.current) refresh();
    };
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [refresh]);
  return refresh;
}
