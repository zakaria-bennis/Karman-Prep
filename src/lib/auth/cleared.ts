/** In this tab: a form was emptied because its account signed out (whose.ts sets it, ClearedNotice.tsx says it). */
export const CLEARED = "karman:cleared";

/** On the device: the session somebody pressed Sign out of (sign-out.ts). Until it has ended, every page finishes that. */
export const LEAVING = "karman:leaving";
/** On the device: a session Clerk says is over while its cookie lives on for up to a minute (an account just deleted). */
export const OVER = "karman:over";
/** Pages of an account: nobody who has left goes back to one. */
export const PRIVATE =
  /^\/(dashboard|learn|diagnostic|tutor|school|admin|billing|checkout|portal)(\/|$)/;
