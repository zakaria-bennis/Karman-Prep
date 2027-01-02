"use client";
// The number on Chat, and the parents in its list, while the tutor stays on one page: looked at about once a minute,
// and when the page is looked at again. A move reads the whole portal anyway (useAddress.ts).
import { useEffect, useRef } from "react";
import type { TutorData } from "@/lib/tutor-portal/types";
import { actionChatNews } from "./parent-actions";
import type { Lay } from "./useQuietRefresh";

const LOOK_MS = 60_000;
/** Going back and forth between two windows asks no more often than this. */
const LEAST_MS = 15_000;

export function useChatNews(data: TutorData, lay: Lay, on: boolean) {
  const now = useRef(data);
  useEffect(() => {
    now.current = data;
  }, [data]);
  useEffect(() => {
    if (!on) return;
    let last = Date.now();
    const look = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < LEAST_MS) return;
      last = Date.now();
      const over = now.current;
      const news = await actionChatNews().catch(() => null);
      if (news) lay(over, news);
    };
    const looked = () => void look();
    const every = setInterval(looked, LOOK_MS);
    document.addEventListener("visibilitychange", looked);
    window.addEventListener("focus", looked);
    return () => {
      clearInterval(every);
      document.removeEventListener("visibilitychange", looked);
      window.removeEventListener("focus", looked);
    };
  }, [lay, on]);
}
