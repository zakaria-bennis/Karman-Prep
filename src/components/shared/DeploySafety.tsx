"use client";

// On every page (app/layout.tsx), for a page left open across a deploy. It reloads the page once
// (src/lib/deploy/skew.ts has the rules) when:
//   - an error no screen caught means the page's code is older than the server's: a Server Action the
//     new build does not have, or a chunk that will not load once the server confirms another build;
//   - the server answers a Server Action call with "not found", even when the page's own code
//     catches that failure;
//   - a script or a stylesheet of the page's code will not load, and the server runs another build;
//   - the page comes back into view, or was opened from the browser's own store, and the server runs another build.
// The error screens (app/error.tsx, app/global-error.tsx) do the same for errors they catch.
import { useEffect } from "react";
import {
  actionNotFound,
  buildChanged,
  codeFile,
  dropFailedTags,
  recoverFromSkew,
  refreshIfOld,
  reloadPageOnce,
  watchPage,
} from "@/lib/deploy/skew";

/** Whether the browser took this page from its own store: Back, or its tabs brought back after a restart. */
function fromStore(): boolean {
  const how = performance.getEntriesByType?.("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  return how?.type === "back_forward" || how?.transferSize === 0;
}

/** The request headers of a fetch call, whichever way they were given. */
function requestHeaders(input: RequestInfo | URL, init?: RequestInit): Headers {
  if (init?.headers) return new Headers(init.headers);
  return typeof Request !== "undefined" && input instanceof Request ? input.headers : new Headers();
}

export function DeploySafety() {
  useEffect(() => {
    // a redirect under way (sign-in, Stripe's checkout) is noted from the start, so no reload cancels it
    watchPage();
    const onError = (event: ErrorEvent) => {
      void recoverFromSkew(event.error);
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      void recoverFromSkew(event.reason);
    };
    window.addEventListener("error", onError);
    const fileGone = () => void buildChanged().then((changed) => changed && reloadPageOnce());
    // a file that fails says so on its own tag only, which is heard on the way down
    const onFile = (event: Event) => {
      if (!codeFile(event.target)) return;
      fileGone();
      // a script nobody was waiting for yet: whoever asks for it next gets a new tag (dropFailedTags)
      const tag = event.target as Element;
      if (tag.tagName === "SCRIPT") window.setTimeout(() => tag.remove(), 0);
    };
    window.addEventListener("error", onFile, true);
    if (dropFailedTags()) fileGone();
    const onShown = () => {
      if (!document.hidden) void refreshIfOld();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onShown();
    };
    document.addEventListener("visibilitychange", onShown);
    window.addEventListener("pageshow", onPageShow);
    if (fromStore()) onShown();
    window.addEventListener("unhandledrejection", onRejection);

    // every Server Action call goes through fetch: its answer is read here, and handed on untouched
    const original = window.fetch;
    const watched: typeof fetch = async (input, init) => {
      const response = await original.call(window, input, init);
      try {
        if (actionNotFound(requestHeaders(input, init), response.headers)) reloadPageOnce();
      } catch {
        // never in the way of the call itself
      }
      return response;
    };
    window.fetch = watched;
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("error", onFile, true);
      document.removeEventListener("visibilitychange", onShown);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("unhandledrejection", onRejection);
      // put back only if nothing else wrapped fetch since
      if (window.fetch === watched) window.fetch = original;
    };
  }, []);
  return null;
}
