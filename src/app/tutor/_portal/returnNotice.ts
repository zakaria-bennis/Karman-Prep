// What Account says when a tutor comes back from connecting an account (code review of PR 584,
// 2026-12-09: a failed connection landed back on Account with no word at all).
//   ?cal_error=<code>   from Cal.com's start and callback (api/cal/oauth): forbidden, bad_state, no_profile,
//                       not_configured, exchange_failed, store_failed, account_unread, viewing
//   ?linked=<service>   from Zoom's, Gmail's and Outlook's (api/tutor/link/[service]): the service on
//                       success, "failed" on failure
// Only the portal's existing sentences are used, and a raw code is never shown. A success keeps
// the page on the links and says nothing more. Pure, so it is unit-tested.

/** The tutor portal's existing sentence for a failed action (Code.tsx, run()'s fallback). */
export const FAILED = "That didn't work. Try again.";
/** The portal's existing sentence while an admin only views as a tutor (tutor-portal/viewing.ts). */
export const VIEWING = "You're viewing as this tutor, so nothing can be changed.";

export interface ReturnNotice {
  /** Said by the booking calendar, or null. */
  cal: string | null;
  /** Said by the links (Zoom, email and notetaker), or null. */
  link: string | null;
  /** Bring the links into view (any ?linked=). */
  openLinks: boolean;
  /** The address without the parameters that were said, or null when nothing needs dropping. */
  cleaned: string | null;
}

export function returnNotice(search: string, pathname = "/tutor"): ReturnNotice {
  const q = new URLSearchParams(search);
  const calCode = q.get("cal_error");
  const linked = q.get("linked");
  const cal = calCode === null ? null : calCode === "viewing" ? VIEWING : FAILED;
  const link = linked === "failed" ? FAILED : null;
  let cleaned: string | null = null;
  if (cal !== null || link !== null) {
    q.delete("cal_error");
    if (link !== null) q.delete("linked");
    const rest = q.toString();
    cleaned = rest ? `${pathname}?${rest}` : pathname;
  }
  return { cal, link, openLinks: linked !== null, cleaned };
}
