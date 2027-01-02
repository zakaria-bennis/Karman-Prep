"use client";

// ============================================================
// RejectedClient — list of rejected_questions rows with per-row
// Restore and Permanent-delete buttons. No filtering / search
// yet — recovery is a low-volume flow (the admin only comes
// here when they realize they shouldn't have rejected something).
//
// Dense table: each row shows the preview + meta; "Show" opens
// the full question_text, choices and reason underneath. The
// destructive button (Permanent delete) is gated behind
// window.confirm.
// ============================================================

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import MathText from "@/components/learn/MathText";
import { CLUSTER_BY_DOMAIN, SUBJECT_LABEL, type SATDomain } from "@/lib/question-bank/domains";
import { useSure } from "@/app/admin/_portal/sure";
import { stemLine } from "@/lib/admin/math-line";
import { WbPill, formatDateTime } from "@/components/admin/workbench";
import {
  actionRestoreRejectedQuestion,
  actionHardDeleteRejectedQuestion,
} from "@/app/admin/actions";
import type { RejectedQuestionRow } from "@/lib/supabase/queries/quiz/rejected";

interface Props {
  rows: RejectedQuestionRow[];
}

export default function RejectedClient({ rows }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const { sure, sheet } = useSure();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [banner, setBanner] = useState<
    { kind: "ok"; text: string } | { kind: "err"; text: string } | null
  >(null);

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleRestore(rejectedId: string) {
    setPendingId(rejectedId);
    setBanner(null);
    try {
      const r = await actionRestoreRejectedQuestion(rejectedId);
      if (r.restored) {
        setBanner({
          kind: "ok",
          text: `Put back in the bank. Find it on the question review page.`,
        });
        startTransition(() => router.refresh());
      } else {
        setBanner({ kind: "err", text: "That question is not here anymore." });
      }
    } catch (err) {
      console.error(err);
      setBanner({
        kind: "err",
        text: "That did not go through. Try again.",
      });
    } finally {
      setPendingId(null);
    }
  }

  async function handleHardDelete(rejectedId: string, preview: string | null) {
    const yes = await sure({
      title: "Delete this question for good?",
      say: `You cannot bring it back. ${preview ? `It starts: ${preview.slice(0, 140)}` : "Its words were not kept."}`,
      yes: "Delete it",
      ends: true,
    });
    if (!yes) return;
    setPendingId(rejectedId);
    setBanner(null);
    try {
      const r = await actionHardDeleteRejectedQuestion(rejectedId);
      if (r.deleted) {
        setBanner({ kind: "ok", text: "Deleted for good." });
        startTransition(() => router.refresh());
      } else {
        setBanner({ kind: "err", text: "That question is not here anymore." });
      }
    } catch (err) {
      console.error(err);
      setBanner({
        kind: "err",
        text: "That did not go through. Try again.",
      });
    } finally {
      setPendingId(null);
    }
  }

  if (rows.length === 0) {
    return (
      <div className="wb-empty">
        <b>Nothing rejected yet.</b>
        Questions removed on the preview page land here for safekeeping.
      </div>
    );
  }

  return (
    <>
      {sheet}
      {banner && (
        <div
          className="wb-alert"
          data-tone={banner.kind === "ok" ? "ok" : undefined}
          role={banner.kind === "err" ? "alert" : "status"}
          style={{ display: "flex", gap: 8, alignItems: "center" }}
        >
          <span style={{ flex: 1 }}>{banner.text}</span>
          <button type="button" className="wb-btn" onClick={() => setBanner(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="wb-table-wrap">
        <table className="wb-table">
          <caption className="sr-only">Rejected questions</caption>
          <thead>
            <tr>
              <th scope="col">Question</th>
              <th scope="col">Source</th>
              <th scope="col">Subject</th>
              <th scope="col">Rejected</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <RejectedRow
                key={r.id}
                row={r}
                busy={pendingId === r.id}
                expanded={expandedIds.has(r.id)}
                onToggleExpanded={() => toggleExpanded(r.id)}
                onRestore={() => handleRestore(r.id)}
                onHardDelete={() => handleHardDelete(r.id, r.question_preview)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

interface RowProps {
  row: RejectedQuestionRow;
  busy: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onRestore: () => void;
  onHardDelete: () => void;
}

const LEFT = { minWidth: 0, overflowWrap: "anywhere", textAlign: "left" } as const;

function RejectedRow({ row, busy, expanded, onToggleExpanded, onRestore, onHardDelete }: RowProps) {
  const snapshot = row.question_snapshot as Record<string, unknown>;
  const questionText =
    (snapshot.question_text as string | null | undefined) ?? row.question_preview ?? "";
  const passage = snapshot.passage as string | null | undefined;
  const detailsId = `rejected-${row.id}`;

  return (
    <Fragment>
      <tr>
        <td data-label="Question">
          <span style={LEFT}>
            {questionText ? (
              <span className="line-clamp-2">
                <MathText text={stemLine(questionText)} />
              </span>
            ) : (
              "No words kept"
            )}
            {row.rejected_reason && <small>Has a reason</small>}
            <button
              type="button"
              className="wb-btn"
              style={{ marginTop: 6, minHeight: 32 }}
              aria-expanded={expanded}
              aria-controls={detailsId}
              onClick={onToggleExpanded}
            >
              {expanded ? "Hide details" : "Show details"}
            </button>
          </span>
        </td>
        <td data-label="Source">
          {row.source_pdf ? (
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
              {row.source_pdf}
              {row.source_page != null && <small>p {row.source_page}</small>}
            </span>
          ) : (
            "—"
          )}
        </td>
        <td data-label="Subject">
          <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 4 }}>
            {row.subject && (
              <WbPill tone="neutral">{SUBJECT_LABEL[row.subject] ?? row.subject}</WbPill>
            )}
            {row.domain && (
              <WbPill tone="neutral">
                {CLUSTER_BY_DOMAIN[row.domain as SATDomain] ?? row.domain}
              </WbPill>
            )}
            {!row.subject && !row.domain && "—"}
          </span>
        </td>
        <td data-label="Rejected">{formatDateTime(row.rejected_at)}</td>
        <td data-label="Actions">
          <ActionRow busy={busy} onRestore={onRestore} onHardDelete={onHardDelete} />
        </td>
      </tr>
      {expanded && (
        <tr id={detailsId}>
          <td colSpan={5} data-label="">
            <div style={{ ...LEFT, display: "grid", gap: 12, width: "100%" }}>
              {passage && (
                <div>
                  <b>Passage</b>
                  <p className="wb-note" style={{ whiteSpace: "pre-wrap", color: "var(--ink)" }}>
                    <MathText text={passage} />
                  </p>
                </div>
              )}
              <div>
                <b>Question</b>
                <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>
                  <MathText text={questionText} />
                </p>
              </div>
              {row.choices_snapshot.length > 0 && (
                <div>
                  <b>Choices</b>
                  <ul style={{ margin: "4px 0 0", paddingLeft: 0, listStyle: "none" }}>
                    {row.choices_snapshot.map((c) => (
                      <li key={c.letter}>
                        <b>{c.letter}.</b> <MathText text={c.choice_text ?? ""} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {row.rejected_reason && (
                <div>
                  <b>Reason given at reject time</b>
                  <p className="wb-note" style={{ marginTop: 4 }}>
                    {row.rejected_reason}
                  </p>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

function ActionRow({
  busy,
  onRestore,
  onHardDelete,
}: {
  busy: boolean;
  onRestore: () => void;
  onHardDelete: () => void;
}) {
  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" }}>
      <button type="button" className="wb-btn" onClick={onRestore} disabled={busy}>
        {busy ? "Working…" : "Restore to bank"}
      </button>
      <button
        type="button"
        className="wb-btn"
        data-variant="danger"
        onClick={onHardDelete}
        disabled={busy}
      >
        Permanent delete
      </button>
    </span>
  );
}
