"use client";
// A page left open overnight. The list on Today, the streak and what is due were read for the day it was opened, and
// nothing reads them again by itself: a student who came back in the morning saw yesterday's Challenge and Daily 10 as
// done, and missed today's. Coming back to the page on another day reads it again. A quiz on the screen is left alone:
// closing it reads everything anyway.
import { useEffect } from "react";
import { centralDay } from "@/lib/dates/test-day";
import { dayKeyIn } from "@/lib/daily-ten/day";
import { quizIsUp } from "./play/quizUp";
import { takeOwed, useFreshPage } from "./useFreshPage";

/** `day`: the Challenge's day (Central), as the server read it; undefined on the design page. `own`: the student's own,
 *  by which everything else turns over. */
export function useNewDay(day: string | undefined, own?: { day: string; zone: string }) {
  const freshPage = useFreshPage();
  const { day: ownDay, zone } = own ?? {};
  // back in the portal: what was asked for as the student left it
  useEffect(() => {
    if (takeOwed()) freshPage();
  }, [freshPage]);
  useEffect(() => {
    if (!day) return;
    const turned = () =>
      centralDay() > day || (!!ownDay && !!zone && dayKeyIn(new Date(), zone) > ownDay);
    const look = () => {
      if (document.visibilityState === "visible" && turned() && !quizIsUp()) freshPage();
    };
    document.addEventListener("visibilitychange", look);
    // a computer that slept with the page in front tells only this
    window.addEventListener("focus", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
    };
  }, [day, ownDay, zone, freshPage]);
}
