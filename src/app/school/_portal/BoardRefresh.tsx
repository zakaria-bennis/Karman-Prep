"use client";
// While the join screen is up, it reads again every 20 seconds, so the count of students who joined
// goes up as they come in.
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
