import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { requireRole } from "@/lib/supabase/queries/admin";
import { readList, type Params } from "@/lib/admin/question-list";
import { selectQuestionPage, type QuestionPage } from "@/lib/supabase/queries/quiz/question-pages";
import { NotLoaded } from "../../NotLoaded";
import RapidReviewClient from "./RapidReviewClient";
import { adminPage } from "@/lib/admin/portal/guard";

export const metadata: Metadata = { title: "Rapid question review | Karman" };
export const dynamic = "force-dynamic";

export default async function RapidQuestionReviewPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  await adminPage();
  const { userId } = await safeAuth();
  if (!userId) redirect("/sign-in");
  if (!(await requireRole(userId, ["admin"]))) redirect("/");

  // this screen filters by status only; the full preview holds the rest
  const { status, id, page } = readList(await searchParams);
  const list = { status, id, page };
  let found: QuestionPage;
  try {
    found = await selectQuestionPage(list);
  } catch (err) {
    console.error("[admin rapid preview] questions did not load", err);
    return <NotLoaded />;
  }
  return (
    <RapidReviewClient
      questions={found.rows}
      list={{ ...list, page: found.page }}
      total={found.total}
      pages={found.pages}
      from={found.from}
    />
  );
}
