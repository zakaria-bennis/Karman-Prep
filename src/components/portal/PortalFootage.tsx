"use client";

/*
 * What lies behind every portal and every quiz: the filmed descent at rest, on the valley's last frame,
 * drifting slowly in (founder, 2026-12-09: the subpages and the portal continue the home page's world).
 * Always the dark film (founder, 2026-11-18: the portal is dark), under a dusk veil so the portal's words
 * stay readable on its sunset sky. Settings, Reduce motion, or the device's, stops the drift.
 */
import Footage from "@/components/footage/Footage";
import { MOTION_EVENT, prefersStill } from "@/lib/painting/motion";

export default function PortalFootage() {
  return <Footage mode="dark" stay="rest" isStill={prefersStill} stillEvent={MOTION_EVENT} veil />;
}
