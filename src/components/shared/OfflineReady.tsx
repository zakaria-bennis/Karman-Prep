"use client";

// On every page (app/layout.tsx): asks the browser to keep Karman's offline page (public/offline.html)
// through the service worker (public/sw.js), so a page asked for with no connection shows that instead
// of the browser's own. Only on the built site: on a dev server a stopped server would look like "you
// are offline". Set NEXT_PUBLIC_KP_SW=1 to try it locally.
import { useEffect } from "react";

export const SW_PATH = "/sw.js";

export function shouldRegister(
  env: { NODE_ENV?: string; NEXT_PUBLIC_KP_SW?: string },
  nav: { serviceWorker?: unknown } | undefined
): boolean {
  if (!nav || !("serviceWorker" in nav) || !nav.serviceWorker) return false;
  return env.NODE_ENV === "production" || env.NEXT_PUBLIC_KP_SW === "1";
}

export function OfflineReady() {
  useEffect(() => {
    const env = {
      NODE_ENV: process.env.NODE_ENV,
      NEXT_PUBLIC_KP_SW: process.env.NEXT_PUBLIC_KP_SW,
    };
    if (!shouldRegister(env, navigator)) return;
    // after the page has loaded, so it never competes with the page's own requests
    const register = () => {
      navigator.serviceWorker.register(SW_PATH, { scope: "/" }).catch(() => undefined);
    };
    if (document.readyState === "complete") register();
    else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);
  return null;
}
