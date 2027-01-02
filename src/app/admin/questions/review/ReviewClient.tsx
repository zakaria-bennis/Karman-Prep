"use client";

// ============================================================
// ReviewClient — two-tab triage page:
//   · Flagged tab — needs_review questions with the AI-written
//     flag_reason banner. Filterable by flag_type / domain /
//     source_pdf.
//   · Bank tab — OK questions imported with no curriculum node
//     assigned. Same Accept-with-node-picker + Reject controls.
//
// Per-card Accept opens a small node-id picker (questions land
// in the bank with no node by default; admin assigns one before
// sending the question live in a specific Learn quiz pool).
// ============================================================

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import { actionAcceptAllBank } from "@/app/admin/actions";
import { useSure } from "@/app/admin/_portal/sure";
import ui from "@/app/admin/_portal/admin.module.css";
import { DOUBLE_MS, Sheet, longEnough, useAsk } from "@/app/admin/_portal/client";
import ly from "@/app/admin/_portal/layers.module.css";
import op from "@/app/admin/_portal/opens.module.css";
import { kit } from "@/components/portal-kit/kit";
import { acceptImported, rejectImported } from "./actions";
import { SAT_DOMAINS, CLUSTER_BY_DOMAIN } from "@/lib/question-bank/taxonomy";
import { ACCEPT_AT_ONCE } from "@/lib/admin/question-list";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import StudentQuestionPreview from "@/components/admin/StudentQuestionPreview";
import { QuestionCard } from "./QuestionCard";

type Tab = "flagged" | "bank";

const TRY_AGAIN = "That did not go through. Try again.";

interface Props {
  activeTab: Tab;
  /** The open tab's questions, one page of them. */
  questions: QuizQuestionWithChoices[];
  sourcePdfs: string[];
  /** Of the whole bank, not of this page. */
  counts: {
    flagged: number;
    bank: number;
    skip: number;
    partial_emit: number;
  };
  activeFilters: {
    flag_type?: "skip" | "partial_emit";
    domain?: string;
    source_pdf?: string;
  };
}

