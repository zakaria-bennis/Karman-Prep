"use client";

// ============================================================
// PreviewToolbar — top bar of the preview shell.
//
// Layout:  [ filters ───────────────── ] [ device frame ]  [ N of M ‹ › ]
//
// Filters: subject · status · PDF · domain · has-figure
//   "has-figure" was added in phase 2 — earlier filter set didn't
//   have it, but the figure-validation flow leans on it heavily
//   (admin wants to scan just the figure-bearing rows after a
//   backfill).
//
// Counter + prev/next stays in the toolbar (not the bottom bar)
// because navigating between questions is the most common action
// and the eye is already there when looking at filters.
// ============================================================

import { ChevronLeft, ChevronRight, Filter, Keyboard } from "lucide-react";
import { useRef, useState } from "react";
import { DOMAINS, NONE, STATUS_WORD, type QuestionList } from "@/lib/admin/question-list";
import { cn } from "@/lib/utils";
import { DeviceFrameToggle, type DeviceWidth } from "./DeviceFrame";

interface Props {
  /** What the address asks for. */
  list: QuestionList;
  /** Every file in the bank, by name. */
  files: string[];
  device: DeviceWidth;
  currentIndex: number;
  totalCount: number;
  onChangeFilter: (change: Partial<QuestionList>) => void;
  onChangeDevice: (v: DeviceWidth) => void;
  onPrev: () => void;
  onNext: () => void;
  onClearFilters: () => void;
  onOpenCheatSheet: () => void;
  /** "here": it is open. "asked": it is not on this page, so its own page is on its way. */
  onJumpToId: (id: string) => "here" | "asked" | "unknown";
}

