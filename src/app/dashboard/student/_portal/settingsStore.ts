// The student's settings (founder, 2026-11-18). A signed-in student's choices are kept with their
// account (student_settings.prefs, through actionSavePrefs): the portal opens with them on any
// device, and each change is saved once the student stops moving the control. Nothing of a signed-in
// student is kept in this browser, so a shared computer never shows one student another's name or
// choices. The design page (no student) keeps its choices in this browser. Which keys there are, and
// their ranges, is src/lib/portal/prefs.ts.
import { useMemo, useSyncExternalStore } from "react";
import { stillChosen } from "@/lib/painting/motion";
import type { PortalData } from "@/lib/portal/data";
import { isPrefKey, readPhoto, readPrefs, type PrefKey, type Prefs } from "@/lib/portal/prefs";
import { keepQuizChoices } from "@/lib/quiz/choices";
import { usePortalData } from "./portalData";
import { nearestTestDate, savedTestDate, testDateOpen } from "@/lib/dates/test-day";
import { upcomingSatDates } from "@/lib/dates/upcoming-sat-dates";

export type Settings = Prefs & {
  /** The SAT sitting as a day ("2026-12-05"), or null for not chosen yet. */
  testDate: string | null;
  /** First and last name, as the account card shows it. */
  name: string;
  /** The student's own picture (a Clerk image), or null for Karman's default one. */
  photo: string | null;
};

export const DEFAULTS: Settings = {
  testDate: null,
  extraTime: 1,
  textStep: 1,
  clear: 57,
  still: false,
  angle: "rad",
  showClock: true,
  remindEmail: true,
  theme: "dark",
  glass: "frost",
  name: "Maya Okafor",
  photo: null,
};

const KEY = "kp-settings";
/** One save, this long after the last change: a slider dragged end to end is one write. */
const WAIT_MS = 700;
/** A failed save is tried once more on its own after this long, in case nothing else changes. */
const RETRY_MS = 4000;
let now: Settings = DEFAULTS;
let read = false;
/** The account whose choices are in `now` (its email), or null on the design page. */
let account: string | null = null;
const heard = new Set<() => void>();

type Saver = (patch: Partial<Prefs>) => Promise<{ ok: boolean; error?: string }>;
let saver: Saver | null = null;
let queued: Partial<Record<PrefKey, unknown>> = {};
let timer: ReturnType<typeof setTimeout> | null = null;
/** Each save is numbered; a choice remembers the save that last carried it, so a failed earlier
 *  save never sends its old value over a later one. */
let sends = 0;
const lastSent: Partial<Record<PrefKey, number>> = {};
/** The last save failed: Settings says so until a save goes through. */
let failed = false;
const failure = new Set<() => void>();
const setFailed = (to: boolean) => {
  if (failed === to) return;
  failed = to;
  failure.forEach((tell) => tell());
};

/** What the account holds, over the defaults: the same on the server and on the first paint. */
function fromAccount(data: Pick<PortalData, "prefs" | "name" | "testDate">): Settings {
  return {
    ...DEFAULTS,
    ...readPrefs(data.prefs),
    testDate: data.testDate,
    name: data.name,
    photo: readPhoto(data.prefs),
  };
}

/** The design page's choices, kept in this browser (its made-up name and picture are not). */
function keepCopy() {
  if (account !== null) return;
  try {
    const choices = Object.fromEntries(Object.entries(now).filter(([key]) => isPrefKey(key)));
    window.localStorage.setItem(KEY, JSON.stringify(choices));
  } catch {
    // a private window may not keep anything: the choice then lasts for this visit
  }
}

function load(): Settings {
  if (read || typeof window === "undefined") return now;
  read = true;
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    now = { ...DEFAULTS, ...readPrefs(kept), still: stillChosen() };
  } catch {
    now = DEFAULTS;
  }
  return now;
}

/** A signed-in student's choices replace whatever was there, once per account: the first time the
 *  portal is drawn for them (a fresh copy of the same account's data changes nothing). */
function adopt(data: Pick<PortalData, "prefs" | "name" | "testDate" | "email">) {
  const who = data.email ?? data.name;
  if (typeof window === "undefined" || account === who) return;
  // anything still waiting belonged to whoever was here before: it is dropped, never sent
  if (timer) clearTimeout(timer);
  timer = null;
  queued = {};
  account = who;
  now = { ...fromAccount(data), still: readPrefs(data.prefs).still ?? stillChosen() };
  keepQuizChoices({ showClock: now.showClock, angle: now.angle });
  read = true;
}

