"use client";

// Where a tutor's setup stands, read from their real connections (useConnections.ts): which service is open, how
// many of its steps are done, and whether Karman is looking. It moves on by itself when a service is done.
import { useEffect, useRef, useState } from "react";
import type { Connection, Service } from "@/lib/tutor-connections/health";
import { CALS, STEPS, type Cal } from "./setup-steps";
import { useConnections } from "./useConnections";

export type Place = "zoom" | "calendar" | Cal | "done";

/** Let in, whether or not every step is done. */
const linked = (c: Connection | undefined): c is Connection =>
  !!c && c.health !== "soon" && c.health !== "off" && c.fix?.label !== "Connect again";
const isCal = (place: Place): place is Cal => (CALS as readonly string[]).includes(place);

/** How many of its steps are done. `unknown`: the service has not said whether the next one is. */
export function doneOf(c: Connection | undefined): { n: number; unknown: boolean } {
  if (!linked(c)) return { n: 0, unknown: false };
  // nothing says a calendar app subscribed until one reads the link
  if (c.service === "apple") return { n: c.health === "ok" ? 2 : 0, unknown: false };
  if (c.service !== "zoom") return { n: c.checkedAt ? 2 : 1, unknown: false };
  // a setting Zoom's answer left out is not asked for
  const next = c.settings.findIndex((x) => x.on === false || (x.on === null && !c.checkedAt));
  return next < 0
    ? { n: STEPS.zoom.steps.length, unknown: false }
    : { n: next + 1, unknown: c.settings[next].on === null };
}

/** Asked again on its own this often, this many times, while something is on its way. */
const PACE = { zoom: 16_000, calendar: 5_000 };
const TIMES = 12;

export function useSetup(at: string) {
  const { all, checking, check } = useConnections();
  const of = (service: Service) => all.find((c) => c.service === service);
  const full = (service: "zoom" | Cal) => doneOf(of(service)).n === STEPS[service].steps.length;
  const cals = all.filter((c): c is Connection & { service: Cal } => c.service !== "zoom");
  const zoom = of("zoom");
  const zoomOpen = !!zoom && zoom.health !== "soon";
  const cal = cals.find(linked);
  const calOpen = cals.some((c) => c.health !== "soon");
  const afterZoom: Place = cal || !calOpen ? "done" : "calendar";

  const [chosen, setChosen] = useState<Place | null>(() => {
    const asked = [zoom, ...cals].find((c) => c?.service === at);
    return asked && asked.health !== "soon" ? asked.service : null;
  });
  // the first thing not done, kept once the connections are known
  const place = chosen ?? (zoomOpen && !full("zoom") ? "zoom" : afterZoom);
  useEffect(() => {
    if (!chosen && all.length) setChosen(place);
  }, [chosen, all.length, place]);

  const service = place === "zoom" || isCal(place) ? place : null;
  const { n: seen, unknown } = service ? doneOf(of(service)) : { n: 0, unknown: false };
  const complete = !!service && full(service);
  /** The step whose button was pressed, and whether they are back from it. */
  const [pressed, setPressed] = useState<{ n: number; back: boolean } | null>(null);
  const wasChecking = useRef(checking);
  useEffect(() => {
    if (wasChecking.current && !checking) setPressed((p) => p && { ...p, back: true });
    wasChecking.current = checking;
  }, [checking]);

  // on its way, with nothing for the tutor to press: asked again quietly
  const coming =
    !!service &&
    !complete &&
    (service === "zoom"
      ? !!pressed?.back && pressed.n === seen
      : service === "apple"
        ? !!pressed
        : seen === 1);
  const [round, setRound] = useState(0);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (!coming) return;
    setGaveUp(false);
    let left = TIMES;
    const again = setInterval(
      () => {
        if (left-- > 0) return check();
        clearInterval(again);
        setGaveUp(true);
      },
      service === "zoom" ? PACE.zoom : PACE.calendar
    );
    return () => clearInterval(again);
  }, [coming, service, seen, round, check]);

  const go = (to: Place) => {
    setPressed(null);
    setGaveUp(false);
    setChosen(to);
  };
  const next = service === "zoom" ? afterZoom : "done";
  useEffect(() => {
    if (!complete) return;
    const on = setTimeout(() => setChosen(next), 1000);
    return () => clearTimeout(on);
  }, [complete, next]);

  const waiting = service !== "zoom" && coming && !gaveUp;
  const n = service === "apple" && waiting ? 1 : seen;
  return {
    /** The connections could not be read. */
    lost: all.length === 0,
    checking,
    check: () => {
      setRound((r) => r + 1);
      check();
    },
    place,
    n,
    looking: complete
      ? false
      : service === "zoom"
        ? checking && (unknown || (pressed?.n === seen && !pressed.back))
        : waiting,
    /** Asked, and no answer: there is only asking again. */
    unsure:
      !complete &&
      (unknown ? !checking : service !== "apple" && seen === 1 && gaveUp && service !== "zoom"),
    /** Subscribed to, perhaps: Apple has not read it yet. */
    appleWaits: of("apple")?.health === "waiting",
    cals,
    connected: [linked(zoom) ? zoom : null, cal]
      .filter((c) => !!c)
      .filter((c) => c.health !== "waiting"),
    /** Something is left that can be done in Account. */
    left: (zoomOpen && !full("zoom")) || (calOpen && !cal),
    press: () => setPressed({ n: seen, back: false }),
    choose: go,
    skip: () => go(place === "zoom" ? afterZoom : "done"),
  };
}
