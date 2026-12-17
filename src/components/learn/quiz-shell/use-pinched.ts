// True while the student has pinched the quiz bigger than the screen (lib/flight/hold.ts reads it from
// Safari's visual viewport; Safari's Page Zoom in the aA menu does not count, since it lays the page
// out again instead). The quiz then draws plainer (pinched.css), so Safari's memory for the zoomed
// page stays small: on the founder's iPhone a pinched quiz reloaded the tab every time (2026-12-09).
// Zooming itself is never blocked or limited: it is an accessibility need.
import { useSyncExternalStore } from "react";
import { onZoom, zoomed } from "@/lib/flight/hold";

const subscribe = (changed: () => void) => onZoom(changed);

export function usePinched(): boolean {
  return useSyncExternalStore(subscribe, zoomed, () => false);
}
