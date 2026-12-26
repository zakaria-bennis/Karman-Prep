"use client";
// Whether a missed question can be asked for again as a new one (src/lib/remix): the server's switch, read
// once by the layout every quiz sits in, and never worked out in the browser.
import { createContext, useContext, type ReactNode } from "react";

const On = createContext(false);

export function RemixOn({ on, children }: { on: boolean; children: ReactNode }) {
  return <On.Provider value={on}>{children}</On.Provider>;
}

export const useRemixOn = () => useContext(On);
