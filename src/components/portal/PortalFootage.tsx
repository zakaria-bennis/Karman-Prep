"use client";

/*
 * What lies behind every portal and every quiz: the filmed descent at rest, on the valley's last frame,
 * drifting slowly in (founder, 2026-12-09: the subpages and the portal continue the home page's world).
 * It follows the portal's own light or dark switch (founder, 2026-11-18: dark by default, light by hand;
 * 2026-12-05: "If you're in dark mode, you should stay in dark mode until you make the formal switch"):
 * the dark film under a dusk veil, or the light film under a pale haze, so the portal's words stay
 * readable. Settings, Reduce motion, or the device's, stops the drift.
 *
 * `layer`: "front" for a quiz's own stage over the portal's, so the one behind stops drifting.
 */
import Footage from "@/components/footage/Footage";
import type { Layer } from "@/lib/flight/hold";
import { MOTION_EVENT, prefersStill } from "@/lib/painting/motion";

export default function PortalFootage({ layer = "page" }: { layer?: Layer }) {
  return (
    <Footage
      mode="portal"
      stay="rest"
      isStill={prefersStill}
      stillEvent={MOTION_EVENT}
      veil
      layer={layer}
    />
  );
}
