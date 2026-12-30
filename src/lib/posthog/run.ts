// Browser only. Starts PostHog, and stops it at once. The package is fetched from our own site, in its own
// files, the first time it may run (PostHogGate.tsx): a visitor who did not say yes never downloads it. It
// fetches no script of its own from PostHog.
import type { PostHog } from "posthog-js";
import { onQuestion } from "@/lib/analytics/client";
import { under } from "@/lib/analytics/shared";
import {
  BLOCKED,
  POSTHOG,
  cleanEvent,
  cleanStep,
  cleanUrl,
  maskAttribute,
  maskText,
  mayReplay,
  mayTell,
} from "./rules";

let ph: PostHog | null = null;
let running = false;
let wanted = false;

export const isWatching = () => running;

/** A question came on screen a moment before PostHogGate could stop it: that moment is not sent either. */
const mayLeave = () => running && !onQuestion() && !under(location.pathname, ["/learn"]);

/** Everything PostHog keeps in this browser: its random id and its settings. */
function forget() {
  for (const store of [() => localStorage, () => sessionStorage]) {
    try {
      const s = store();
      for (const k of Object.keys(s)) if (/^(ph_|__ph|posthog)/i.test(k)) s.removeItem(k);
    } catch {
      // storage is off: nothing is kept there
    }
  }
}

/** Replays run on the pages that may be replayed, and stop on the way to any other. */
function replay() {
  if (mayReplay(location.pathname)) ph?.startSessionRecording();
  else ph?.stopSessionRecording();
}

/** Called on every page PostHog may run on. */
export async function watch() {
  wanted = true;
  if (typeof window === "undefined" || !POSTHOG.key) return;
  if (running) return replay();
  if (!ph) {
    const [{ default: posthog }] = await Promise.all([
      import("posthog-js/dist/module.no-external"),
      import("posthog-js/dist/posthog-recorder"),
      import("posthog-js/dist/exception-autocapture"),
    ]);
    // refused, or a question opened, while it was on its way
    if (!wanted || running) return;
    ph = posthog as unknown as PostHog;
    ph.init(POSTHOG.key, {
      api_host: POSTHOG.host,
      // nobody is named: no identify anywhere, and no profile is made of a visitor
      person_profiles: "never",
      persistence: "localStorage",
      disable_external_dependency_loading: true,
      capture_pageview: "history_change",
      capture_pageleave: true,
      capture_exceptions: true,
      rageclick: true,
      // which kind of button was pressed, never its words
      autocapture: true,
      mask_all_text: true,
      mask_all_element_attributes: true,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      capture_performance: false,
      enable_recording_console_log: false,
      disable_surveys: true,
      disable_product_tours: true,
      disable_conversations: true,
      disable_web_experiments: true,
      disable_session_recording: !mayReplay(location.pathname),
      session_recording: {
        maskAllInputs: true,
        maskInputFn: (text) => "*".repeat(text.length),
        maskTextSelector: "*",
        maskTextFn: (text, element) => maskText(text, element, location.pathname),
        maskAttributeFn: maskAttribute,
        blockSelector: BLOCKED,
        recordCrossOriginIframes: false,
        recordHeaders: false,
        recordBody: false,
        // also cleans the address of each page in a recording
        maskCapturedNetworkRequestFn: (r) => ({
          ...r,
          name: r.name && cleanUrl(r.name, location.origin),
        }),
      },
      before_send: (e) =>
        e && mayLeave() && mayTell(e.event, location.pathname)
          ? (cleanEvent(e as never, location.origin) as unknown as typeof e)
          : null,
      loaded: () => {
        running = true;
      },
    });
    running = true;
    return;
  }
  running = true;
  ph.set_config({ disable_persistence: false });
  replay();
}

/** Stops at once: nothing more is sent. `forever`: the visitor said no, and its traces go too. */
export function stopWatching(forever: boolean) {
  wanted = false;
  if (ph && running) {
    ph.stopSessionRecording();
    running = false;
  }
  if (!forever) return;
  ph?.reset(true);
  // or it writes its settings down again a moment later
  ph?.set_config({ disable_persistence: true });
  forget();
}

/** A step of a form, by its fixed name: where people stop. */
export function tellStep(detail: Record<string, unknown>) {
  if (running) ph?.capture("form_step", cleanStep(detail));
}
