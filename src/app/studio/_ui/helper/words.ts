// Plain words for the helper screen: what a picked thing is called, where a note stands, and the
// shape of a note as the screen keeps it.
import type { NoteCategory, NoteStatus, Viewport } from "@/lib/page-studio/schemas";
import type { StudioMessage, StudioNote } from "@/lib/page-studio/types";

/** A note as the helper screen keeps it: the browser's key, and the server's id once saved. */
export interface LocalNote {
  key: string;
  serverId: string | null;
  pageKey: string;
  pagePath: string;
  persona: string;
  viewport: Viewport;
  kind: "copy" | "comment";
  category: NoteCategory;
  selector: string;
  label: string;
  text: string;
  html: string;
  oldText: string | null;
  newText: string | null;
  body: string;
  status: NoteStatus;
  createdAt: string;
  messages: StudioMessage[];
}

export function fromServer(n: StudioNote): LocalNote | null {
  if (!n.clientKey) return null; // made in the detailed view: it lives there
  return {
    key: n.clientKey,
    serverId: n.id,
    pageKey: n.pageKey,
    pagePath: n.pagePath,
    persona: n.persona,
    viewport: (n.viewport as Viewport) ?? "laptop",
    kind: n.kind,
    category: n.category,
    selector: n.selector,
    label: n.elementLabel,
    text: n.elementText,
    html: "",
    oldText: n.oldText,
    newText: n.newText,
    body: n.body,
    status: n.status,
    createdAt: n.createdAt,
    messages: n.messages,
  };
}

/** Word changes by the founder's helpers, newest first, each with who made it. */
export function byOthers(notes: StudioNote[]): { note: LocalNote; by: string }[] {
  return notes
    .flatMap((n) => {
      const note = fromServer({ ...n, clientKey: n.clientKey ?? n.id });
      return note ? [{ note, by: n.authorName.trim() || "A helper" }] : [];
    })
    .reverse();
}

/** What the server is sent for a note (actionPutNote). */
export function toPayload(n: LocalNote) {
  return {
    clientKey: n.key,
    pageKey: n.pageKey,
    pagePath: n.pagePath,
    persona: n.persona,
    viewport: n.viewport,
    kind: n.kind,
    category: n.category,
    selector: n.selector,
    elementLabel: n.label,
    elementText: n.text.slice(0, 4000),
    elementHtml: n.html.slice(0, 4000),
    oldText: n.oldText,
    newText: n.newText,
    body: n.body,
  };
}

/** A note back from the outbox (a save still waiting), so it shows after a reload. */
export function fromPayload(p: Record<string, unknown>): LocalNote | null {
  if (typeof p.clientKey !== "string" || typeof p.pageKey !== "string") return null;
  const s = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : "");
  return {
    key: p.clientKey,
    serverId: null,
    pageKey: p.pageKey,
    pagePath: s("pagePath") || "/",
    persona: s("persona"),
    viewport: (s("viewport") || "laptop") as Viewport,
    kind: p.kind === "copy" ? "copy" : "comment",
    category: (s("category") || "other") as NoteCategory,
    selector: s("selector"),
    label: s("elementLabel"),
    text: s("elementText"),
    html: s("elementHtml"),
    oldText: typeof p.oldText === "string" ? p.oldText : null,
    newText: typeof p.newText === "string" ? p.newText : null,
    body: s("body"),
    status: "sent",
    createdAt: new Date().toISOString(),
    messages: [],
  };
}

/** The bridge (useFrameBridge) reads notes in the server's shape; the key stands in for the id. */
export function forBridge(n: LocalNote): StudioNote {
  return {
    id: n.key,
    createdAt: n.createdAt,
    authorName: "",
    byHelper: true,
    clientKey: n.key,
    pageKey: n.pageKey,
    pagePath: n.pagePath,
    persona: n.persona,
    viewport: n.viewport,
    kind: n.kind,
    category: n.category,
    selector: n.selector,
    elementLabel: n.label,
    elementText: n.text,
    oldText: n.oldText,
    newText: n.newText,
    body: n.body,
    status: n.status,
    prUrl: null,
    sentAt: null,
    messages: n.messages,
  };
}

const THING: Record<string, string> = {
  link: "the link",
  button: "the button",
  image: "the picture",
  drawing: "the drawing",
  field: "the box to type in",
  menu: "the menu",
  heading: "the heading",
  paragraph: "the words",
  "list item": "the line",
  label: "the label",
  "menu bar": "the menu",
  header: "the top of the page",
  footer: "the bottom of the page",
  section: "this part",
  animation: "the moving picture",
  video: "the video",
  card: "the card",
  "side panel": "the side panel",
  form: "the form",
  text: "the words",
  box: "this part",
};

/** `button "Start free"` (dom.ts describe) as "the button “Start free”". */
export function friendly(label: string): string {
  if (!label) return "the whole page";
  const m = label.match(/^([a-z ]+?)(?: "(.*)")?$/);
  if (!m) return label;
  const thing = THING[m[1]] ?? "this part";
  return m[2] ? `${thing} “${m[2]}”` : thing;
}

/** Where a note stands, in her words. */
export function standing(status: NoteStatus, waiting: boolean): string {
  if (waiting) return "Not saved yet";
  switch (status) {
    case "question":
      return "A question for you";
    case "working":
      return "Being worked on";
    case "in_pr":
      return "Ready for Zakaria to approve";
    case "done":
      return "Done";
    case "dismissed":
      return "Set aside";
    default:
      return "Sent to Zakaria";
  }
}

export const CATEGORIES: { id: NoteCategory; label: string }[] = [
  { id: "visual", label: "How it looks" },
  { id: "functional", label: "How it works" },
  { id: "copy", label: "The words" },
  { id: "other", label: "Something else" },
];