export const settings = () => load();

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  now = { ...load(), [key]: value };
  keepQuizChoices({ showClock: now.showClock, angle: now.angle });
  keepCopy();
  if (saver && isPrefKey(key)) {
    queued = { ...queued, [key]: value };
    if (timer) clearTimeout(timer);
    timer = setTimeout(flushSettings, WAIT_MS);
  }
  heard.forEach((tell) => tell());
}

/** Sends what is waiting now (the page is being hidden or left). */
export function flushSettings() {
  send(false);
}

function send(retry: boolean) {
  if (timer) clearTimeout(timer);
  timer = null;
  const patch = queued as Partial<Prefs>;
  queued = {};
  if (!saver || Object.keys(patch).length === 0) return;
  const n = ++sends;
  const keys = Object.keys(patch) as PrefKey[];
  for (const key of keys) lastSent[key] = n;
  const who = account;
  // a failed save is said on Settings, and what it held goes out again: with the next change, or
  // once on its own after a short wait. A choice a later save already carried is not sent again.
  const lost = (why: unknown) => {
    console.warn("[settings] not saved:", why);
    if (account !== who) return;
    const still = keys.filter((key) => lastSent[key] === n && !(key in queued));
    // everything it held was saved by a later save: nothing is lost
    if (still.length === 0) return;
    const back = Object.fromEntries(still.map((key) => [key, patch[key as keyof Prefs]]));
    queued = { ...back, ...queued };
    setFailed(true);
    if (!retry && !timer && Object.keys(queued).length > 0)
      timer = setTimeout(() => send(true), RETRY_MS);
  };
  saver(patch)
    .then((r) => (r.ok ? setFailed(false) : lost(r.error)))
    .catch(lost);
}

/** The line is back: what could not be sent goes out now, and Settings stops saying that it did not work. */
const online = () => {
  if (failed && saver) send(true);
};

/** From now on each change to a choice is also saved with the account (null stops it). */
export function saveSettingsWith(save: Saver | null) {
  if (!save) flushSettings();
  saver = save;
  window.removeEventListener("online", online);
  if (save) window.addEventListener("online", online);
}

const listen = (tell: () => void) => {
  heard.add(tell);
  return () => heard.delete(tell);
};

export const onSettings = listen;

/** Whether the last save of a choice failed. */
export function useSettingsFailed(): boolean {
  return useSyncExternalStore(
    (tell) => {
      failure.add(tell);
      return () => failure.delete(tell);
    },
    () => failed,
    () => false
  );
}

export function useSettings(): Settings {
  const real = usePortalData();
  // drawn as the page is drawn, before anything reads the choices: nothing is listening yet, so
  // nobody is told (the next read simply sees the account's choices)
  if (real) adopt(real);
  /* the server draws a signed-in student's own choices, so the first paint is already theirs */
  const first = useMemo(() => (real ? fromAccount(real) : DEFAULTS), [real]);
  return useSyncExternalStore(listen, load, () => first);
}

/** The text sizes a student may choose, as how much larger the pages are drawn. */
export const TEXT_SIZES = [0.92, 1, 1.08, 1.16] as const;
export const TEXT_NAMES = ["Small", "Standard", "Large", "Largest"] as const;

/** How frosted the glass is for a given see-through setting: 57 is the portal's own 0.7. */
export const frostOf = (clear: number) => Math.round((1.5 - (clear / 100) * 1.4) * 100) / 100;

/** The SAT dates the design page lists (it has no portal data): College Board's own, still ahead. A
 *  signed-in student chooses from the real list (the `sat_dates` table, PortalData.satDates). */
export const designSatDates = (now: Date | number = Date.now()) => upcomingSatDates([], now);

/** What My SAT's checklist lists (part D-5): College Board's dates still ahead (after today in
 *  Central), each ticked when chosen, and the nearest chosen one marked "Next". A chosen date stays
 *  in view, ticked and fixed, through its own test day; from the next Central day it is left out and
 *  the following chosen date is next (src/lib/dates/test-day.ts). */
export function satChecklist(
  listed: readonly string[],
  chosen: readonly string[],
  now: Date | number = Date.now()
): { dates: string[]; ticked: Set<string>; next: string | null; fixed: Set<string> } {
  const open = listed.filter((d) => testDateOpen(d, now));
  const mine = chosen.map((d) => savedTestDate(d, now)).filter((d): d is string => d !== null);
  const dates = [...new Set([...open, ...mine])].sort();
  return {
    dates,
    ticked: new Set(mine),
    next: nearestTestDate(mine, now),
    // on its test day a date can no longer be saved, so it cannot be unticked either
    fixed: new Set(mine.filter((d) => !testDateOpen(d, now))),
  };
}

export function dayName(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
