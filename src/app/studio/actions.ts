"use server";

// Page Studio actions (/studio). Every one passes the gate in ./run.ts first: an admin or an invited
// helper for the helper screen's own steps (save a note, take it back, answer Claude, view the portals
// as a sample account), an admin only for everything else. A helper only ever reads and changes their
// own notes. Notes and word changes land only in the studio's own tables: the live site changes only
// when Claude's pull request is merged by the founder.
import {
  clearViewAs,
  readViewAs,
  recordViewAs,
  setViewAs,
  type ViewAsRole,
} from "@/lib/admin/impersonation-cookies";
import type { StudioUser } from "@/lib/page-studio/access";
import { digest } from "@/lib/page-studio/digest";
import {
  HELPER_NOTES_PER_DAY,
  clientKeySchema,
  founderStatusSchema,
  markSchema,
  newNoteSchema,
  noteIdSchema,
  putNoteSchema,
  replySchema,
  sendNotesSchema,
  updateNoteSchema,
  viewAsSchema,
  type NoteStatus,
} from "@/lib/page-studio/schemas";
import {
  DuplicateNote,
  accountName,
  isSampleAccount,
  linkedToRealAccount,
  notesSince,
  addMessage,
  deleteNote,
  insertNote,
  listMarks,
  listNotes,
  noteById,
  noteOwner,
  noteStatus,
  patchNotes,
  setMark,
} from "@/lib/page-studio/store";
import type { PageMark, StudioNote } from "@/lib/page-studio/types";
import { Refusal, bad, run, runAdmin, type Result } from "./run";

/** A note its writer may still change: Claude hasn't started on it. */
const EDITABLE: NoteStatus[] = ["draft", "sent", "question"];

/** Everything the studio shows: notes (not dropped) and page marks. A helper sees their own notes. */
export async function actionStudioState(): Promise<
  Result<{ notes: StudioNote[]; marks: Record<string, PageMark> }>
> {
  return run("state", async (user) => {
    if (user.kind === "helper")
      return { notes: await listNotes({ authorId: user.userId }), marks: {} };
    const [notes, marks] = await Promise.all([listNotes(), listMarks()]);
    return { notes, marks };
  });
}

/** The detailed view's save: a draft the founder sends later. */
export async function actionSaveNote(input: unknown): Promise<Result<{ note: StudioNote }>> {
  const parsed = newNoteSchema.safeParse(input);
  if (!parsed.success)
    return bad(parsed.error.issues[0]?.message ?? "Check the note and try again.");
  const n = parsed.data;
  return runAdmin("save note", async (admin) => {
    const note = await insertNote({
      author_id: admin.userId,
      author_name: admin.name,
      ...noteRow(n),
    });
    return { note };
  });
}

function noteRow(n: {
  pageKey: string;
  pagePath: string;
  persona: string;
  viewport: string;
  kind: "copy" | "comment";
  category: string;
  selector: string;
  elementLabel: string;
  elementText: string;
  elementHtml: string;
  oldText: string | null;
  newText: string | null;
  body: string;
}) {
  return {
    page_key: n.pageKey,
    page_path: n.pagePath,
    persona: n.persona,
    viewport: n.viewport,
    kind: n.kind,
    category: n.kind === "copy" ? "copy" : n.category,
    selector: n.selector,
    element_label: n.elementLabel,
    element_text: n.elementText,
    element_html: n.elementHtml,
    old_text: n.oldText,
    new_text: n.newText,
    body: n.body,
  };
}

/** The helper screen's save: a note's latest words under the browser's key. The first save makes
 *  the note and hands it to Claude at once (no Send step); later saves change it while Claude hasn't
 *  started. Saving the same thing twice is harmless. */
