"use client";
// Reads the page again every 20 seconds while it is in view, so a page of things as they happen (the
// board, a test being taken) moves by itself.
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function BoardRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20_000);
    return () => window.clearInterval(t);
  }, [router]);
  return null;
}
