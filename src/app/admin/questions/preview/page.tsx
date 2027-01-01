// ============================================================
// /admin/questions/preview — Browse every question in the bank
// rendered identically to the live student quiz screen, with the
// same passage / split-view / explanation-toggle behavior. Pure
// preview — no quiz mechanics, no DB writes, no progress tracking.
// A page of the bank is read at a time; the count is of all of it.
// ============================================================

import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Archive } from "lucide-react";
import { redirect } from "next/navigation";
import { safeAuth } from "@/lib/auth/dev-auth";
import { requireRole } from "@/lib/supabase/queries/admin";
import { selectSourceLineageForQuestions } from "@/lib/supabase/queries/quiz/source-lineage";
import { sourcePdfList, type SourcePdfRow } from "@/lib/supabase/queries/quiz/source-pdfs";
import {
  selectQuestionPage,
  skillNames,
  type QuestionPage,
} from "@/lib/supabase/queries/quiz/question-pages";
import { wasRejected } from "@/lib/supabase/queries/quiz/rejected";
import { NONE, listHref, readList, type QuestionList } from "@/lib/admin/question-list";
import SourcePdfFilter from "@/components/admin/SourcePdfFilter";
import { NotLoaded } from "../NotLoaded";
import { Pager } from "../Pager";
import PreviewClient from "./PreviewClient";
import type { PreviewQuestionWithLineage } from "./types";
import { adminPage } from "@/lib/admin/portal/guard";

export const metadata: Metadata = { title: "Question preview" };
export const dynamic = "force-dynamic";

interface PageProps {
  // The filters and the page (src/lib/admin/question-list.ts).
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminQuestionPreviewPage({ searchParams }: PageProps) {
  await adminPage();
  const { userId } = await safeAuth();
  if (!userId) redirect("/sign-in");
  const isAdmin = await requireRole(userId, ["admin"]);
  if (!isAdmin) redirect("/");

  const list = readList(await searchParams);
  let found: QuestionPage;
  let lineageByQuestionId: Awaited<ReturnType<typeof selectSourceLineageForQuestions>>;
  let sourcePdfs: SourcePdfRow[];
  let skills: Map<string, string>;
  let rejected = false;
  try {
    [found, sourcePdfs] = await Promise.all([
      selectQuestionPage(list),
      // Source-PDF dropdown options. Include archived counts so admins
      // can see at a glance which PDFs have legacy content.
      sourcePdfList(),
    ]);
    if (list.id && !found.total) rejected = await wasRejected(list.id);
    const ids = found.rows.map((q) => q.id);
    [lineageByQuestionId, skills] = await Promise.all([
      selectSourceLineageForQuestions(ids),
      skillNames(ids),
    ]);
  } catch (err) {
    console.error("[admin preview] questions did not load", err);
    return <NotLoaded />;
  }
  const { total, pages, page, from } = found;
  const at: QuestionList = { ...list, page };
  const questionsWithLineage: PreviewQuestionWithLineage[] = found.rows.map((q) => ({
    ...q,
    skill: skills.get(q.id) ?? null,
    sourceLineage: lineageByQuestionId[q.id] ?? null,
  }));
  const archivedOnly = list.archive === "only";
  const includeArchived = list.archive === "with";
  const filtered = !!(list.subject || list.status || list.domain || list.figure);

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col">
      <div className="px-5 pb-3 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-[color:var(--ink)]">
              {archivedOnly ? (
                <>
                  <Archive className="h-5 w-5 text-[color:var(--warn)]" /> Archived questions
                </>
              ) : (
                <>
                  <Eye className="h-5 w-5 text-[color:var(--accent-text)]" /> Question preview
                </>
              )}
            </h1>
            <p className="mt-0.5 text-xs text-[color:var(--mute)]">
              {total.toLocaleString("en-US")} question{total === 1 ? "" : "s"}
              {list.id ? (
                " with that ID"
              ) : list.source_pdf === NONE ? (
                " with no file"
              ) : list.source_pdf ? (
                <>
                  {" "}
                  from <span className="font-mono text-[color:var(--ink)]">{list.source_pdf}</span>
                </>
              ) : archivedOnly ? (
                " archived (hidden from students)"
              ) : filtered ? (
                " match these filters"
              ) : (
                `, flagged ones too, ${includeArchived ? "and the archived" : "without the archived"}`
              )}
              {includeArchived && (!!list.source_pdf || filtered) && !list.id && (
                <>
                  {" · "}
                  <span className="text-[color:var(--warn)]">including archived</span>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/questions/preview/rapid"
              className="inline-flex items-center gap-1.5 rounded-md border border-[color:var(--line)] bg-[color:var(--card)] px-3 py-1.5 text-xs font-semibold text-[color:var(--ink)] hover:border-[color:var(--line)] active:border-[color:var(--line)]"
            >
              Rapid student view
            </Link>
            <SourcePdfFilter sources={sourcePdfs} />
            <Link
              href={listHref("/admin/questions/preview", {
                ...list,
                id: undefined,
                archive: includeArchived || archivedOnly ? undefined : "with",
                page: 1,
              })}
              className="inline-flex items-center gap-1.5 rounded-md border border-[color:var(--line)] bg-[color:var(--card)] px-3 py-1.5 text-xs font-semibold text-[color:var(--ink)] hover:border-[color:var(--line)] active:border-[color:var(--line)]"
            >
              <Archive className="h-3.5 w-3.5" />
              {archivedOnly
                ? "Back to all questions"
                : includeArchived
                  ? "Hide archived"
                  : "Show archived"}
            </Link>
          </div>
        </div>
      </div>
      <div className="px-5">
        <Pager
          page={page}
          pages={pages}
          total={total}
          href={(to) => listHref("/admin/questions/preview", { ...list, page: to })}
        />
      </div>
      <PreviewClient
        initial={questionsWithLineage}
        rejected={rejected}
        list={at}
        total={total}
        pages={pages}
        from={from}
        files={sourcePdfs.map((f) => f.source_pdf).sort()}
      />
    </div>
  );
}
