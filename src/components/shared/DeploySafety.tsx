"use client";

// On every page (app/layout.tsx), for a page left open across a deploy. It reloads the page once
// (src/lib/deploy/skew.ts has the rules) when:
//   - an error no screen caught means the page's code is older than the server's: a Server Action the
//     new build does not have, or a chunk that will not load once the server confirms another build;
//   - the server answers a Server Action call with "not found", even when the page's own code
//     catches that failure.
// The error screens (app/error.tsx, app/global-error.tsx) do the same for errors they catch.
import { useEffect } from "react";
import { actionNotFound, recoverFromSkew, reloadPageOnce, watchPage } from "@/lib/deploy/skew";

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
      window.removeEventListener("unhandledrejection", onRejection);
      // put back only if nothing else wrapped fetch since
      if (window.fetch === watched) window.fetch = original;
    };
  }, []);
  return null;
}
