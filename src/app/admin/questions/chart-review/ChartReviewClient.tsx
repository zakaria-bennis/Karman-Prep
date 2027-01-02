"use client";

// ============================================================
// ChartReviewClient — side-by-side review cards + edit-modal
// orchestration for /admin/questions/chart-review.
//
// One card per pending (or live) chart. Each card:
//   · LEFT  — original raster screenshot (image_url) inside
//             FigureFrame so it stays bounded
//   · RIGHT — AI's re-rendered ChartFigure SVG, subject-coded
//   · METADATA strip — source_pdf · page · subject · domain ·
//             confidence pill, prominent so the admin can locate
//             the question on the source PDF
//   · ACTIONS — Approve / Edit / Reject / Open in Inspector
//
// Clicking Edit opens a modal containing ChartFigureEditor
// (Desmos-style live preview). Saving commits via actionEditChart.
// ============================================================

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ui from "@/app/admin/_portal/admin.module.css";
import { DOUBLE_MS, Sheet, useAsk } from "@/app/admin/_portal/client";
import { holdSheet } from "@/app/admin/_portal/hold";
import { leaving, useAskBeforeLeaving } from "@/app/admin/_portal/unsaved";
import op from "@/app/admin/_portal/opens.module.css";
import { kit } from "@/components/portal-kit/kit";
import { WbPill } from "@/components/admin/workbench";
import ChartFigure from "@/components/learn/ChartFigure";
import MathText from "@/components/learn/MathText";
import FigureFrame from "@/components/learn/FigureFrame";
import ChartFigureEditor from "@/components/admin/ChartFigureEditor";
import { actionApproveChart, actionEditChart, actionRejectChart } from "@/app/admin/chart-actions";
import type { ChartReviewRow } from "@/lib/supabase/queries/quiz/charts";
import type { ChartFigure as ChartFigureType } from "@/types/chart";

/** `was`: the chart as it was when he opened it, for a save. */
type Asking = { act: "approve" | "save" | "reject"; row: ChartReviewRow; was?: ChartFigureType };
const NOW =
  "Every student who gets this question sees it from now on, in place of the original picture.";
const QUESTION = {
  approve: { title: "Show this drawing to students?", note: NOW, yes: "Show it" },
  save: { title: "Save and show it to students?", note: NOW, yes: "Save and show it" },
  reject: {
    title: "Take this drawing away?",
    note: "Students see the original picture again.",
    yes: "Take it away",
  },
} as const;

interface Props {
  rows: ChartReviewRow[];
}

