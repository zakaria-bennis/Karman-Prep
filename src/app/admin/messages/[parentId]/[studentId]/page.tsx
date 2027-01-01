// /admin/messages/[parentId]/[studentId]: a parent's chat with Karman support. What they wrote to the tutor
// about a payment stands above it with the messages just before; the answer goes into this chat, and the
// tutor does not see it. The newest message is by
// the reply box; the assistant's draft, when it is on, is already in the box to be edited. Only Send
// posts, and only he presses it.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminPage } from "@/lib/admin/portal/guard";
import { personName, titled } from "@/lib/admin/portal/titles";
import { isAssistantOn, loadDrafts, loadTriage } from "@/lib/message-assistant/server";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { getPlan } from "@/lib/plans/resolve";
import { untypedAdmin } from "@/lib/school/db";
import { supportContext } from "@/lib/tutor-parent/server";
import { familyNames, isLinkedFamily, loadFamilyThread } from "@/lib/parent/messages";
import Conversation from "./Conversation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ parentId: string; studentId: string }>;
}): Promise<Metadata> {
  const p = await params;
  return titled("Conversation", () => personName(p.parentId));
}
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The student's plan by name, or null when it could not be read: a plan is never guessed. */
async function planNameOf(studentId: string): Promise<string | null> {
  try {
    const { data } = await untypedAdmin()
      .from("users")
      .select("clerk_id")
      .eq("id", studentId)
      .maybeSingle<{ clerk_id: string | null }>();
    return data?.clerk_id ? PLAN_NAMES[(await getPlan(data.clerk_id)).planId] : null;
  } catch (e) {
    console.error("[admin/messages] the plan could not be read", e);
    return null;
  }
}

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ parentId: string; studentId: string }>;
}) {
  await adminPage();
  const { parentId, studentId } = await params;
  if (!UUID.test(parentId) || !UUID.test(studentId)) notFound();
  const assistant = isAssistantOn();
  const [linked, thread, names, triage, drafts, asked, plan] = await Promise.all([
    isLinkedFamily(parentId, studentId),
    loadFamilyThread(parentId, studentId),
    familyNames(parentId, studentId),
    loadTriage(),
    loadDrafts(parentId, studentId),
    supportContext(parentId, studentId),
    planNameOf(studentId),
  ]);
  // a parent who wrote and was unlinked since still waits in the list, so it still opens
  if (!linked && !thread.length && !asked) notFound();
  const read = triage.get(`${parentId}:${studentId}`) ?? null;
  return (
    <Conversation
      who={{ parentId, studentId }}
      parent={names.parent}
      student={names.student}
      plan={plan}
      asked={asked}
      messages={thread}
      assistant={assistant}
      linked={linked}
      waits={read?.state === "needs_you"}
      read={assistant && read ? { asking: read.asking, summary: read.summary } : null}
      drafts={drafts.map((d) => ({
        id: d.id,
        text: d.status === "sent" ? (d.sentBody ?? d.draft) : d.draft,
        status: d.status,
        by: d.sentBy,
        edited: d.status === "sent" && d.sentBody !== d.draft,
        asked: d.instruction,
        at: d.createdAt,
      }))}
    />
  );
}
