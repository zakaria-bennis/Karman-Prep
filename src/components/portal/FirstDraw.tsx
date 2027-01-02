"use client";
// The first page a phone gets already holds what it is about (phone speed, 2027-01-02). Today, Progress, the Mistake Log
// and the parent's pages were drawn only once the browser had the page's scripts, so a phone showed gray panels for five
// seconds on a slow line. The server draws them now: on the owner's own clock, and in the phone's form, because which
// form a page takes is known only from what the browser says it is.
// Without this around it (the design pages, a tutor looking at a student's page) everything waits for the browser.
import { createContext, useContext, useEffect, useLayoutEffect, type ReactNode } from "react";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { useServerPass } from "@/components/portal-kit/KeptModeScript";
import { behindUtc, clockIn, DEVICE_CLOCK, type OwnClock } from "@/lib/dates/own-clock";

type First = { phone: boolean; zone: string | null | undefined };
const Ctx = createContext<First | null>(null);
// the server has no layout effects, and says so for each one it meets
const useBeforePaint = typeof window === "undefined" ? () => {} : useLayoutEffect;

let wake = () => {};
/** Kept once React has taken over the page (the first that asks useDrawable): until then, a change above it makes React take what the
 *  server drew off the screen and build it again. */
export const pageAwake = new Promise<void>((done) => {
  wake = done;
});

export function FirstDraw({ phone, zone, children }: First & { children: ReactNode }) {
  return (
    <Ctx.Provider value={{ phone, zone }}>
      {zone && <OtherZone kept={zone} />}
      {children}
    </Ctx.Provider>
  );
}

const WAITS = "kp-other-zone";
/** Only what tells hours (`data-hours`, said by the portal's own main): its heading, the first thing in it, stays, and
 *  so does every page without them. */
const HIDES =
  "main[data-hours]{visibility:hidden}main[data-hours]>:first-child{visibility:visible}";
/** Runs as the page arrives. The same zone can have two names, and two zones can agree for half a year, so the clocks
 *  are compared, now and in both halves of the year. The server works out the kept zone's: the browser's own date tool
 *  would hold a slow phone just as the words are drawn. */
const otherZoneScript = (kept: string) => {
  const now = Date.now();
  const year = new Date(now).getUTCFullYear();
  const clocks = [now, Date.UTC(year, 0, 15), Date.UTC(year, 6, 15)].map((t) => [
    t,
    behindUtc(kept, t),
  ]);
  return `if(${JSON.stringify(clocks)}.some(function(c){return new Date(c[0]).getTimezoneOffset()!==c[1]})){var s=document.createElement("style");s.id="${WAITS}";s.textContent="${HIDES}";document.head.append(s)}`;
};

/** On a device in another time zone than the one kept with the account, the words the server drew would tell the wrong
 *  hour until the page's code is in. There they wait for it, as every page did before. The kept zone follows the
 *  device (useKeepZone.ts), so this is the first visit after a journey. */
function OtherZone({ kept }: { kept: string }) {
  const serverPass = useServerPass();
  useBeforePaint(() => {
    if (!serverPass) document.getElementById(WAITS)?.remove();
  }, [serverPass]);
  // it has run by the time the browser takes the page over: what it said is not worked out again there
  const words = typeof window === "undefined" ? otherZoneScript(kept) : "";
  return serverPass ? (
    <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: words }} />
  ) : null;
}

/** Whether a page whose words need the owner's clock can be drawn now: always in a browser that has started, and before
 *  that when the account's time zone is known. `anyScreen`: it is the same page on a phone and on a computer. */
export function useDrawable(anyScreen = false): boolean {
  const mounted = useMounted();
  const first = useContext(Ctx);
  // said by the page itself: what is around it wakes earlier
  useEffect(() => wake(), []);
  return mounted || (!!first?.zone && (first.phone || anyScreen));
}

/** The clock to read days and times by: the account's while the server's page stands, then the device's. */
export function useOwnClock(): OwnClock {
  const mounted = useMounted();
  const zone = useContext(Ctx)?.zone;
  return mounted || !zone ? DEVICE_CLOCK : clockIn(zone);
}
