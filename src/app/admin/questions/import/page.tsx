// Reviewed import tools and the retained legacy CSV adapter.

import type { Metadata } from "next";
import Link from "next/link";
import { WbPage } from "@/components/admin/workbench";
import BankImportClient from "./BankImportClient";
import PdfPipelineUploadClient from "./PdfPipelineUploadClient";
import { adminPage } from "@/lib/admin/portal/guard";

export const metadata: Metadata = { title: "Question import" };

export default async function QuestionImportPage() {
  await adminPage();
  return (
    <WbPage
      title="Question import"
      summary={
        <>
          Bring in questions from a file. Flagged ones wait for a yes on{" "}
          <Link href="/admin/questions/review">the review page</Link>.
        </>
      }
    >
      <PdfPipelineUploadClient />
      <BankImportClient />
    </WbPage>
  );
}