export async function actionPutNote(input: unknown): Promise<Result<{ note: StudioNote }>> {
  const parsed = putNoteSchema.safeParse(input);
  if (!parsed.success)
    return bad(parsed.error.issues[0]?.message ?? "Check the note and try again.");
  const n = parsed.data;
  return run("put note", async (user) => {
    const change = async (): Promise<{ note: StudioNote } | null> => {
      const was = await noteOwner({ clientKey: n.clientKey });
      if (!was) return null;
      if (was.authorId !== user.userId) throw new Refusal("That note isn't yours to change.");
      if (!EDITABLE.includes(was.status))
        throw new Refusal("Claude has already started on this one, so it stays as it is.");
      await patchNotes(
        [was.id],
        {
          body: n.body,
          new_text: n.newText,
          category: n.kind === "copy" ? "copy" : n.category,
        },
        EDITABLE
      );
      const note = await noteById(was.id);
      if (!note) throw new Error("note vanished after saving");
      return { note };
    };
    const changed = await change();
    if (changed) return changed;
    if (user.kind === "helper") {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      if ((await notesSince(user.userId, since)) >= HELPER_NOTES_PER_DAY)
        throw new Refusal(
          `That's ${HELPER_NOTES_PER_DAY} notes in a day, the most for now. Your notes so far are saved, and you can add more tomorrow.`
        );
    }
    try {
      const note = await insertNote({
        author_id: user.userId,
        author_name: user.name,
        client_key: n.clientKey,
        status: "sent",
        sent_at: new Date().toISOString(),
        ...noteRow(n),
      });
      return { note };
    } catch (e) {
      // the same save arrived twice at once: the other one made it, so change that one
      if (e instanceof DuplicateNote) {
        const again = await change();
        if (again) return again;
      }
      throw e;
    }
  });
}

/** Takes one of your own notes back (undo). Gone if Claude hasn't started; otherwise dropped, so
 *  Claude's record of it stays. Taking back a note that is already gone is fine. */
export async function actionRemoveNote(input: unknown): Promise<Result<{ removed: boolean }>> {
  const parsed = clientKeySchema.safeParse(input);
  if (!parsed.success) return bad("Try that again.");
  return run("remove note", async (user) => {
    const was = await noteOwner({ clientKey: parsed.data.clientKey });
    if (!was) return { removed: true };
    if (was.authorId !== user.userId) throw new Refusal("That note isn't yours to take back.");
    if (was.status === "draft" || was.status === "sent") await deleteNote(was.id);
    else await patchNotes([was.id], { status: "dismissed" });
    return { removed: true };
  });
}

/** Change a note's words or kind while Claude hasn't started on it. */
export async function actionUpdateNote(input: unknown): Promise<Result<{ updated: boolean }>> {
  const parsed = updateNoteSchema.safeParse(input);
  if (!parsed.success) return bad("Check the note and try again.");
  const { id, body, newText, category } = parsed.data;
  return runAdmin("update note", async () => {
    const patch: Record<string, unknown> = {};
    if (body !== undefined) patch.body = body;
    if (newText !== undefined) patch.new_text = newText;
    if (category !== undefined) patch.category = category;
    const done = await patchNotes([id], patch, EDITABLE);
    return { updated: done.length > 0 };
  });
}

/** A draft is deleted; a note Claude has seen is dropped instead, so the record stays. */
export async function actionDeleteNote(input: unknown): Promise<Result<{ deleted: boolean }>> {
  const parsed = noteIdSchema.safeParse(input);
  if (!parsed.success) return bad("Try that again.");
  return runAdmin("delete note", async () => {
    const status = await noteStatus(parsed.data.id);
    if (status === "draft") await deleteNote(parsed.data.id);
    else await patchNotes([parsed.data.id], { status: "dismissed" });
    return { deleted: true };
  });
}

/** Send drafts to Claude. Returns the brief, for the copy button. */
export async function actionSendNotes(
  input: unknown
): Promise<Result<{ sent: number; brief: string }>> {
  const parsed = sendNotesSchema.safeParse(input);
  if (!parsed.success) return bad("Try that again.");
  return runAdmin("send notes", async () => {
    const drafts = await listNotes({ statuses: ["draft"], ids: parsed.data.ids });
    const ids = drafts.map((n) => n.id);
    if (ids.length)
      await patchNotes(ids, { status: "sent", sent_at: new Date().toISOString() }, ["draft"]);
    const open = await listNotes({ statuses: ["sent", "question", "working"] });
    return { sent: ids.length, brief: digest(open) };
  });
}