export default function ReviewClient({
  activeTab,
  questions,
  sourcePdfs,
  counts,
  activeFilters,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [previewQuestion, setPreviewQuestion] = useState<QuizQuestionWithChoices | null>(null);
  // Cards are collapsed by default — admins can expand individually
  // or use the toggle at the top of the list to expand/collapse all.
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  // Bulk-reject selection state — populated only on the Flagged tab.
  // Cleared whenever the tab or filter changes so stale selections
  // from a different filtered view don't follow the admin around.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkRejecting, setBulkRejecting] = useState(false);
  // a failed action says so with the admin portal's failure line (_portal/client.tsx useAction)
  const [failed, setFailed] = useState(false);
  // what was decided leaves the list at once; what happened is said, and the keyboard goes on to the next question
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    if (!said && !failed) return;
    const t = window.setTimeout(
      () => (setSaid(null), setFailed(false)),
      longEnough(said ?? TRY_AGAIN)
    );
    return () => window.clearTimeout(t);
  }, [said, failed]);
  const visibleQuestions = useMemo(
    () => questions.filter((q) => !gone.has(q.id)),
    [questions, gone]
  );
  const list = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const answered = useRef(false);
  // the next question takes the place of one that left: the second half of a double press is no answer to it
  const pressed = useRef(0);
  const leave = useCallback(
    (ids: readonly string[], words: string) => {
      const cards = [...(list.current?.children ?? [])];
      const left = (el: Element) => !ids.includes((el as HTMLElement).dataset.q ?? "");
      const last = cards.findLastIndex((el) => !left(el));
      const next = cards.slice(last + 1).find(left) ?? cards.findLast(left);
      setGone((g) => new Set([...g, ...ids]));
      setSaid(words);
      requestAnimationFrame(() =>
        (next?.querySelector<HTMLElement>("button") ?? status.current)?.focus()
      );
      startTransition(() => router.refresh());
    },
    [router]
  );

  // The card handlers below stay the same between draws, so a memoised QuestionCard draws again only
  // when its own question, tick or state changes (reviewCardRenders.test.tsx).
  const toggleExpanded = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelected = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  function setTab(tab: Tab) {
    const params = new URLSearchParams(searchParams);
    params.delete("page");
    if (tab === "bank") params.set("tab", "bank");
    else params.delete("tab");
    router.push(`/admin/questions/review${params.toString() ? `?${params.toString()}` : ""}`);
  }

  function setFilter(key: "flag_type" | "domain" | "source_pdf", value: string) {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    router.push(`/admin/questions/review?${params.toString()}`);
  }

  const handleAccept = useCallback(
    async (questionId: string, nodeId: string | null) => {
      if (Date.now() - pressed.current < DOUBLE_MS) return;
      pressed.current = Date.now();
      setPendingId(questionId);
      setFailed(false);
      try {
        const r = await acceptImported({ id: questionId, nodeId });
        if (!r.ok) return setFailed(true);
        leave(
          [questionId],
          `Accepted. It is in the bank${nodeId ? "" : ", in no lesson"}. ${
            r.reaches
              ? "Students can get it now."
              : "Students do not get it yet: it is not published."
          }`
        );
      } catch (err) {
        console.error(err);
        setFailed(true);
      } finally {
        setPendingId(null);
      }
    },
    [leave]
  );

  /** Asked in a sheet first, one or many: a rejected question leaves the bank. */
  const [about, setAbout] = useState<readonly string[]>([]);
  const { asking, ask: open, shut, sure } = useAsk();
  const ask = useCallback(
    (ids: readonly string[]) => {
      answered.current = false;
      setAbout(ids);
      open();
    },
    [open]
  );
  const handleReject = useCallback(
    (questionId: string) => {
      ask([questionId]);
    },
    [ask]
  );

  async function reject() {
    // the sheet is still there while it slides away: a second press is not a second answer
    if (answered.current) return;
    answered.current = true;
    pressed.current = Date.now();
    const ids = about;
    shut();
    setBulkRejecting(true);
    setFailed(false);
    try {
      const r = await rejectImported({ ids });
      if (!r.ok) return setFailed(true);
      leave(r.done, r.say);
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setBulkRejecting(false);
    }
  }

  // ── Bulk: auto-accept every Bank-tab question to its slug-implied node
  const { sure: confirm, sheet } = useSure();
  const [bulkAccepting, setBulkAccepting] = useState(false);
  const [bulkResult, setBulkResult] = useState<{
    accepted: number;
    skipped: number;
    errored: number;
  } | null>(null);

  // one press takes the newest ACCEPT_AT_ONCE at most (actionAcceptAllBank), and says so
  const acceptWords =
    counts.bank > ACCEPT_AT_ONCE
      ? `the newest ${ACCEPT_AT_ONCE.toLocaleString("en-US")} of ${counts.bank.toLocaleString("en-US")}`
      : `all (${counts.bank.toLocaleString("en-US")})`;

  async function handleAcceptAll() {
    if (counts.bank === 0) return;
    const yes = await confirm({
      title: `Accept ${acceptWords}?`,
      say: "Each goes to the lesson of its skill. One whose skill has no lesson is skipped, and you can pick a lesson for it by hand.",
      yes: "Accept them",
    });
    if (!yes) return;
    setBulkAccepting(true);
    setBulkResult(null);
    setFailed(false);
    try {
      const r = await actionAcceptAllBank();
      setBulkResult({
        accepted: r.accepted,
        skipped: r.skipped_no_slug_match,
        errored: r.errored,
      });
      startTransition(() => router.refresh());
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setBulkAccepting(false);
    }
  }

  const showFilters = activeTab === "flagged";
  const showBulkSelect = activeTab === "flagged";
  const allExpanded =
    visibleQuestions.length > 0 && visibleQuestions.every((q) => expandedIds.has(q.id));
  const allVisibleSelected =
    visibleQuestions.length > 0 && visibleQuestions.every((q) => selectedIds.has(q.id));
  const selectedCount = selectedIds.size;

  // Clear stale selections when the visible set changes (tab switch,
  // filter change, or refresh after a delete). Keeps the "N selected"
  // counter honest — otherwise a row that no longer exists could
  // still be in the set and the bulk action would silently no-op.
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const visibleIds = new Set(visibleQuestions.map((q) => q.id));
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (visibleIds.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [visibleQuestions]);

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleQuestions.map((q) => q.id)));
    }
  }

  function toggleAllExpanded() {
    if (allExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(visibleQuestions.map((q) => q.id)));
    }
  }

  const hasFilters = !!(
    activeFilters.flag_type ||
    activeFilters.domain ||
    activeFilters.source_pdf
  );

  return (
    <>
      <div className="wb-toolbar">
        <div className="wb-tabs" role="group" aria-label="Review list">
          <TabButton
            active={activeTab === "flagged"}
            onClick={() => setTab("flagged")}
            label="Flagged"
            count={counts.flagged}
          />
          <TabButton
            active={activeTab === "bank"}
            onClick={() => setTab("bank")}
            label="In no lesson"
            count={counts.bank}
          />
        </div>
      </div>

      {/* Filter bar (Flagged tab only) */}
      {showFilters && (
        <div className="wb-toolbar" style={{ alignItems: "flex-end" }}>
          <FilterSelect
            label="Why it waits"
            value={activeFilters.flag_type ?? ""}
            options={[
              { value: "", label: "All" },
              { value: "partial_emit", label: "Needs a look" },
              { value: "skip", label: "No right answer" },
            ]}
            onChange={(v) => setFilter("flag_type", v)}
          />
          <FilterSelect
            label="Domain"
            value={activeFilters.domain ?? ""}
            options={[
              { value: "", label: "All domains" },
              ...SAT_DOMAINS.map((d) => ({ value: d, label: CLUSTER_BY_DOMAIN[d] })),
            ]}
            onChange={(v) => setFilter("domain", v)}
          />
          <FilterSelect
            label="Source PDF"
            value={activeFilters.source_pdf ?? ""}
            options={[
              { value: "", label: "All PDFs" },
              ...sourcePdfs.map((p) => ({ value: p, label: p })),
            ]}
            onChange={(v) => setFilter("source_pdf", v)}
          />
          {hasFilters && (
            <button
              type="button"
              className="wb-btn"
              onClick={() => router.push("/admin/questions/review")}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* over the page, and not in the list: the question acted on can be far down it */}
      <InSight>
        <p
          ref={status}
          tabIndex={-1}
          role="status"
          className={said && !failed ? ly.toast : "sr-only"}
        >
          {said}
        </p>

        {failed && (
          <p className={ly.toast} role="alert">
            {TRY_AGAIN}
          </p>
        )}
      </InSight>

      {/* Bulk-accept result banner (Bank tab only, after a run) */}
      {bulkResult && activeTab === "bank" && (
        <div
          className="wb-alert"
          data-tone="ok"
          role="status"
          style={{ display: "flex", gap: 8, alignItems: "center" }}
        >
          <span style={{ flex: 1 }}>
            Accepted <b>{bulkResult.accepted}</b> question{bulkResult.accepted === 1 ? "" : "s"}.
            {bulkResult.skipped > 0 && (
              <> {bulkResult.skipped} skipped. Pick a lesson for those by hand.</>
            )}
            {bulkResult.errored > 0 && <> {bulkResult.errored} did not go through.</>}
          </span>
          <button type="button" className="wb-btn" onClick={() => setBulkResult(null)}>
            Dismiss
          </button>
        </div>
      )}

      {/* Cards */}
      {visibleQuestions.length === 0 ? (
        <EmptyState
          tab={activeTab}
          hasFilters={hasFilters}
          onClear={() => router.push("/admin/questions/review")}
        />
      ) : (
        <>
          <div className="wb-toolbar">
            {/* Bank tab — auto-accept-all-by-slug shortcut */}
            {activeTab === "bank" && (
              <button
                type="button"
                className="wb-btn"
                data-variant="primary"
                onClick={handleAcceptAll}
                disabled={bulkAccepting || counts.bank === 0}
              >
                {bulkAccepting ? "Accepting…" : `Accept ${acceptWords}`}
              </button>
            )}
            {/* Flagged tab — bulk-reject controls (audit issue #15) */}
            {showBulkSelect && (
              <>
                <label
                  className="wb-note"
                  style={{ display: "inline-flex", gap: 6, cursor: "pointer" }}
                >
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    style={{ accentColor: "var(--accent)" }}
                  />
                  Select all on this page ({visibleQuestions.length})
                </label>
                {selectedCount > 0 && (
                  <>
                    <b>{selectedCount} selected</b>
                    <button
                      type="button"
                      className="wb-btn"
                      data-variant="danger"
                      onClick={() => {
                        ask([...selectedIds]);
                      }}
                      disabled={bulkRejecting}
                    >
                      Reject {selectedCount} selected
                    </button>
                    <button
                      type="button"
                      className="wb-btn"
                      onClick={() => setSelectedIds(new Set())}
                      disabled={bulkRejecting}
                    >
                      Clear
                    </button>
                  </>
                )}
              </>
            )}
            <button
              type="button"
              className="wb-btn"
              style={{ marginLeft: "auto" }}
              aria-pressed={allExpanded}
              onClick={toggleAllExpanded}
            >
              {allExpanded ? "Collapse all" : "Expand all"}
            </button>
          </div>
          <div className="space-y-3" ref={list}>
            {visibleQuestions.map((q) => (
              <div key={q.id} data-q={q.id}>
                <QuestionCard
                  question={q}
                  busy={pendingId === q.id || bulkRejecting}
                  expanded={expandedIds.has(q.id)}
                  selectable={showBulkSelect}
                  selected={selectedIds.has(q.id)}
                  onToggleSelected={toggleSelected}
                  onToggleExpanded={toggleExpanded}
                  onAccept={handleAccept}
                  onReject={handleReject}
                  onPreview={setPreviewQuestion}
                />
              </div>
            ))}
          </div>
        </>
      )}

      {sheet}
      <Sheet
        open={asking}
        close={shut}
        title={about.length === 1 ? "Reject this question?" : `Reject ${about.length} questions?`}
      >
        <p className={ui.note}>
          {about.length === 1 ? "It leaves the bank." : "They leave the bank."} You can put{" "}
          {about.length === 1 ? "it" : "them"} back from Rejected. One that students have answered
          or reported is archived instead.
        </p>
        <div className={op.buttons}>
          <button type="button" className={kit.go} onClick={() => sure(() => void reject())}>
            {about.length === 1 ? "Reject it" : `Reject ${about.length}`}
          </button>
          <button type="button" className={kit.quiet} onClick={shut}>
            Not now
          </button>
        </div>
      </Sheet>

      {previewQuestion && (
        <StudentQuestionPreview
          question={previewQuestion}
          onClose={() => setPreviewQuestion(null)}
        />
      )}
    </>
  );
}

function TabButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      className="wb-tab"
      aria-pressed={active}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
    >
      {label}
      <small>{count.toLocaleString("en-US")}</small>
    </button>
  );
}

/** Draws on the portal itself: a fixed line inside a pane is held by the pane. */
function InSight({ children }: { children: ReactNode }) {
  const [root, setRoot] = useState<Element | null>(null);
  useEffect(() => setRoot(document.querySelector("[data-admin-root]") ?? document.body), []);
  return root && createPortal(children, root);
}

function EmptyState({
  tab,
  hasFilters,
  onClear,
}: {
  tab: Tab;
  hasFilters: boolean;
  onClear: () => void;
}) {
  if (tab === "flagged" && hasFilters) {
    return (
      <div className="wb-empty">
        <b>No flagged questions match the current filters.</b>
        <button type="button" className="wb-btn" onClick={onClear}>
          Clear filters
        </button>
      </div>
    );
  }
  return (
    <div className="wb-empty">
      {tab === "flagged" ? (
        <>
          <b>No flagged questions.</b>
          Questions that need a second look land here.
        </>
      ) : (
        <>
          <b>Every question has a lesson.</b>
          Questions in the bank with no lesson land here.
        </>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="wb-field" style={{ flex: "1 1 180px", maxWidth: 280 }}>
      <span>{label}</span>
      <select className="wb-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
