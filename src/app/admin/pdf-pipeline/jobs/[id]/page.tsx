// ============================================================
// /admin/pdf-pipeline/jobs/[id] — live progress for a single PDF
// processing job. The page is a thin server wrapper; the live
// updates happen in JobDetailClient (polls every 3 seconds).
// ============================================================

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WbPage } from "@/components/admin/workbench";
import { selectPdfJob } from "@/lib/supabase/queries/pdf-jobs";
import JobDetailClient from "./JobDetailClient";
import { adminPage } from "@/lib/admin/portal/guard";

export const metadata: Metadata = { title: "PDF job" };
export const dynamic = "force-dynamic";

export default async function PdfJobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  const job = await selectPdfJob(id);
  if (!job) notFound();

  return (
    <WbPage
      title={job.source_pdf}
      summary="What the old importer did with this file, step by step."
      actions={
        <Link className="wb-btn" href="/admin/pdf-pipeline/jobs">
          All runs
        </Link>
      }
    >
      <JobDetailClient initialJob={job} />
    </WbPage>
  );
}
