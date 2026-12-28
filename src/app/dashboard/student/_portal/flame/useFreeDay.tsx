"use client";
// Whether Today introduces the streak's free day now, and the moment itself when it does (FreeDay.tsx). The account
// remembers it was shown (student_settings.prefs), and so does this browser, in case that could not be saved.
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { centralDay } from "@/lib/dates/test-day";
import { actionFreeDayShown } from "@/lib/portal/free-day-actions";
import { usePortalData } from "../portalData";

const FreeDay = dynamic(() => import("./FreeDay").then((m) => m.FreeDay), { ssr: false });

const SHOWN = "kp-free-day";
const shownHere = () => {
  try {
    return window.localStorage.getItem(SHOWN) !== null;
  } catch {
    return false;
  }
};
const nameOf = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

export function useFreeDay({
  ready = true,
  asked,
  busy,
  onStart,
}: {
  /** Neither the first-run tour nor a quiz has the screen: it waits for both. */
  ready?: boolean;
  /** An ending elsewhere has asked for a task to start here: that comes first. */
  asked: boolean;
  /** Something is already open over the page. */
  busy: boolean;
  onStart?: () => void;
}) {
  const data = usePortalData();
  /** The missed day to introduce now, if any. */
  const find = () => {
    if (asked) return null;
    // the design page: ?freeday=1 shows it, as if yesterday was missed
    if (!data)
      return new URLSearchParams(window.location.search).get("freeday")
        ? centralDay(Date.now() - 86_400_000)
        : null;
    return data.freeDay && !shownHere() ? data.freeDay : null;
  };
  const [missed, setMissed] = useState<string | null>(null);
  useEffect(() => {
    if (ready) setMissed(find());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as Today is opened
  }, [ready]);
  const [away, setAway] = useState(false);
  const open = useRef(busy);
  useEffect(() => {
    open.current = busy;
  });
  const close = () => {
    setAway(false);
    setMissed(null);
  };
  return {
    /** Whether it is about to be shown (asked as Today opens). */
    isDue: () => find() !== null,
    /** The character has left its circle. */
    away,
    /** The streak has burned down to its ember. */
    ember: away,
    layer: missed && (
      <FreeDay
        missed={nameOf(missed)}
        circle='section[aria-label="At a glance"] button[aria-label="Your character"]'
        flame="[data-streak] [data-size] img"
        busy={() => open.current}
        onShown={() => {
          setAway(true);
          if (!data) return;
          try {
            window.localStorage.setItem(SHOWN, missed);
          } catch {
            // a private window: the account remembers
          }
          void actionFreeDayShown().catch(() => undefined);
        }}
        onClosed={close}
        onStart={
          onStart &&
          (() => {
            close();
            onStart();
          })
        }
      />
    ),
  };
}