export default function ChartReviewClient({ rows }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    row: ChartReviewRow;
    was: ChartFigureType;
  } | null>(null);
  const { sheet: leaveSheet } = useAskBeforeLeaving();
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  // what changes the picture students see is asked first, in the portal's own sheet. The words stay while it
  // slides away.
  const [about, setAbout] = useState<Asking | null>(null);
  const { asking, ask: open, shut, sure } = useAsk();
  const answered = useRef(false);
  const ask = (what: Asking) => {
    answered.current = false;
    setAbout(what);
    open();
  };

  function go({ act, row, was }: Asking) {
    if (answered.current) return;
    answered.current = true;
    shut();
    setBusyId(row.question_id);
    setFeedback(null);
    const where = `${row.source_pdf ?? "a file"}, page ${row.source_page ?? "?"}`;
    startTransition(async () => {
      try {
        if (act === "save" && was) {
          const chart = { questionId: row.question_id, chartData: row.chart_data, was };
          const r = await actionEditChart(chart);
          if (!r.ok) return setFeedback({ kind: "error", message: r.error });
        } else if (act === "approve") await actionApproveChart({ questionId: row.question_id });
        else await actionRejectChart({ questionId: row.question_id });
        setFeedback({
          kind: "success",
          message:
            act === "reject"
              ? `Rejected. Students see the original picture. ${where}.`
              : `Students see the new drawing now. ${where}.`,
        });
        setEditing(null);
        router.refresh();
      } catch (err) {
        console.error(err);
        setFeedback({ kind: "error", message: "That did not go through. Try again." });
      } finally {
        setBusyId(null);
      }
    });
  }

  // one that waits is on no student's screen, so turning it down changes nothing for them: no question
  // the next one takes its place: the second half of a double press is no answer to that one
  const rejected = useRef(0);
  const reject = (row: ChartReviewRow) => {
    if (Date.now() - rejected.current < DOUBLE_MS) return;
    rejected.current = Date.now();
    answered.current = false;
    if (row.is_live) ask({ act: "reject", row });
    else go({ act: "reject", row });
  };

  return (
    <>
      <p
        className={feedback ? "wb-alert" : undefined}
        data-tone={feedback?.kind === "success" ? "ok" : undefined}
        role="status"
      >
        {feedback?.message}
      </p>

      {rows.map((row) => (
        <ReviewCard
          key={row.question_id}
          row={row}
          busy={busyId === row.question_id}
          onApprove={() => ask({ act: "approve", row })}
          onReject={() => reject(row)}
          onEdit={() => {
            setFeedback(null);
            setEditing({ row, was: row.chart_data });
          }}
        />
      ))}

      {/* out of the way while it asks; "Not now" brings it back with what he drew */}
      {editing && !asking && (
        <EditModal
          row={editing.row}
          stored={editing.was}
          busy={busyId === editing.row.question_id}
          failed={feedback?.kind === "error" ? feedback.message : null}
          onSave={(edited) => {
            const row = { ...editing.row, chart_data: edited };
            setEditing({ ...editing, row });
            ask({ act: "save", row, was: editing.was });
          }}
          onCancel={() => setEditing(null)}
        />
      )}

      {leaveSheet}
      <Sheet open={asking} close={shut} title={about ? QUESTION[about.act].title : ""}>
        {about && (
          <>
            <p className={ui.note}>{QUESTION[about.act].note}</p>
            <div className={op.buttons}>
              <button type="button" className={kit.go} onClick={() => sure(() => go(about))}>
                {QUESTION[about.act].yes}
              </button>
              <button type="button" className={kit.quiet} onClick={shut}>
                Not now
              </button>
            </div>
          </>
        )}
      </Sheet>
    </>
  );
}

// ── Per-question side-by-side card ───────────────────────────

function ReviewCard({
  row,
  busy,
  onApprove,
  onReject,
  onEdit,
}: {
  row: ChartReviewRow;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onEdit: () => void;
}) {
  const conf = row.chart_data.confidence;
  const [missing, setMissing] = useState(false);
  const picture = useRef<HTMLElement>(null);
  // one that failed before the page was awake sent its error to nobody
  useEffect(() => {
    const img = picture.current?.querySelector("img");
    if (img?.getAttribute("src") && img.complete && img.naturalWidth === 0) setMissing(true);
  }, []);
  const label = `${row.source_pdf ?? "a file"}, page ${row.source_page ?? "?"}`;
  return (
    <article className="wb-section" aria-label={label} style={{ display: "grid", gap: 12 }}>
      {/* Metadata strip — most prominent: source PDF + page */}
      <div className="wb-toolbar">
        <dl className="wb-dl" style={{ flex: "1 1 260px" }}>
          <dt>Source</dt>
          <dd>
            <code>{row.source_pdf ?? "a file"}</code>
          </dd>
          <dt>Page</dt>
          <dd>{row.source_page ?? "?"}</dd>
          <dt>Subject</dt>
          <dd>
            {row.subject}
            {row.domain && <span className="wb-note"> · {row.domain.replace(/_/g, " ")}</span>}
          </dd>
        </dl>
        <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 6 }}>
          <ConfidencePill confidence={conf} />
          {row.is_live ? (
            <WbPill tone="ok">Students see this drawing</WbPill>
          ) : (
            <WbPill tone="warn">Waiting. Students see the picture</WbPill>
          )}
        </span>
      </div>

      {/* Question stem preview — helps the admin know what the chart
          is supposed to show without leaving the page. */}
      <div className="wb-note">
        <MathText text={row.question_text} />
      </div>

      {/* Side-by-side: original screenshot vs Drawn by AI */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <figure
          ref={picture}
          // capture: an error on a picture does not rise to what holds it
          onErrorCapture={() => setMissing(true)}
          style={{ margin: 0, minWidth: 0 }}
        >
          <figcaption className="wb-note" style={{ marginBottom: 6 }}>
            Original picture
          </figcaption>
          {row.image_url ? (
            <FigureFrame
              src={row.image_url}
              alt={row.image_alt ?? "Original figure"}
              maxHeightClass="max-h-72"
            />
          ) : (
            <div className="wb-empty">No picture on this question</div>
          )}
          {missing && (
            <p className="wb-alert" role="status">
              The picture did not load. Its file may be missing.
            </p>
          )}
        </figure>
        <figure style={{ margin: 0, minWidth: 0 }}>
          <figcaption className="wb-note" style={{ marginBottom: 6 }}>
            Drawn by AI
          </figcaption>
          <ChartFigure data={row.chart_data} subject={row.subject} />
        </figure>
      </div>

      {row.chart_data.extractor_note && (
        <p className="wb-note">The AI&rsquo;s note: {row.chart_data.extractor_note}</p>
      )}

      {/* Action bar */}
      <div className="wb-toolbar">
        <button type="button" className="wb-btn" onClick={onEdit} disabled={busy}>
          Edit
        </button>
        {!row.is_live && (
          <button type="button" className="wb-btn" onClick={onApprove} disabled={busy}>
            {busy ? "Saving" : "Approve"}
          </button>
        )}
        <button
          type="button"
          className="wb-btn"
          data-variant="danger"
          onClick={onReject}
          disabled={busy}
        >
          Reject
        </button>
        <Link className="wb-btn" href={row.inspect_href} style={{ marginLeft: "auto" }}>
          Open question
        </Link>
      </div>
    </article>
  );
}

