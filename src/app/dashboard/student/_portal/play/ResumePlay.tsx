"use client";
// Brings a student back into the activity they were in when the tab reloaded (play/resume.ts):
// Safari killing the page after a pinch, a pull to refresh, a deploy. Looks once, on the portal's
// first appearance after a load. Whose it is comes from the server (the portal's data), so nothing
// waits on Clerk's script.
import { useEffect } from "react";
import { usePortalData } from "../portalData";
import { firstLook, recall } from "./resume";
import { usePlay } from "./usePlay";

export function ResumePlay() {
  const { layer, reopen } = usePlay();
  const viewer = usePortalData()?.viewer;
  useEffect(() => {
    if (!viewer || !firstLook()) return;
    const kept = recall(viewer);
    if (kept) reopen(kept);
  }, [viewer, reopen]);
  return layer;
}
