"use client";
// What stands on screen while a piece of the portal is still being fetched: a tab, a skill's page, the quiz. It never
// turns for ever: a wait that runs long says so and offers Try again, which loads the page again, since a piece whose
// file never answers is not asked for twice. If the server has moved on to another build meanwhile the page loads again
// by itself (lib/deploy/skew.ts). Founder, 2026-12-28: Start and the menu "just load on forever".
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { SLOW_WAIT_MS } from "@/lib/connection/online";
import { buildChanged, reloadPageOnce } from "@/lib/deploy/skew";
import { TabSkeleton } from "./TabSkeleton";
import styles from "./lazyWait.module.css";

/** True once the wait has run long. */
function useLong() {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLong(true);
      void buildChanged().then((changed) => changed && reloadPageOnce());
    }, SLOW_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return long;
}

const Slow = ({ children }: { children?: ReactNode }) => (
  <div className={styles.slow}>
    <p>This is taking longer than usual.</p>
    <div>
      <button type="button" className={kit.go} onClick={() => window.location.reload()}>
        Try again
      </button>
      {children}
    </div>
  </div>
);

/** A tab on its way: its own panels, where it will stand. */
export function TabWait({ tab }: { tab: string }) {
  const long = useLong();
  return (
    <>
      <TabSkeleton tab={tab} />
      {long && (
        <div className={styles.over} role="alert">
          <Slow />
        </div>
      )}
    </>
  );
}

/** Closes what was being opened (usePlay.tsx). */
export const PlayWaitBack = createContext<() => void>(() => {});

/** The quiz on its way, from the press on Start. */
export function PlayWait() {
  const long = useLong();
  const back = useContext(PlayWaitBack);
  return (
    <div className={styles.veil}>
      <div className={styles.card} role="status">
        <span className={styles.ring} aria-hidden="true" />
        Getting your questions ready
        {long && (
          <Slow>
            <button type="button" className={kit.quiet} onClick={back}>
              Back
            </button>
          </Slow>
        )}
      </div>
    </div>
  );
}
