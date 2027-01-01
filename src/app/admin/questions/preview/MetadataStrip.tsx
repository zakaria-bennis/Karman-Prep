"use client";

import { STATUS_WORD } from "@/lib/admin/question-list";
import { CLUSTER_BY_DOMAIN, labelFromSlug, type SATDomain } from "@/lib/question-bank/taxonomy";
import { cn } from "@/lib/utils";
import type { PreviewQuestionWithLineage } from "./types";

export function MetadataStrip({ question: q }: { question: PreviewQuestionWithLineage }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 break-words border-b border-[color:var(--line)] bg-[color-mix(in_srgb,var(--card)_60%,transparent)] px-5 py-2 font-mono text-[11px] text-[color:var(--mute)]">
      <span className="text-[color:var(--mute)]">ID</span>
      <span className="max-w-[14rem] truncate text-[color:var(--ink)]">{q.id}</span>
      <span className="text-[color:var(--mute)]">From</span>
      <span className="min-w-0 break-all text-[color:var(--ink)]">
        {q.source_pdf ?? "No file"}
        {q.source_page != null && `, page ${q.source_page}`}
      </span>
      <span className="text-[color:var(--mute)]">Skill</span>
      <span className="min-w-0 break-all text-[color:var(--ink)]">
        {q.skill ?? (q.concept_slug ? labelFromSlug(q.concept_slug) : "None")}
      </span>
      <span className="text-[color:var(--mute)]">Domain</span>
      <span className="min-w-0 break-all text-[color:var(--ink)]">
        {CLUSTER_BY_DOMAIN[q.domain as SATDomain] ?? q.domain ?? "None"}
      </span>
      <span className="text-[color:var(--mute)]">Level</span>
      <span className="min-w-0 break-all text-[color:var(--ink)]">
        {q.difficulty_level ?? "None"}
      </span>
      {q.sourceLineage?.signals?.source_assets_processed_at && (
        <>
          <span className="text-[color:var(--mute)]">Pictures</span>
          <span className="min-w-0 break-all text-[color:var(--ink)]">
            {q.sourceLineage.signals.source_assets_processed_status ?? "read"}
          </span>
        </>
      )}
      <span
        className={cn(
          "ml-auto rounded px-1.5 font-bold",
          q.import_status === "needs_review"
            ? "bg-[color-mix(in_srgb,var(--warn)_15%,transparent)] text-[color:var(--warn)]"
            : "bg-[color-mix(in_srgb,var(--good)_15%,transparent)] text-[color:var(--good)]"
        )}
      >
        {STATUS_WORD[q.import_status ?? "ok"]}
      </span>
    </div>
  );
}
