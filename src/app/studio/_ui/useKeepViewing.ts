"use client";

// The studio's sample person ends when the studio is closed, and as soon as a page is opened outside it (middleware.ts).
// Back on the studio's tab, the person is put on again, so that its pages go on showing them.
import { useEffect, type RefObject } from "react";
import { STUDIO_VIEW_END } from "@/lib/admin/view-as-studio";
import type { ViewingAs } from "@/lib/page-studio/types";
import { actionViewAs } from "../actions";

export function useKeepViewing(viewing: RefObject<ViewingAs | null>) {
  useEffect(() => {
    const back = async () => {
      const mine = viewing.current;
      if (document.hidden || !mine) return;
      try {
        const res = await fetch("/api/view-as", { cache: "no-store" });
        const body = (await res.json()) as { viewAs: unknown };
        if (!res.ok || body.viewAs) return;
        await actionViewAs(
          mine.userId
            ? { mode: "user", userId: mine.userId }
            : { mode: "role", role: mine.role as "student" }
        );
      } catch {
        // no connection: the next page opened here says so
      }
    };
    const gone = () => {
      if (viewing.current)
        void fetch(STUDIO_VIEW_END, { keepalive: true, redirect: "manual" }).catch(() => null);
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pagehide", gone);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pagehide", gone);
    };
  }, [viewing]);
}