export function PreviewToolbar({
  list,
  files,
  device,
  currentIndex,
  totalCount,
  onChangeFilter,
  onChangeDevice,
  onPrev,
  onNext,
  onClearFilters,
  onOpenCheatSheet,
  onJumpToId,
}: Props) {
  const [jumpId, setJumpId] = useState("");
  const [jumpMessage, setJumpMessage] = useState("");
  // the question whose own page is on its way; once the address names it, it is here
  const [asked, setAsked] = useState<string | null>(null);
  const jumpInput = useRef<HTMLInputElement>(null);
  const anyFilterSet = !!(
    list.subject ||
    list.status ||
    list.source_pdf ||
    list.domain ||
    list.figure ||
    list.id
  );
  /** A choice of a filter, or "all" for none. */
  const pick = (key: "subject" | "status" | "domain" | "figure" | "source_pdf") => (v: string) =>
    onChangeFilter({ [key]: v === "all" ? undefined : v });

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-[color:var(--line)] bg-[color-mix(in_srgb,var(--card)_40%,transparent)] px-4 py-2.5">
      <div className="flex items-center gap-1.5 text-xs text-[color:var(--mute)]">
        <Filter className="h-3.5 w-3.5" />
        <span>Filters</span>
      </div>

      <Select
        label="Subject"
        value={list.subject ?? "all"}
        onChange={pick("subject")}
        options={[
          { value: "all", label: "All subjects" },
          { value: "reading", label: "Reading" },
          { value: "math", label: "Math" },
        ]}
      />
      <Select
        label="Question status"
        value={list.status ?? "all"}
        onChange={pick("status")}
        options={[
          { value: "all", label: "All statuses" },
          { value: "ok", label: STATUS_WORD.ok },
          { value: "needs_review", label: STATUS_WORD.needs_review },
        ]}
      />
      <Select
        label="Source PDF"
        value={list.source_pdf ?? "all"}
        onChange={pick("source_pdf")}
        className="max-w-[14rem]"
        options={[
          { value: "all", label: "All PDFs" },
          ...files.map((p) => ({ value: p, label: p })),
          { value: NONE, label: "No file" },
        ]}
      />
      <Select
        label="SAT domain"
        value={list.domain ?? "all"}
        onChange={pick("domain")}
        options={[{ value: "all", label: "All domains" }, ...DOMAINS]}
      />
      <Select
        label="Figure availability"
        value={list.figure ?? "all"}
        onChange={pick("figure")}
        options={[
          { value: "all", label: "Any figures" },
          { value: "yes", label: "Has figure" },
          { value: "no", label: "No figure" },
        ]}
      />

      <form
        className="flex max-w-full flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const found = onJumpToId(jumpId);
          setAsked(found === "asked" ? jumpId.trim().toLowerCase() : null);
          setJumpMessage(
            found === "here"
              ? "Question opened."
              : found === "asked"
                ? "Opening that question on its own."
                : "That is not a question ID."
          );
          if (found === "unknown") jumpInput.current?.focus();
        }}
      >
        <input
          ref={jumpInput}
          value={jumpId}
          onChange={(event) => setJumpId(event.target.value)}
          aria-label="Jump to question ID"
          placeholder="Question ID"
          className="min-h-11 min-w-0 max-w-full rounded-lg border border-[color:var(--line)] bg-[color:var(--card)] px-3 text-sm text-[color:var(--ink)]"
        />
        <button
          type="submit"
          className="min-h-11 rounded-lg border border-[color:var(--line)] px-3 text-sm font-medium"
        >
          Jump
        </button>
        <span role="status" className="w-full text-xs text-[color:var(--mute)]">
          {asked && asked === list.id ? "" : jumpMessage}
        </span>
      </form>

      {anyFilterSet && (
        <button
          onClick={onClearFilters}
          className="text-xs text-[color:var(--mute)] hover:text-[color:var(--ink)] active:text-[color:var(--ink)]"
        >
          Clear filters
        </button>
      )}

      {/* ── Right side: device frame + nav ────────────────── */}
      <div className="flex w-full flex-wrap items-center gap-3 sm:ml-auto sm:w-auto">
        <button
          onClick={onOpenCheatSheet}
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg border border-[color:var(--line)] bg-[color:var(--card)] px-2 py-1 text-[11px] text-[color:var(--ink)] hover:border-[color:var(--line)] hover:text-[color:var(--ink)] active:border-[color:var(--line)] active:text-[color:var(--ink)]"
          title="Keyboard shortcuts (?)"
          aria-label="Open keyboard shortcuts"
        >
          <Keyboard className="h-3 w-3" />
          <span className="font-mono text-[10px] text-[color:var(--mute)]">?</span>
        </button>
        <DeviceFrameToggle value={device} onChange={onChangeDevice} />
        <div className="flex items-center gap-2">
          <span className="text-xs text-[color:var(--mute)]">
            {totalCount === 0 ? (
              "0 questions"
            ) : (
              <>
                <span className="font-semibold text-[color:var(--ink)]">
                  {(currentIndex + 1).toLocaleString("en-US")}
                </span>
                <span className="text-[color:var(--mute)]">
                  {" "}
                  of {totalCount.toLocaleString("en-US")}
                </span>
              </>
            )}
          </span>
          <button
            onClick={onPrev}
            disabled={currentIndex === 0 || totalCount === 0}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[color:var(--line)] bg-[color:var(--raised)] p-1.5 hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Previous question"
          >
            <ChevronLeft className="h-4 w-4 text-[color:var(--ink)]" />
          </button>
          <button
            onClick={onNext}
            disabled={currentIndex >= totalCount - 1 || totalCount === 0}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[color:var(--line)] bg-[color:var(--raised)] p-1.5 hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)] disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Next question"
          >
            <ChevronRight className="h-4 w-4 text-[color:var(--ink)]" />
          </button>
        </div>
      </div>
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "min-h-11 max-w-full rounded-lg border border-[color:var(--line)] bg-[color:var(--card)] px-2.5 py-1 text-sm text-[color:var(--ink)]",
        "focus:border-[color-mix(in_srgb,var(--accent)_40%,transparent)] focus:outline-none",
        className
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
