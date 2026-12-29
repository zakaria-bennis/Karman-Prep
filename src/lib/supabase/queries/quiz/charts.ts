// ============================================================
// Selectors for the chart-review queue (/admin/questions/chart-review).
//
// "Pending chart review" = a question where the extractor wrote
// figure_chart_data BUT figure_kind is still 'image' (i.e.
// confidence was below the auto-publish threshold of 0.8). The
// admin reviews each one side-by-side and decides: approve / edit
// / reject.
//
// "Live charts" = figure_kind='chart'. Already showing the SVG to
// students; surface separately so the admin can spot-check + roll
// back a published mistake.
// ============================================================

import { pageAt } from "@/lib/admin/question-list";
import { createAdminClient } from "@/lib/supabase/server";
import type { ChartFigure } from "@/types/chart";

export interface ChartReviewRow {
  question_id: string;
  source_pdf: string | null;
  source_page: number | null;
  subject: string;
  domain: string | null;
  question_text: string;
  image_url: string | null;
  image_alt: string | null;
  /** The AI's extracted chart data. */
  chart_data: ChartFigure;
  /** Where the admin lands when they click into the question. */
  inspect_href: string;
  /** Set when figure_kind='chart' (already live to students). */
  is_live: boolean;
}

export type ChartTab = "pending" | "live";

/** A page of the list, and the true count of it. */
export interface ChartReviewPage {
  rows: ChartReviewRow[];
  total: number;
  page: number;
  pages: number;
}

/** The part of a query a tab needs. */
interface Narrow {
  eq(column: string, value: string): Narrow;
  neq(column: string, value: string): Narrow;
  not(column: string, operator: string, value: null): Narrow;
}

/** Pending: data is there, but the kind is not promoted to 'chart' yet. Live: it is. */
function narrow<Q>(query: Q, tab: ChartTab): Q {
  const q = (query as unknown as Narrow).not("figure_chart_data", "is", null);
  return (tab === "live"
    ? q.eq("figure_kind", "chart")
    : q.neq("figure_kind", "chart")) as unknown as Q;
}

/** One page of a tab, by source_pdf then source_page, so the admin can review a test pack top-to-bottom. */
export async function selectChartReviewPage(
  tab: ChartTab,
  wanted: number
): Promise<ChartReviewPage> {
  const total = await countChartReviews(tab);
  const { page, pages, from, to } = pageAt(total, wanted);
  if (total === 0) return { rows: [], total, page, pages };
  const { data, error } = await narrow(
    createAdminClient()
      .from("quiz_questions")
      .select(
        "id, source_pdf, source_page, subject, domain, question_text, image_url, image_alt, figure_chart_data"
      ),
    tab
  )
    .order("source_pdf", { ascending: true, nullsFirst: false })
    .order("source_page", { ascending: true, nullsFirst: false })
    // charts of one page of a file have no order of their own: without this, one could show on two pages
    .order("id", { ascending: true })
    .range(from, to);
  if (error) throw error;
  const rows = (data ?? [])
    .filter((r) => r.figure_chart_data != null)
    .map((r) => ({
      question_id: r.id,
      source_pdf: r.source_pdf,
      source_page: r.source_page,
      subject: r.subject,
      domain: r.domain,
      question_text: r.question_text,
      image_url: r.image_url,
      image_alt: r.image_alt,
      chart_data: r.figure_chart_data as unknown as ChartFigure,
      inspect_href: `/admin/questions/inspect/${r.id}`,
      is_live: tab === "live",
    }));
  return { rows, total, page, pages };
}

/** How many a tab holds, without reading any. */
export async function countChartReviews(tab: ChartTab): Promise<number> {
  const { count, error } = await narrow(
    createAdminClient().from("quiz_questions").select("id", { count: "exact", head: true }),
    tab
  );
  if (error) throw error;
  return count ?? 0;
}
