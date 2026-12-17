"use client";

import { useSyncExternalStore } from "react";
import { shellModeScript } from "@/lib/themes/portal-mode";

/*
 * True while rendering on the server and during hydration, false for a screen first mounted in the
 * browser (a client-side move). A boot script only helps in the server's HTML, and React complains
 * about a <script> it has to create in the browser, so it is left out there.
 */
const noop = () => () => {};
export function useServerPass(): boolean {
  return useSyncExternalStore(
    noop,
    () => false,
    () => true
  );
}

/**
 * The first child of a portal's root: before hydration it gives the server's dark root the light or
 * dark this browser keeps (shellModeScript). After a client-side move useKeptMode does it instead, in
 * its layout effect, before the first paint. `look` is a look asked for on the address (the tutor's
 * ?night=), which wins.
 */
export function KeptModeScript({ look = null }: { look?: "dark" | "light" | null }) {
  const serverPass = useServerPass();
  if (!serverPass) return null;
  return <script dangerouslySetInnerHTML={{ __html: shellModeScript(look) }} />;
}
