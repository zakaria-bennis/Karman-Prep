"use client";

// One application, staged two ways. It holds the answers, moves the valley on a little with each step, puts the cursor
// where the next answer goes, and sends the page off.
import { useEffect, useRef, useState } from "react";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { heading } from "@/components/portal/fonts";
import { kitRoot } from "@/components/portal-kit/kit";
import { useStill } from "@/lib/painting/useStill";
import { foldAndSend } from "./fold";
import { STEPS, useApplication, type Start } from "./useApplication";
import type { RecordSet } from "./Record";
import VersionA from "./VersionA";
import VersionB from "./VersionB";
import type { Stage } from "./words";

/** The page's light or dark, for the portal's own glass. */
function useMode() {
  const [mode, setMode] = useState("dark");
  useEffect(() => {
    const ks = document.getElementById("ks");
    if (!ks) return;
    const read = () => setMode(ks.dataset.mode === "light" ? "light" : "dark");
    read();
    const watch = new MutationObserver(read);
    watch.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
    return () => watch.disconnect();
  }, []);
  return mode;
}

export default function Application({
  version,
  start,
  record,
  fail,
  stage: first,
}: {
  version: "a" | "b";
  start: Start;
  record: RecordSet;
  fail: boolean;
  stage: Stage;
}) {
  const app = useApplication(start);
  const [stage, setStage] = useState(first);
  const mode = useMode();
  const calm = useStill();
  const root = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  const { at } = app;

  const was = useRef(at);
  useEffect(() => {
    // along the valley, a short way for each step
    const i = Math.max(0, STEPS.indexOf(at));
    document.dispatchEvent(new CustomEvent("karman:fly", { detail: 0.02 + i * 0.035 }));
    if (was.current === at) return;
    was.current = at;
    window.scrollTo({ top: 0 });
    const h = root.current?.querySelector<HTMLElement>("h1");
    if (at === "you" && matchMedia("(hover: hover)").matches)
      document.getElementById("ta-name")?.focus({ preventScroll: true });
    else if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }, [at]);

  const next = () => {
    const bad = app.next();
    if (bad) requestAnimationFrame(() => document.getElementById(`ta-${bad}`)?.focus());
  };
  const send = async () => {
    const page = root.current?.querySelector<HTMLElement>("[data-page]");
    if (sending.current || !page) return;
    sending.current = true;
    root.current?.setAttribute("data-sending", "");
    try {
      await foldAndSend(page, calm);
    } finally {
      root.current?.removeAttribute("data-sending");
      sending.current = false;
      app.go("sent");
    }
  };
  const props = { app, next, send: () => void send(), record, fail, stage, onStage: setStage };
  return (
    <div ref={root} data-kp-mode={mode}>
      <div
        className={`${shell.shell} ${kitRoot} ${heading.variable}`}
        data-mode={mode}
        style={{ display: "block", fontFamily: "var(--font-hanken), system-ui, sans-serif" }}
      >
        {version === "a" ? <VersionA {...props} /> : <VersionB {...props} />}
      </div>
    </div>
  );
}
