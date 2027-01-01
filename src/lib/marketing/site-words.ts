// The few words of the marketing site that code in the browser needs by itself. They are part of the site's copy
// (site-copy.ts puts them in its "## Site" section), and stand here because a file that runs in the browser brings
// everything it imports: with site-copy.ts came every word of every page, 35 KB on each visit (2026-12-31).
// A button, a form or an error screen that runs in the browser imports this file, never site-copy.ts.

export const PORTAL_LINK = "Go to my portal";
export const PAUSE = "Reduce motion";
export const PLAY = "Resume motion";
export const ERROR_RETRY = "Try again";
export const FORM_SENDING = "Sending";
export const FORM_NETWORK =
  "That didn't go through because the connection dropped. Your answers are still here.";
export const FORM_YOUR_NAME = "Add your name, so we know who to ask for.";
export const FORM_EMAIL =
  "That email looks incomplete. It needs an @ and a domain, like name@gmail.com.";
/** One connection sent all a day takes (a school shares one): `email` is where to write instead. */
export const formMany = (email: string) =>
  `We can't take more requests from your connection today. Your answers are still here. Try again tomorrow, or write to ${email}.`;
/** Our side failed: `email` is where to write instead (offer.ts, CONTACT). */
export const formServer = (email: string) =>
  `That didn't go through on our side. Your answers are still here. Try again in a minute, or write to ${email}.`;
