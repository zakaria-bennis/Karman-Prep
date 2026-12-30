// What PostHog may see. Pure (rules.test.ts). Three switches, all off until the founder sets them, and each is
// read when the site is built:
//   NEXT_PUBLIC_POSTHOG_SITE      the public pages and sign-up
//   NEXT_PUBLIC_POSTHOG_PORTALS   the student, parent, tutor and school portals: only when the founder says so
//   NEXT_PUBLIC_POSTHOG_SCHOOLS   the school portal, and students who come through a school: the same
// and NEXT_PUBLIC_POSTHOG_KEY, without which nothing of it exists. A visitor must have pressed Allow all, and a
// Do Not Track or Global Privacy Control signal still means no. A question is never watched: not in a quiz,
// not in an exam, whatever the switches say.
//
// The rule for what leaves the page is a list of what may, never of what may not.
import { normalizePath, surfaceOf, under } from "@/lib/analytics/shared";

export const POSTHOG = {
  key: process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "",
  /** The United States region (Virginia), where the students are. */
  host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
  site: process.env.NEXT_PUBLIC_POSTHOG_SITE === "on",
  portals: process.env.NEXT_PUBLIC_POSTHOG_PORTALS === "on",
  schools: process.env.NEXT_PUBLIC_POSTHOG_SCHOOLS === "on",
};
export type Switches = Pick<typeof POSTHOG, "key" | "site" | "portals" | "schools">;

export interface Visitor {
  path: string;
  /** The answer in the cookie note. No answer is not a yes. */
  choice: string | null;
  /** Do Not Track or Global Privacy Control. */
  signal: boolean;
  /** A quiz or an exam is on screen. */
  question: boolean;
  /** Came through a school. Null while it is not known, which counts as yes. */
  school: boolean | null;
}

/** May PostHog run on this screen, for this visitor? */
export function mayWatch(on: Switches, v: Visitor): boolean {
  if (!on.key || v.choice !== "yes" || v.signal) return false;
  if (v.question || under(v.path, ["/learn"])) return false;
  const surface = surfaceOf(v.path);
  if (surface === "ours") return false;
  if (surface === "portal" ? !on.portals : !on.site) return false;
  if (v.school !== false || under(v.path, ["/school"])) return on.schools;
  return true;
}

/** Whether to ask who came through a school at all: not while nothing could run. */
export const anyOn = (on: Switches) => !!on.key && (on.site || on.portals);

/** Pages that are the same for everyone: the words of their headings, links and buttons may be seen. */
const SAME_FOR_ALL = [
  "/program",
  "/private-tutoring",
  "/schools",
  "/for-tutors",
  "/pricing",
  "/guarantee",
  "/free-practice-test",
  "/faq",
  "/about",
  "/research",
  "/terms",
  "/privacy",
  "/refunds",
  "/cookies",
];
const PLAIN_WORDS = "h1, h2, h3, nav, a, button, summary";
const NEVER_WORDS = "form, [role='dialog'], [contenteditable], .ph-no-capture";

export function maskText(text: string, element: Element | null | undefined, path: string): string {
  const open =
    (path === "/" || SAME_FOR_ALL.includes(path)) &&
    !!element?.closest(PLAIN_WORDS) &&
    !element.closest(NEVER_WORDS);
  return open ? text : text.replace(/\S/g, "*");
}

/** Attributes that only say how a thing looks. Any other (a label, a description, an address) is blanked. */
const LOOKS =
  /^(class|style|id|type|role|dir|lang|rel|media|hidden|disabled|width|height|xmlns|viewbox|d|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|points|transform|fill(-.+)?|stroke(-.+)?|opacity|offset|stop-.+|clip-path|clip-rule|mask|filter|preserveaspectratio|gradient.+|colspan|rowspan|data-(theme|state|kp-mode|open))$/i;
export function maskAttribute(name: string, value: string, element?: Element): string {
  // a picture set as a background is still a picture
  if (name.toLowerCase() === "style") return value.replace(/url\([^)]*\)/gi, "none");
  if (LOOKS.test(name)) return value;
  // the page's own stylesheets, or the recording has no look at all
  if (name.toLowerCase() === "href" && element?.tagName === "LINK") return value;
  return "";
}

/** Pictures can show a face, a question or handwriting: a gray block stands in for each. */
export const BLOCKED = "img, picture, video, audio, canvas, iframe, object, embed, .ph-no-capture";

/** An address without anything private in it: our own pages by their clean path, another site by its name. */
export function cleanUrl(value: string, origin: string): string {
  try {
    const url = new URL(value, origin);
    return url.origin === origin ? origin + normalizePath(url.pathname) : url.origin;
  } catch {
    return "";
  }
}

const KEPT = new Set([
  "token",
  "distinct_id",
  "$device_id",
  "$session_id",
  "$window_id",
  "$insert_id",
]);
/** What a page is called and what a person sees are ours to know, not PostHog's. */
const DROPPED = new Set(["title", "$el_text", "attr__href", "$ip", "$raw_user_agent"]);

/** Every value of an event: addresses cleaned, emails out, page titles and texts gone. */
export function cleanProps(value: unknown, origin: string, key = ""): unknown {
  if (typeof value === "string") {
    if (KEPT.has(key)) return value;
    if (/^https?:\/\//i.test(value) || value.startsWith("/")) return cleanUrl(value, origin);
    return value.replace(/[^\s@]+@[^\s@]+/g, "[email]").slice(0, 1000);
  }
  if (Array.isArray(value)) return value.map((v) => cleanProps(v, origin));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => !DROPPED.has(k))
        .map(([k, v]) => [k, cleanProps(v, origin, k)])
    );
  return value;
}

interface Problem {
  value?: unknown;
}
/** An error's own words can quote anything: only what kind it was and where in the code it happened leave. */
export function cleanEvent<T extends { event: string; properties: Record<string, unknown> }>(
  e: T,
  origin: string
): T {
  // a piece of a recording: hidden while it was made (maskText, maskAttribute, BLOCKED), and packed since
  const { $snapshot_data, ...rest } = e.properties;
  const properties = cleanProps(rest, origin) as Record<string, unknown>;
  if (Array.isArray(rest.$exception_list)) {
    properties.$exception_list = (rest.$exception_list as Problem[]).map((x) => ({
      ...x,
      value: "",
    }));
    delete properties.$exception_values;
    delete properties.$exception_message;
  }
  if ($snapshot_data !== undefined) properties.$snapshot_data = $snapshot_data;
  return { ...e, properties };
}
