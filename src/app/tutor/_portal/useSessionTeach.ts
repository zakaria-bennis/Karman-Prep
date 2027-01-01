"use client";

// The code a session is taught from (SessionTeach.tsx): fetched ahead while the portal is quiet, so Start does not wait
// for it. Once here it opens at once. One that does not come says so and can be asked for again; if the site was
// published meanwhile, the page loads again by itself (src/lib/deploy/skew.ts) and comes back to the same session.
import { useCallback, useEffect, useState } from "react";
import { SLOW_WAIT_MS } from "@/lib/connection/online";
import { buildChanged, recoverFromSkew, reloadPageOnce } from "@/lib/deploy/skew";

type Teach = typeof import("./SessionTeach").default;
type Code = { state: "loading" | "slow" | "error" } | { state: "ready"; Teach: Teach };

let ready: Teach | null = null;
const load = () => import("./SessionTeach").then((m) => (ready = m.default));

/** Fetches it ahead of the first session. Safe to call more than once. */
export function preloadSession() {
  // asked for again when a session opens
  load().catch(() => {});
}

export function useSessionTeach(): [Code, () => void] {
  const [code, setCode] = useState<Code>(() =>
    ready ? { state: "ready", Teach: ready } : { state: "loading" }
  );
  const [round, setRound] = useState(0);
  const here = code.state === "ready";
  useEffect(() => {
    if (here) return;
    let live = true;
    const slow = window.setTimeout(() => {
      setCode({ state: "slow" });
      void buildChanged().then((changed) => live && changed && reloadPageOnce());
    }, SLOW_WAIT_MS);
    load().then(
      (Teach) => live && setCode({ state: "ready", Teach }),
      (error) => {
        window.clearTimeout(slow);
        if (!live) return;
        setCode({ state: "error" });
        void recoverFromSkew(error);
      }
    );
    return () => {
      live = false;
      window.clearTimeout(slow);
    };
  }, [here, round]);
  const again = useCallback(() => {
    // one still on its way is not asked for twice: only the page loaded again does
    if (code.state === "slow") return window.location.reload();
    setCode({ state: "loading" });
    setRound((n) => n + 1);
  }, [code.state]);
  return [code, again];
}
