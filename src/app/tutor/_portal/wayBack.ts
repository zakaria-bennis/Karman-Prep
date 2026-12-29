// What the way back from Google or Microsoft said (api/tutor/calendar/[provider]/callback), on Account and in the
// setup, which also says it for Zoom (?linked=failed; on Account that is returnNotice.ts). Connected is said by the list or the step itself.
import { useEffect, useState } from "react";

const BACK: Record<string, string | null> = {
  done: null,
  no: "Not connected. A work or school account may need its admin's approval.",
  unticked: "Not connected. Try again and check the calendar box.",
  failed: "Not connected. Try again.",
};

/** Said once: the word is dropped from the address, so a reload doesn't say it again. */
export function useWayBack(zoom = false) {
  const [back, setBack] = useState<{ text: string | null } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const word = q.get("calendar") ?? (zoom && q.get("linked") === "failed" ? "failed" : null);
    if (word === null) return;
    setBack({ text: word in BACK ? BACK[word] : BACK.failed });
    q.delete("calendar");
    if (zoom) q.delete("linked");
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q}`);
  }, [zoom]);
  return back;
}
