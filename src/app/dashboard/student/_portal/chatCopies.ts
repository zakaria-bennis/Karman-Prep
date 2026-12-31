// The messages sent from this page beside the server's own copies of them, so each is shown once, and one
// that did not get through is never hidden by another with the same words.
//   A copy is looked for only while it is not known whether a message got through (it is on its way, or its
//   answer was lost), or for one the check stopped, whose copy the server keeps as stopped. Never for one that
//   was refused, or whose photo did not upload. One copy stands for one message.
import type { Msg } from "./chatStore";

type Sent = {
  /** As it is to be shown should it have to come back. */
  msg: Msg;
  /** The messages in the chat when it was sent; null when the chat had not been read. A copy is told by not
   *  being among them: never by its time, since the device's clock may be wrong. */
  held: ReadonlySet<string> | null;
  /** here: nothing of it has gone to the chat yet. asked: gone, and no answer (yet). */
  is: "here" | "asked" | "stopped" | "refused" | "arrived";
};
const sent = new Map<string, Sent>();
/** The server's messages taken for the copy of one sent here, by the server's id. */
const taken = new Map<string, { by: string; stopped: boolean }>();

const isCopy = (kept: Msg, here: Msg): boolean => {
  const mine = sent.get(here.id);
  if (!mine || kept.from !== "me" || sent.has(kept.id)) return false;
  if (mine.is !== "asked" && !(mine.is === "stopped" && kept.state === "blocked")) return false;
  const by = taken.get(kept.id)?.by;
  return (
    (by === undefined || by === here.id) &&
    (kept.text ?? "") === (here.text ?? "") &&
    !kept.photo === !here.photo &&
    // sent before the chat had been read: only the time is left to go by
    (mine.held ? !mine.held.has(kept.id) : kept.at > here.at - 2000)
  );
};

/** What was typed here and the server does not hold (still going, or stopped) stays on the page, right after
 *  the messages that were there when it was sent. */
export const withLocal = (fresh: Msg[], old: Msg[] | undefined): Msg[] => {
  const local = (old ?? []).filter(
    (m) =>
      (m.state === "sending" || m.state === "blocked") && !fresh.some((kept) => kept.id === m.id)
  );
  const gone = new Set<string>();
  // a new copy is first of all the one still on its way, then an older one whose answer was lost
  for (const state of ["sending", "blocked"])
    for (const m of local) {
      const copy = m.state === state && fresh.find((kept) => isCopy(kept, m));
      if (!copy) continue;
      taken.set(copy.id, { by: m.id, stopped: copy.state === "blocked" });
      gone.add(m.id);
    }
  const out = [...fresh];
  for (const m of local) {
    if (gone.has(m.id)) continue;
    const held = sent.get(m.id)?.held;
    const last = held ? out.findLastIndex((x) => held.has(x.id)) : -1;
    out.splice(last < 0 ? out.length : last + 1, 0, m);
  }
  return out;
};

/** Follows one message sent from here. `before`: what the chat held then, null when it had not been read. */
export function follow(msg: Msg, before: Msg[] | null) {
  const mine: Sent = {
    msg,
    held: before && new Set([...before.map((m) => m.id), msg.id]),
    is: "here",
  };
  sent.set(msg.id, mine);
  /** Lets go of what was taken for its copy; true when there was one. */
  const letGo = (keep: (copy: { stopped: boolean }) => boolean = () => false) => {
    let had = false;
    for (const [id, copy] of taken)
      if (copy.by === msg.id && !keep(copy)) had = taken.delete(id) || had;
    return had;
  };
  return {
    /** It goes to the chat now. */
    asked: () => void (mine.is = "asked"),
    /** No answer came back, so it may have arrived. */
    lost: (as: Msg) => void (mine.msg = as),
    /** Karman did not take it. Gives it back when it had been hidden behind another's copy. */
    refused: (as: Msg, stopped = false): Msg | null => {
      mine.is = stopped ? "stopped" : "refused";
      return letGo((copy) => stopped && copy.stopped) ? as : null;
    },
    /** The server holds it under `id`. Gives back another of ours that had been taken for this one. */
    arrived: (id: string | undefined): Msg | null => {
      mine.is = "arrived";
      letGo();
      if (!id) return null;
      const other = sent.get(taken.get(id)?.by ?? "");
      taken.set(id, { by: msg.id, stopped: false });
      // one that was there before this was sent is the other's own
      const wrong = other && other.is !== "arrived" && !mine.held?.has(id);
      return wrong ? other.msg : null;
    },
  };
}
