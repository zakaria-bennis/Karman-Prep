"use client";
// The first page a phone gets already holds what it is about (phone speed, 2027-01-02). Today, Progress, the Mistake Log
// and the parent's pages were drawn only once the browser had the page's scripts, so a phone showed gray panels for five
// seconds on a slow line. The server draws them now: on the owner's own clock, and in the phone's form, because which
// form a page takes is known only from what the browser says it is.
// Without this around it (the design pages, a tutor looking at a student's page) everything waits for the browser.
import { createContext, useContext, type ReactNode } from "react";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { clockIn, DEVICE_CLOCK, type OwnClock } from "@/lib/dates/own-clock";

type First = { phone: boolean; zone: string | null | undefined };
const Ctx = createContext<First | null>(null);

export function FirstDraw({ phone, zone, children }: First & { children: ReactNode }) {
  return <Ctx.Provider value={{ phone, zone }}>{children}</Ctx.Provider>;
}

/** Whether a page whose words need the owner's clock can be drawn now: always in a browser that has started, and before
 *  that when the account's time zone is known. `anyScreen`: it is the same page on a phone and on a computer. */
export function useDrawable(anyScreen = false): boolean {
  const mounted = useMounted();
  const first = useContext(Ctx);
  return mounted || (!!first?.zone && (first.phone || anyScreen));
}

/** The clock to read days and times by: the account's while the server's page stands, then the device's. */
export function useOwnClock(): OwnClock {
  const mounted = useMounted();
  const zone = useContext(Ctx)?.zone;
  return mounted || !zone ? DEVICE_CLOCK : clockIn(zone);
}
