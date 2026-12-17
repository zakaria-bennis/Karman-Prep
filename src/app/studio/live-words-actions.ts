"use server";

// Live words (founder, 2026-12-17): the Page Studio's "Put live" and "Undo" buttons. A word note
// on a marketing page goes live for every visitor without a deploy, within the locks in
// src/lib/live-words/slots.ts; every refusal is one plain sentence. The screen is built on
// claude/page-studio; this is the logic behind its buttons, by this contract only:
//   putWordsLive(noteId, seen) -> { status: "ok", overrideId } | locked(reason) | out_of_date(reason)
//                               seen: the old and new words the presser saw; if the note has changed
//                               since, it is refused ("Sara changed these words. Read them again.")
//   undoWords(overrideId)    -> the same shape
// Who may press them: the founder (an admin) always; helpers (a live Page Studio invite), on their
// own notes and changes only, while "Who can put words live"
// says "Helpers too" (setWhoCanPutWordsLive, admin only).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { MARKED_COPY, WRITTEN_COPY } from "@/lib/marketing/site-copy";
import {
  pagesShowing,
  planPutLive,
  staleChanges,
  type LiveWordsResult,
} from "@/lib/live-words/decide";
import { forgetLiveWords } from "@/lib/live-words/load";
import { helperLock } from "@/lib/live-words/slots";
import {
  changeAuthor,
  markOutOfDate,
  pageOfChange,
  putLive,
  readLiveChanges,
  readWordsNote,
  saveWhoCanPutLive,
  undoLive,
  whoCanPutLive,
  wordsCaller,
  type WhoCanPutLive,
} from "@/lib/live-words/store";

const idSchema = z.string().uuid();
/** The words on the presser's screen when they pressed Put live. */
const seenSchema = z.object({
  oldText: z.string().max(4000),
  newText: z.string().max(4000),
});
const same = (a: string | null, b: string) => (a ?? "").trim() === b.trim();
const locked = (reason: string): LiveWordsResult => ({ status: "locked", reason });
const FAILED = "That didn't go live. Nothing changed on the site. Try again in a moment.";

/** Refresh what Next keeps of the pages that show a section, and this isolate's snapshot. */
function refreshPages(section: number | null) {
  forgetLiveWords();
  for (const path of section === null ? [] : pagesShowing(section)) {
    try {
      revalidatePath(path);
    } catch {
      // nothing is cached for a page drawn on every visit; the snapshot above is what matters
    }
  }
}

export async function putWordsLive(noteId: string, seen: unknown): Promise<LiveWordsResult> {
  const id = idSchema.safeParse(noteId);
  if (!id.success) return locked("That note wasn't found.");
  const saw = seenSchema.safeParse(seen);
  if (!saw.success) return locked("Read the words again, then press Put live.");
  try {
    const caller = await wordsCaller();
    if (!caller.ok) return locked(caller.reason);
    const note = await readWordsNote(id.data);
    if (!note) return locked("That note wasn't found.");
    if (caller.role === "helper" && note.authorId !== caller.userId)
      return locked("You can put live only the words you changed.");
    if (!same(note.oldText, saw.data.oldText) || !same(note.newText, saw.data.newText)) {
      const who = note.authorId === caller.userId ? "You" : note.authorName.trim() || "Someone";
      return locked(`${who} changed these words. Read them again.`);
    }

    const all = await readLiveChanges();
    const stale = staleChanges(all, WRITTEN_COPY);
    await markOutOfDate(stale.map((c) => c.id));
    const live = all.filter((c) => !stale.includes(c));

    const plan = planPutLive(note, live, WRITTEN_COPY, MARKED_COPY, stale);
    if (plan.status !== "go") return plan;
    if (caller.role === "helper") {
      const lock = helperLock(plan.slot, plan.codeText, plan.newText);
      if (lock) return locked(lock);
    }
    const overrideId = await putLive({
      slot: plan.slot,
      newText: plan.newText,
      replacedText: plan.replacedText,
      codeText: plan.codeText,
      noteId: note.id,
      pagePath: note.pagePath,
      authorId: caller.userId,
    });
    refreshPages(plan.slot.section);
    return { status: "ok", overrideId };
  } catch (e) {
    console.error("[live words] put live failed:", e instanceof Error ? e.message : e);
    return locked(FAILED);
  }
}

export async function undoWords(overrideId: string): Promise<LiveWordsResult> {
  const id = idSchema.safeParse(overrideId);
  if (!id.success) return locked("That change wasn't found.");
  try {
    const caller = await wordsCaller();
    if (!caller.ok) return locked(caller.reason);
    if (caller.role === "helper" && (await changeAuthor(id.data)) !== caller.userId)
      return locked("You can undo only the words you put live.");
    const done = await undoLive(id.data, caller.userId);
    if (done === "not_live")
      return {
        status: "out_of_date",
        reason: "That change isn't live any more, so there is nothing to undo.",
      };
    refreshPages(await pageOfChange(id.data));
    return { status: "ok", overrideId: id.data };
  } catch (e) {
    console.error("[live words] undo failed:", e instanceof Error ? e.message : e);
    return locked("That didn't undo. Try again in a moment.");
  }
}

/** "Who can put words live": "Only me" (admin) or "Helpers too". Only an admin reads or sets it. */
export async function readWhoCanPutWordsLive(): Promise<
  { ok: true; value: WhoCanPutLive } | { ok: false; error: string }
> {
  try {
    await requireAdmin();
    return { ok: true, value: await whoCanPutLive() };
  } catch (e) {
    if (e instanceof AdminRequiredError) return { ok: false, error: "Only an admin can see this." };
    return { ok: false, error: "That didn't load. Try again in a moment." };
  }
}

export async function setWhoCanPutWordsLive(
  value: unknown
): Promise<{ ok: true; value: WhoCanPutLive } | { ok: false; error: string }> {
  const v = z.enum(["admin", "helpers"]).safeParse(value);
  if (!v.success) return { ok: false, error: "Pick Only me or Helpers too." };
  try {
    const admin = await requireAdmin();
    await saveWhoCanPutLive(v.data, admin.userId);
    return { ok: true, value: v.data };
  } catch (e) {
    if (e instanceof AdminRequiredError)
      return { ok: false, error: "Only an admin can change who puts words live." };
    console.error("[live words] setting failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't save. Try again in a moment." };
  }
}
