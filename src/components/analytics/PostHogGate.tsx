"use client";
// Decides, on every page and whenever anything changes, whether PostHog may run (lib/posthog/rules.ts), and
// starts or stops it. Drawn only when the site was built with a PostHog key (ConsentGate).
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { onQuestion, privacySignal } from "@/lib/analytics/client";
import { surfaceOf } from "@/lib/analytics/shared";
import { POSTHOG, agreed, anyOn, mayWatch } from "@/lib/posthog/rules";
import { stopWatching, tellStep, watch } from "@/lib/posthog/run";

export default function PostHogGate() {
  const path = usePathname() ?? "/";
  // known for the kind of page it was asked on: signing in on the way to a portal asks again
  const surface = surfaceOf(path);
  const [known, setKnown] = useState<{ on: string; school: boolean } | null>(null);
  const school = known?.on === surface ? known.school : null;
  // moves on whenever the choice changes or a question opens or closes
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    const again = () => setTurn((n) => n + 1);
    const step = (e: Event) => tellStep((e as CustomEvent<Record<string, unknown>>).detail);
    window.addEventListener("karman:consent", again);
    window.addEventListener("karman:question", again);
    window.addEventListener("karman:step", step);
    return () => {
      window.removeEventListener("karman:consent", again);
      window.removeEventListener("karman:question", again);
      window.removeEventListener("karman:step", step);
    };
  }, []);

  // asked only of someone who said yes; an answer that does not come leaves it "not known", which is a no
  const yes = readChoiceSafe() === "yes";
  useEffect(() => {
    if (!yes || !anyOn(POSTHOG)) return;
    let live = true;
    fetch("/api/consent/school", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { school?: unknown } | null) => {
        if (live && typeof b?.school === "boolean") setKnown({ on: surface, school: b.school });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [yes, surface]);

  useEffect(() => {
    const choice = agreed(document.cookie);
    const may = mayWatch(POSTHOG, {
      path,
      choice,
      signal: privacySignal(),
      question: onQuestion(),
      school,
    });
    if (may) void watch().catch(() => {});
    else stopWatching(choice !== "yes");
  }, [path, school, turn]);
  return null;
}

/** The choice while the page is drawn: none on the server. */
function readChoiceSafe() {
  return typeof document === "undefined" ? null : agreed(document.cookie);
}
