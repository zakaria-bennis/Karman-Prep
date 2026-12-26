// What needs the parent, most urgent first: the few lines at the head of Home, each with the page that
// deals with it. Nothing here is news for its own sake: a line shows only while there is something to do or
// to read. Pure.
import { startMissingLine } from "@/lib/guarantee/start-words";
import type { ChildView } from "@/lib/parent/view";
import type { Tone } from "@/components/portal-kit/kit";
import type { Page } from "./nav";

export interface Attention {
  say: string;
  tone: Tone;
  page: Page;
}

type Facts = Pick<
  ChildView,
  "billing" | "thread" | "start" | "promise" | "guaranteed" | "firstName"
>;

/** Two at most: the rest wait on their own pages. */
const MOST = 2;

export function attentionOf(child: Facts): Attention[] {
  const out: Attention[] = [];
  // only the one who pays can put it right
  if (child.billing.status === "past_due" && child.billing.canManage)
    out.push({ say: "The last payment didn't go through", tone: "bad", page: "account" });
  const reply = child.thread.findLast((m) => m.from === "staff" && !m.readAt);
  if (reply)
    out.push({ say: `${reply.authorName ?? "Karman"} wrote back`, tone: "good", page: "chat" });
  if (child.start === "none")
    out.push({ say: startMissingLine(child.firstName), tone: "calm", page: "guarantee" });
  if (child.guaranteed && child.promise)
    for (const state of ["missed", "warn"] as const)
      for (const r of child.promise.requirements)
        // the start's own line already says it
        if (r.state === state && r.say && !(r.key === "baseline" && child.start === "none"))
          out.push({ say: r.say, tone: state === "missed" ? "bad" : "warn", page: "guarantee" });
  return out.slice(0, MOST);
}
