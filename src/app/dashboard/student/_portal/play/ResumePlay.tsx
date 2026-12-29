"use client";
// Brings a student back into the activity they were in when the tab reloaded (play/resume.ts):
// Safari killing the page after a pinch, a pull to refresh, a deploy. Looks once, on the portal's
// first appearance after a load. Whose it is comes from the server (the portal's data), so nothing
// waits on Clerk's script. A reopen that could not reach Karman (put back) is tried once more when
// the connection comes back; meanwhile the page's own "You're offline" notice has said why.
import { useEffect, useRef } from "react";
import { useBrowserOnline } from "@/lib/connection/online";
import { usePlayViewer } from "./playViewer";
import { putBack, take, waitingToReopen } from "./resume";
import { firstLook, sayLooked } from "./resumeLook";
import { usePlay } from "./usePlay";

export function ResumePlay({ onClosed }: { onClosed?: () => void }) {
  const { layer, reopen } = usePlay(undefined, onClosed);
  const viewer = usePlayViewer();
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
    sayLooked(opened ? "reopening" : "none");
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
