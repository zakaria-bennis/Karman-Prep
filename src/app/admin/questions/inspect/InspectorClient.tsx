"use client";

// ============================================================
// InspectorClient — worklist table with filters + bulk multi-
// select. Each row links to /admin/questions/inspect/[id] for the
// deep view. Filters are URL-synced; multi-select is local state.
//
// Bulk actions:
//   · Resolve all findings on selected rows
//   · Accept selected as live (auto-resolves findings)
//   · Flag selected as needs-review (leaves findings open)
// ============================================================

import { memo, useCallback, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import MathText from "@/components/learn/MathText";
import { useSure } from "@/app/admin/_portal/sure";
import { stemLine } from "@/lib/admin/math-line";
import { CLUSTER_BY_DOMAIN, SAT_DOMAINS, type SATDomain } from "@/lib/question-bank/taxonomy";
import { WbPill, type Tone } from "@/components/admin/workbench";
import {
  actionBulkAcceptQuestions,
  actionBulkFlagQuestions,
  actionBulkResolveFindings,
} from "@/app/admin/inspector-actions";
import type {
  InspectorRow,
  InspectorSummary,
  FindingSeverity,
  FindingSource,
} from "@/lib/supabase/queries/quiz/findings";

interface Props {
  rows: InspectorRow[];
  summary: InspectorSummary;
  filterOptions: {
    source_pdfs: string[];
    categories: string[];
  };
  activeFilters: {
    severity?: FindingSeverity;
    source?: FindingSource;
    category?: string;
    source_pdf?: string;
    domain?: string;
    q?: string;
    include_resolved?: boolean;
  };
}

const SEVERITY_TONE: Record<FindingSeverity, { label: string; tone: Tone }> = {
  BLOCKING: { label: "Blocking", tone: "fail" },
  WARNING: { label: "Warning", tone: "warn" },
  NOTICE: { label: "Notice", tone: "neutral" },
};

const SEVERITY_TABS: Array<{ value: string; label: string }> = [
  { value: "", label: "All severities" },
  { value: "BLOCKING", label: "Blocking only" },
  { value: "WARNING", label: "Warning and up" },
  { value: "NOTICE", label: "Notice only" },
];

export default function InspectorClient({ rows, filterOptions, activeFilters }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const [, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState<"resolving" | "accepting" | "flagging" | null>(null);
  const [bulkFeedback, setBulkFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const visibleIds = rows.map((r) => r.question_id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someVisibleSelected = visibleIds.some((id) => selectedIds.has(id));

  // The same function on every draw, so ticking one row redraws that row alone (InspectorRowView is
  // memoised; launch checklist, "Unnecessary React re-renders removed", 2026-12-10).
  const toggleRow = useCallback((id: string) => {
    setSelectedIds((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  function toggleAllVisible() {
    setSelectedIds((s) => {
      const next = new Set(s);
      if (allVisibleSelected) {
        for (const id of visibleIds) next.delete(id);
      } else {
        for (const id of visibleIds) next.add(id);
      }
      return next;
    });
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  const { sure, sheet } = useSure();
  const some = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "question" : "questions"}`;
  async function bulkResolve() {
    const ids = [...selectedIds];
    const yes = await sure({
      title: `Mark every problem on ${some(ids.length)} as fixed?`,
      yes: "Mark as fixed",
    });
    if (!yes) return;
    setBulkBusy("resolving");
    setBulkFeedback(null);
    startTransition(async () => {
      try {
        const r = await actionBulkResolveFindings({
          questionIds: ids,
          note: "Bulk-resolved via Inspector worklist",
        });
        setBulkFeedback({
          kind: "success",
          message: `Marked ${r.resolved} problem${r.resolved === 1 ? "" : "s"} as fixed on ${ids.length} question${ids.length === 1 ? "" : "s"}.`,
        });
        setSelectedIds(new Set());
        router.refresh();
      } catch (err) {
        console.error(err);
        setBulkFeedback({
          kind: "error",
          message: "That did not go through. Try again.",
        });
      } finally {
        setBulkBusy(null);
      }
    });
  }

  async function bulkAccept() {
    const ids = [...selectedIds];
    const yes = await sure({
      title: `Make ${some(ids.length)} live?`,
      say: `${ids.length === 1 ? "It goes" : "They go"} back in the bank, and every problem found is marked as fixed.`,
      yes: "Make live",
    });
    if (!yes) return;
    setBulkBusy("accepting");
    setBulkFeedback(null);
    startTransition(async () => {
      try {
        const r = await actionBulkAcceptQuestions({ questionIds: ids });
        setBulkFeedback({
          kind: "success",
          message: `${r.accepted} question${r.accepted === 1 ? " is" : "s are"} live. ${r.resolvedFindings} problem${r.resolvedFindings === 1 ? "" : "s"} marked as fixed.`,
        });
        setSelectedIds(new Set());
        router.refresh();
      } catch (err) {
        console.error(err);
        setBulkFeedback({
          kind: "error",
          message: "That did not go through. Try again.",
        });
      } finally {
        setBulkBusy(null);
      }
    });
  }

  async function bulkFlag() {
    const ids = [...selectedIds];
    const them = ids.length === 1 ? "it" : "them";
    const yes = await sure({
      title: `Hold back ${some(ids.length)}?`,
      say: `No student gets ${them} while ${ids.length === 1 ? "it is" : "they are"} held back.`,
      yes: "Hold back",
    });
    if (!yes) return;
    setBulkBusy("flagging");
    setBulkFeedback(null);
    startTransition(async () => {
      try {
        const r = await actionBulkFlagQuestions({ questionIds: ids });
        setBulkFeedback({
          kind: r.held.length === ids.length ? "success" : "error",
          message: r.say,
        });
        setSelectedIds(new Set());
        router.refresh();
      } catch (err) {
        console.error(err);
        setBulkFeedback({
          kind: "error",
          message: "That did not go through. Try again.",
        });
      } finally {
        setBulkBusy(null);
      }
    });
  }

  function setFilter(key: string, value: string | undefined) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    router.push(`/admin/questions/inspect?${next.toString()}`);
  }

  function clearAll() {
    router.push("/admin/questions/inspect");
  }

  const anyFilterActive =
    !!activeFilters.severity ||
    !!activeFilters.source ||
    !!activeFilters.category ||
    !!activeFilters.source_pdf ||
    !!activeFilters.domain ||
    !!activeFilters.q ||
    activeFilters.include_resolved;

  return (
    <>
      {sheet}
      <div className="wb-toolbar">
        <div className="wb-tabs" role="group" aria-label="Severity">
          {SEVERITY_TABS.map((t) => {
            const on = (activeFilters.severity ?? "") === t.value;
            return (
              <button
                key={t.value || "all"}
                type="button"
                className="wb-tab"
                aria-pressed={on}
                aria-current={on ? "page" : undefined}
                onClick={() => setFilter("severity", t.value || undefined)}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <form
          role="search"
          className="wb-search"
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.elements.namedItem("q") as HTMLInputElement | null;
            setFilter("q", input?.value.trim() || undefined);
          }}
        >
          <input
            className="wb-input"
            type="search"
            name="q"
            placeholder="Question text"
            aria-label="Search question text"
            defaultValue={activeFilters.q ?? ""}
          />
          <button className="wb-btn" type="submit">
            Search
          </button>
        </form>
      </div>

      <div
        style={{
          display: "grid",
          gap: 8,
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
        }}
      >
        <FilterSelect
          label="Source"
          value={activeFilters.source ?? ""}
          onChange={(v) => setFilter("source", v)}
          options={[
            { value: "", label: "Every check" },
            { value: "auditor", label: "The rules" },
            { value: "grader", label: "The AI check" },
          ]}
        />
        <FilterSelect
          label="Category"
          value={activeFilters.category ?? ""}
          onChange={(v) => setFilter("category", v)}
          options={[
            { value: "", label: "All categories" },
            ...filterOptions.categories.map((c) => ({ value: c, label: c })),
          ]}
        />
        <FilterSelect
          label="Domain"
          value={activeFilters.domain ?? ""}
          onChange={(v) => setFilter("domain", v)}
          options={[
            { value: "", label: "All domains" },
            ...SAT_DOMAINS.map((d) => ({ value: d, label: CLUSTER_BY_DOMAIN[d] })),
          ]}
        />
        <FilterSelect
          label="Source PDF"
          value={activeFilters.source_pdf ?? ""}
          onChange={(v) => setFilter("source_pdf", v)}
          options={[
            { value: "", label: "All source PDFs" },
            ...filterOptions.source_pdfs.map((p) => ({ value: p, label: p })),
          ]}
        />
      </div>

      <div className="wb-toolbar">
        <label className="wb-note" style={{ display: "inline-flex", gap: 6, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={!!activeFilters.include_resolved}
            onChange={(e) => setFilter("include_resolved", e.target.checked ? "true" : "")}
            style={{ accentColor: "var(--accent)" }}
          />
          Show fixed ones too
        </label>
        {anyFilterActive && (
          <button type="button" className="wb-btn" onClick={clearAll}>
            Clear all filters
          </button>
        )}
      </div>

      {/* Bulk action bar — visible only when at least one row is selected */}
      {selectedIds.size > 0 && (
        <div className="wb-toolbar" role="region" aria-label="Bulk actions">
          <b>{selectedIds.size} selected</b>
          <button
            type="button"
            className="wb-btn"
            onClick={bulkResolve}
            disabled={bulkBusy !== null}
          >
            {bulkBusy === "resolving" ? "Saving…" : "Mark all as fixed"}
          </button>
          <button
            type="button"
            className="wb-btn"
            data-variant="primary"
            onClick={bulkAccept}
            disabled={bulkBusy !== null}
          >
            {bulkBusy === "accepting" ? "Saving…" : "Make live"}
          </button>
          <button type="button" className="wb-btn" onClick={bulkFlag} disabled={bulkBusy !== null}>
            {bulkBusy === "flagging" ? "Saving…" : "Hold back"}
          </button>
          <button type="button" className="wb-btn" onClick={clearSelection}>
            Clear selection
          </button>
        </div>
      )}

      {bulkFeedback && (
        <div
          className="wb-alert"
          data-tone={bulkFeedback.kind === "success" ? "ok" : undefined}
          role={bulkFeedback.kind === "error" ? "alert" : "status"}
          style={{ display: "flex", gap: 8, alignItems: "center" }}
        >
          <span style={{ flex: 1 }}>{bulkFeedback.message}</span>
          <button type="button" className="wb-btn" onClick={() => setBulkFeedback(null)}>
            Dismiss
          </button>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="wb-empty">
          <b>No question matches.</b>
          {anyFilterActive ? (
            <button type="button" className="wb-btn" onClick={clearAll}>
              Clear filters
            </button>
          ) : (
            "No check has found a problem."
          )}
        </div>
      ) : (
        <div className="wb-table-wrap">
          <table className="wb-table">
            <caption className="sr-only">Questions with a problem</caption>
            <thead>
              <tr>
                <th scope="col" style={{ width: 32 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all visible rows"
                    checked={allVisibleSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someVisibleSelected && !allVisibleSelected;
                    }}
                    onChange={toggleAllVisible}
                    style={{ accentColor: "var(--accent)" }}
                  />
                </th>
                <th scope="col">Question</th>
                <th scope="col">Source</th>
                <th scope="col">Domain</th>
                <th scope="col">Problems</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <InspectorRowView
                  key={r.question_id}
                  row={r}
                  selected={selectedIds.has(r.question_id)}
                  onToggle={toggleRow}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** One question's row. Memoised: it draws again only when its own question or tick changes. */
const InspectorRowView = memo(function InspectorRowView({
  row: r,
  selected,
  onToggle,
}: {
  row: InspectorRow;
  selected: boolean;
  onToggle: (id: string) => void;
}) {
  const worst = SEVERITY_TONE[r.worst_severity] ?? SEVERITY_TONE.NOTICE;
  return (
    <tr
      style={
        selected ? { background: "color-mix(in srgb, var(--accent) 6%, transparent)" } : undefined
      }
    >
      <td data-label="Select">
        <input
          type="checkbox"
          aria-label={`Select row ${r.question_id}`}
          checked={selected}
          onChange={() => onToggle(r.question_id)}
          style={{ accentColor: "var(--accent)" }}
        />
      </td>
      <td data-label="Question">
        <span style={{ minWidth: 0, overflowWrap: "anywhere", textAlign: "left" }}>
          <span
            className="line-clamp-2"
            style={{ fontWeight: r.worst_severity === "BLOCKING" ? 600 : 400 }}
          >
            <MathText text={stemLine(r.question_text)} />
          </span>
          <small>
            {r.concept_slug ?? "(no concept)"}
            {r.latest_category ? ` · last: ${r.latest_category}` : ""}
          </small>
        </span>
      </td>
      <td data-label="Source">
        {r.source_pdf ? (
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
            {r.source_pdf}
            <small>p {r.source_page ?? "?"}</small>
          </span>
        ) : (
          <span className="wb-note">unknown</span>
        )}
      </td>
      <td data-label="Domain">{CLUSTER_BY_DOMAIN[r.domain as SATDomain] ?? r.domain ?? "None"}</td>
      <td data-label="Problems">
        <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 4 }}>
          <WbPill tone={worst.tone}>
            {r.total_count} · {worst.label}
          </WbPill>
          {r.blocking_count > 0 && r.worst_severity !== "BLOCKING" && (
            <WbPill tone="fail">{r.blocking_count} blocking</WbPill>
          )}
          {r.warning_count > 0 && r.worst_severity === "BLOCKING" && (
            <WbPill tone="warn">{r.warning_count} warning</WbPill>
          )}
          {r.notice_count > 0 && r.worst_severity !== "NOTICE" && (
            <WbPill tone="neutral">{r.notice_count} notice</WbPill>
          )}
        </span>
      </td>
      <td data-label="Status">
        {r.is_live ? (
          <WbPill tone="ok">live</WbPill>
        ) : (
          <WbPill tone="warn">{r.import_status ?? "draft"}</WbPill>
        )}
      </td>
      <td data-label="">
        <Link href={`/admin/questions/inspect/${r.question_id}`}>Inspect</Link>
      </td>
    </tr>
  );
});

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string | undefined) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="wb-field">
      <span>{label}</span>
      <select
        className="wb-select"
        value={value}
        onChange={(e) => onChange(e.target.value || undefined)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
