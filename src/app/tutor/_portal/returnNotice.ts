// What Account says when a tutor comes back from connecting an account (code review of PR 584,
// 2026-12-09: a failed connection landed back on Account with no word at all).
//   ?cal_error=<code>   from the Cal.com callback (api/cal/oauth/callback): forbidden, bad_state,
//                       no_profile, exchange_failed, store_failed, account_unread, viewing
//   ?linked=<service>   from the Zoom, Gmail and Outlook callback (api/tutor/link/[service]/callback):
//                       the service on success, "failed" on failure
// Only the portal's existing sentences are used, and a raw code is never shown. A success keeps
// today's behavior: the links tab opens and nothing more is said. Pure, so it is unit-tested.

/** The tutor portal's existing sentence for a failed action (Code.tsx, run()'s fallback). */
export const FAILED = "That didn't work. Try again.";
/** The portal's existing sentence while an admin only views as a tutor (tutor-portal/viewing.ts). */
export const VIEWING = "You're viewing as this tutor, so nothing can be changed.";

export interface ReturnNotice {
  /** Said by the booking calendar, or null. */
  cal: string | null;
  /** Said by the links (Zoom, email and notes), or null. */
  link: string | null;
  /** Open on the links tab (any ?linked=, as today). */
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
