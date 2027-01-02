"use server";

// A tutor's chats with the parents of their students (founder, 2026-12-30). Who may open one is decided in
// src/lib/tutor-parent/server.ts. The parent's chat with Karman support is never read here.
import { TOO_FAST, type TutorParentLine } from "@/lib/tutor-parent/model";
import { chatOf, tutorSays } from "@/lib/tutor-parent/schemas";
import { tutorOpens, tutorSettles, tutorWrites } from "@/lib/tutor-parent/server";
import { tutorCaller, tutorWriter } from "@/lib/tutor-portal/access";
import { chatNews, type ChatNews } from "@/lib/tutor-portal/chat-news";
import type { Done } from "./actions";

const NOT_YOURS = "This parent's student isn't one of yours.";
const AGAIN = "That didn't send. Try again in a minute.";

export async function actionParentChat(
  input: unknown
): Promise<Done<{ lines: TutorParentLine[]; waiting: string | null }>> {
  const parsed = chatOf.safeParse(input);
  if (!parsed.success) return { ok: false, error: NOT_YOURS };
  const caller = await tutorCaller();
  if (!caller || caller.kind !== "staff") return { ok: false, error: NOT_YOURS };
  try {
    const value = await tutorOpens(caller.userId, parsed.data, { look: caller.readOnly });
    return value ? { ok: true, value } : { ok: false, error: NOT_YOURS };
  } catch (e) {
    console.error("[tutor] a parent's chat could not be read:", e);
    return { ok: false, error: "This chat didn't load. Try again." };
  }
}

/** What is new in the tutor's chats, or null when it could not be read: what is on the page stays. */
export async function actionChatNews(): Promise<ChatNews | null> {
  try {
    const caller = await tutorCaller();
    return caller?.kind === "staff" ? await chatNews(caller) : null;
  } catch (e) {
    console.error("[tutor] what is new in the chats could not be read:", e);
    return null;
  }
}

export async function actionWriteParent(input: unknown): Promise<Done> {
  const parsed = tutorSays.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the message." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (caller.kind !== "staff") return { ok: false, error: NOT_YOURS };
  try {
    const { body, ...chat } = parsed.data;
    const sent = await tutorWrites(caller.userId, chat, body);
    if (sent === "sent") return { ok: true, value: undefined };
    return { ok: false, error: sent === "too_fast" ? TOO_FAST : NOT_YOURS };
  } catch (e) {
    console.error("[tutor] a message to a parent could not be saved:", e);
    return { ok: false, error: AGAIN };
  }
}

/** The parent's last messages need no answer: they leave Today. */
export async function actionSettleParent(input: unknown): Promise<Done> {
  const parsed = chatOf.safeParse(input);
  if (!parsed.success) return { ok: false, error: NOT_YOURS };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  try {
    return caller.kind === "staff" && (await tutorSettles(caller.userId, parsed.data))
      ? { ok: true, value: undefined }
      : { ok: false, error: NOT_YOURS };
  } catch (e) {
    console.error("[tutor] a parent's chat could not be settled:", e);
    return { ok: false, error: "That didn't save. Try again." };
  }
}
