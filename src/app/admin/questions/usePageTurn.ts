"use client";

// Stepping past the last question of a page opens the next page at its first question, and stepping back
// before the first opens the one before at its last, so a long list reads as one.
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { listHref, type QuestionList } from "@/lib/admin/question-list";

export function usePageTurn(
  base: string,
  list: QuestionList,
  pages: number,
  /** Called once the asked page's questions are here. */
  land: (at: "first" | "last") => void
) {
  const router = useRouter();
  const landing = useRef<{ page: number; at: "first" | "last" } | null>(null);
  const arrive = useRef(land);
  useEffect(() => {
    arrive.current = land;
  });
  useEffect(() => {
    if (landing.current?.page !== list.page) return;
    arrive.current(landing.current.at);
    landing.current = null;
  }, [list.page]);
  return (by: 1 | -1) => {
    const page = list.page + by;
    if (page < 1 || page > pages) return;
    landing.current = { page, at: by === 1 ? "first" : "last" };
    router.push(listHref(base, { ...list, page }));
  };
}