function ConfidencePill({ confidence }: { confidence: number }) {
  const pct = Math.round(confidence * 100);
  const tone = confidence >= 0.8 ? "ok" : confidence >= 0.5 ? "warn" : "fail";
  return <WbPill tone={tone}>AI confidence {pct}%</WbPill>;
}

// ── Edit modal ───────────────────────────────────────────────

function EditModal({
  row,
  stored,
  busy,
  failed,
  onSave,
  onCancel,
}: {
  row: ChartReviewRow;
  stored: ChartFigureType;
  busy: boolean;
  /** What went wrong with the save, in words. */
  failed: string | null;
  onSave: (edited: ChartFigureType) => void;
  onCancel: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => (box.current ? holdSheet(box.current) : undefined), []);
  // on the portal's root: the page's glass would hold "fixed" to itself, not to the screen
  return createPortal(
    <div
      ref={box}
      tabIndex={-1}
      onKeyDown={(e) => e.key === "Escape" && !busy && leaving(onCancel)}
      // no higher than a sheet, so the question before leaving stands over it
      className="fixed inset-0 z-20 flex items-start justify-center overflow-y-auto p-4 sm:p-6"
      style={{ background: "color-mix(in srgb, var(--sunk, #000) 70%, transparent)" }}
      onClick={() => !busy && leaving(onCancel)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chart-edit-title"
        className="wb my-8 w-full max-w-6xl"
        style={{
          background: "var(--card, var(--bg, #fff))",
          border: "1px solid var(--line)",
          borderRadius: 4,
          padding: 20,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="wb-head">
          <div>
            <h2 id="chart-edit-title">Edit chart</h2>
            <p>
              {row.source_pdf ?? "a file"} · page {row.source_page ?? "?"}
            </p>
          </div>
          <button
            type="button"
            className="wb-btn"
            onClick={() => leaving(onCancel)}
            disabled={busy}
            aria-label="Close editor"
          >
            Close
          </button>
        </header>
        {failed && (
          <p className="wb-alert" role="alert">
            {failed}
          </p>
        )}
        <ChartFigureEditor
          initial={row.chart_data}
          stored={stored}
          subject={row.subject}
          onSave={onSave}
          onCancel={onCancel}
          saving={busy}
        />
      </div>
    </div>,
    document.querySelector("[data-admin-root]") ?? document.body
  );
}
