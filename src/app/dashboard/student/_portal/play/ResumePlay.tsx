"use client";
// Brings a student back into the activity they were in when the tab reloaded (play/resume.ts):
// Safari killing the page after a pinch, a pull to refresh, a deploy. Looks once, on the portal's
// first appearance after a load. Whose it is comes from the server (the portal's data), so nothing
// waits on Clerk's script. A reopen that could not reach Karman (put back) is tried once more when
// the connection comes back; meanwhile the page's own "You're offline" notice has said why.
import { useEffect, useRef } from "react";
import { useBrowserOnline } from "@/lib/connection/online";
import { usePortalData } from "../portalData";
import { firstLook, putBack, take, waitingToReopen } from "./resume";
import { usePlay } from "./usePlay";

/** What the first look decided, on the page root: "reopening" or "none". Read by the end-to-end
 *  reload test, so "nothing reopened" is checked only after the look has really happened. */
const LOOKED = "data-resume-looked";

export function ResumePlay() {
  const { layer, reopen } = usePlay();
  const viewer = usePortalData()?.viewer;
  /** Open it now, unless another layer holds the screen (then it stays kept). */
  const open = (who: string) => {
    // taken, not just read: cleared until the activity is on screen again, so a reopen that
    // crashes the page cannot crash it again on the next load
    const kept = take(who);
    if (!kept) return false;
    if (!reopen(kept)) putBack(kept);
    return true;
  };
  useEffect(() => {
    if (!viewer || !firstLook()) return;
    const opened = open(viewer);
    document.documentElement.setAttribute(LOOKED, opened ? "reopening" : "none");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer, reopen]);
  // the connection came back after a reopen that could not reach Karman: once more, now
  const online = useBrowserOnline();
  const wasOffline = useRef(false);
  useEffect(() => {
    if (!online) return void (wasOffline.current = true);
    if (!wasOffline.current) return;
    wasOffline.current = false;
    if (viewer && waitingToReopen()) open(viewer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, viewer]);
  return layer;
}
