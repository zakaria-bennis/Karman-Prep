"use client";
// A page left open overnight. The list on Today, the streak and what is due were read for the day it was opened, and
// nothing reads them again by itself: a student who came back in the morning saw yesterday's Challenge and Daily 10 as
// done, and missed today's. Coming back to the page on another day reads it again. A quiz on the screen is left alone:
// closing it reads everything anyway.
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { centralDay } from "@/lib/dates/test-day";
import { quizIsUp } from "./play/quizUp";

/** `day`: the student's today, as the server read it; undefined on the design page. */
export function useNewDay(day: string | undefined) {
  const router = useRouter();
  useEffect(() => {
    if (!day) return;
    const look = () => {
      if (document.visibilityState === "visible" && centralDay() > day && !quizIsUp())
        router.refresh();
    };
    document.addEventListener("visibilitychange", look);
    // a computer that slept with the page in front tells only this
    window.addEventListener("focus", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
    };
  }, [day, router]);
}