/** The brief of every open note (not sent yet included), to paste into a chat with Claude. */
export async function actionBrief(): Promise<Result<{ brief: string }>> {
  return runAdmin("brief", async () => ({
    brief: digest(await listNotes({ statuses: ["draft", "sent", "question", "working"] })),
  }));
}

/** An answer to Claude's question; the note goes back to Claude. A helper answers on their own
 *  notes only. */
export async function actionReply(input: unknown): Promise<Result<{ replied: boolean }>> {
  const parsed = replySchema.safeParse(input);
  if (!parsed.success) return bad("Write your answer first.");
  return run("reply", async (user) => {
    if (user.kind === "helper") {
      const was = await noteOwner({ id: parsed.data.id });
      if (!was || was.authorId !== user.userId)
        throw new Refusal("That note isn't yours to answer.");
    }
    await addMessage(
      parsed.data.id,
      user.kind === "helper" ? "helper" : "founder",
      parsed.data.body
    );
    await patchNotes([parsed.data.id], { status: "sent" }, ["question"]);
    return { replied: true };
  });
}

export async function actionSetNoteStatus(input: unknown): Promise<Result<{ updated: boolean }>> {
  const parsed = founderStatusSchema.safeParse(input);
  if (!parsed.success) return bad("Try that again.");
  return runAdmin("note status", async () => {
    const patch: Record<string, unknown> = { status: parsed.data.status };
    if (parsed.data.status === "sent") patch.sent_at = new Date().toISOString();
    const done = await patchNotes([parsed.data.id], patch);
    return { updated: done.length > 0 };
  });
}

export async function actionMarkPage(input: unknown): Promise<Result<{ mark: PageMark | null }>> {
  const parsed = markSchema.safeParse(input);
  if (!parsed.success) return bad("Try that again.");
  return runAdmin("mark page", async () => {
    await setMark(parsed.data.pageKey, parsed.data.mark);
    return { mark: parsed.data.mark };
  });
}

/** Who the frame shows the site as: yourself, a role, or one sample account (never an admin). A
 *  helper may only pick a sample account, or go back to themselves. */
export async function actionViewAs(
  input: unknown
): Promise<Result<{ role: string | null; name: string | null }>> {
  const parsed = viewAsSchema.safeParse(input);
  if (!parsed.success) return bad("Pick someone to view as.");
  const v = parsed.data;
  return run("view as", async (user: StudioUser) => {
    // every start and stop is recorded (admin_view_as_log), as with the admin console's View as
    const started = (target: { userId?: string | null; role: string }) =>
      recordViewAs(user.clerkId, "start", target).then((ok) => {
        if (!ok)
          throw new Refusal("Viewing as someone could not be recorded, so it did not start.");
      });
    if (v.mode === "self") {
      const now = await readViewAs();
      if (now) await recordViewAs(user.clerkId, "stop", now);
      await clearViewAs();
      return { role: null, name: null };
    }
    if (v.mode === "role") {
      if (user.kind === "helper") throw new Refusal("Pick one of the sample people instead.");
      await started({ role: v.role });
      await setViewAs(v.role, null, "studio");
      return { role: v.role, name: null };
    }
    const who = await accountName(v.userId);
    if (!who) throw new Refusal("That account wasn't found.");
    if (who.role === "admin") throw new Refusal("The studio can't view the site as another admin.");
    // checked here, not only in the list: the studio views as the fixed sample accounts only
    if (!isSampleAccount(who.clerkId))
      throw new Refusal("The studio views the site only as the sample accounts.");
    // a sample tutor or parent linked to a real student would show that student
    if (await linkedToRealAccount(v.userId))
      throw new Refusal(
        "This sample account is linked to a real person, so the studio can't open it."
      );
    await started({ userId: v.userId, role: who.role });
    await setViewAs(who.role as ViewAsRole, v.userId, "studio");
    return { role: who.role, name: who.name };
  });
}
