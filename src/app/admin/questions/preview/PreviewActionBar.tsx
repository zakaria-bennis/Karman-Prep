"use client";

// ============================================================
// PreviewActionBar — bottom bar of the preview shell.
//
// Two clusters:
//
//   LEFT — per-question actions: Approve · Flag · Reject
//     · Approve clears any flag (idempotent if already ok)
//     · Flag opens an inline note prompt, then sets needs_review
//     · Reject opens an inline reason prompt, then sends to the Rejected
//       bin, or to the archive when students have answered it
//
//   RIGHT — toggle chips for the side panel:
//       Desmos tips · Hints · Explanations · PDF · Grader votes
//     Each chip is an independent on/off. Active chips show with
//     a filled background; inactive are outlined. When any chip
//     is on, the side panel appears next to the preview pane
//     (handled by the parent, not this component).
// ============================================================

import { useEffect, useRef } from "react";
import {
  Check,
  Flag,
  Trash2,
  Undo2,
  Loader2,
  Lightbulb,
  Compass,
  BookOpen,
  FileText,
  ImageIcon,
  Vote,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CHOSEN } from "./DeviceFrame";
import ui from "@/app/admin/_portal/admin.module.css";
import { useDraft } from "@/app/admin/_portal/draft";
import { Room, tooLong } from "@/app/admin/_portal/long";

/** As long as the actions take. */
const NOTE = 2000;

export type PanelKey = "desmos" | "hints" | "explanations" | "pdf" | "crop" | "expanded" | "grader";

/** What a press did, in words. */
export interface Said {
  kind: "ok" | "err";
  text: string;
}

/** Said where the button is, and out loud: the line is always there, so a screen reader hears it change. */
export function SaidHere({ said, writing }: { said: Said | null; writing?: boolean }) {
  const line = useRef<HTMLParagraphElement>(null);
  // the button that was pressed may have gone with its question or its box: the keyboard stays here
  useEffect(() => {
    if (said && document.activeElement === document.body)
      line.current?.focus({ preventScroll: true });
  }, [said, writing]);
  return (
    <p
      ref={line}
      tabIndex={-1}
      aria-live="polite"
      data-said={said?.kind}
      className={cn(
        "text-sm font-semibold",
        said && "py-1.5",
        said?.kind === "err" ? "text-[color:var(--late)]" : "text-[color:var(--good)]"
      )}
    >
      {said?.text}
    </p>
  );
}

/** The box open above the buttons: why he flags a question, or why he rejects it. */
export type Writing = "flag" | "reject";

interface Props {
  questionId: string;
  writing: Writing | null;
  onWrite: (what: Writing | null) => void;
  pending: { approve: boolean; flag: boolean; reject: boolean };
  openPanels: Set<PanelKey>;
  onApprove: () => void;
  /** Both answer whether it went through: if not, the typed reason stays. */
  onFlag: (note: string) => Promise<boolean>;
  onReject: (reason: string) => Promise<boolean>;
  /** Only for an archived question: it comes back instead of being rejected again. */
  onBringBack?: () => void;
  said: Said | null;
  onTogglePanel: (key: PanelKey) => void;
  showSourceAssetPanels: boolean;
}

const PANEL_CHIPS: Array<{ key: PanelKey; label: string; Icon: React.ElementType }> = [
  { key: "desmos", label: "Calculator", Icon: Compass },
  { key: "hints", label: "Hints", Icon: Lightbulb },
  { key: "explanations", label: "Explain", Icon: BookOpen },
  { key: "pdf", label: "PDF", Icon: FileText },
  { key: "crop", label: "Picture", Icon: ImageIcon },
  { key: "expanded", label: "Wider picture", Icon: ImageIcon },
  { key: "grader", label: "Checkers", Icon: Vote },
];

export function PreviewActionBar({
  questionId,
  writing,
  onWrite,
  pending,
  openPanels,
  onApprove,
  onFlag,
  onReject,
  onBringBack,
  said,
  onTogglePanel,
  showSourceAssetPanels,
}: Props) {
  const flagMode = writing === "flag";
  const rejectMode = writing === "reject";
  // closing the box or going to another question keeps what he typed, for this question and this box
  const {
    words: note,
    change: setNote,
    reset,
  } = useDraft(`preview-${writing ?? "none"}:${questionId}`);

  const anyBusy = pending.approve || pending.flag || pending.reject;
  const close = () => onWrite(null);

  async function submit() {
    const v = note.trim();
    if (!writing || anyBusy || tooLong(note, NOTE) || (flagMode && !v)) return;
    if (!(await (flagMode ? onFlag(v) : onReject(v)))) return;
    reset();
    close();
  }

  return (
    <div className="border-t border-[color:var(--line)] bg-[color-mix(in_srgb,var(--card)_40%,transparent)] px-4 py-2.5">
      {/* ── Note input (shown when Flag or Reject is armed) ── */}
      {(flagMode || rejectMode) && (
        <div className="mb-2.5 flex flex-wrap items-center gap-2">
          <input
            type="text"
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submit();
              if (e.key === "Escape") close();
            }}
            aria-label={flagMode ? "Flag note" : "Rejection reason"}
            placeholder={
              flagMode
                ? "Why is this flagged?"
                : "Why are you rejecting this? You can leave it empty"
            }
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-[color:var(--line)] bg-[color:var(--sunk)] px-3 py-1.5 text-sm text-[color:var(--ink)] placeholder:text-[color:var(--mute)] focus:border-[color-mix(in_srgb,var(--accent)_40%,transparent)] focus:outline-none"
          />
          <button
            onClick={() => void submit()}
            disabled={anyBusy || tooLong(note, NOTE) || (flagMode && !note.trim())}
            // the portal's own main button: the shell takes the color off any other
            className={ui.btn}
            data-kind="main"
          >
            {flagMode ? "Flag" : "Reject"}
          </button>
          <button
            onClick={close}
            className="min-h-11 rounded-lg border border-[color:var(--line)] px-3 py-1.5 text-xs text-[color:var(--ink)] hover:bg-[color:var(--raised)] active:bg-[color:var(--raised)]"
          >
            Cancel
          </button>
          <Room words={note} most={NOTE} />
        </div>
      )}

      <SaidHere said={said} writing={flagMode || rejectMode} />

      {/* ── Action row ──────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Left cluster: per-question actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={onApprove}
            disabled={anyBusy || flagMode || rejectMode}
            className={ui.btn}
            data-kind="main"
          >
            {pending.approve ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Approve
          </button>
          <button
            onClick={() => onWrite("flag")}
            disabled={anyBusy}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-50",
              flagMode
                ? "border-[color-mix(in_srgb,var(--warn)_40%,transparent)] bg-[color-mix(in_srgb,var(--warn)_15%,transparent)] text-[color:var(--warn)]"
                : "border-[color-mix(in_srgb,var(--warn)_40%,transparent)] bg-transparent text-[color:var(--warn)] hover:bg-[color-mix(in_srgb,var(--warn)_10%,transparent)] active:bg-[color-mix(in_srgb,var(--warn)_10%,transparent)]"
            )}
          >
            {pending.flag ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Flag className="h-3.5 w-3.5" />
            )}
            Flag
          </button>
          {onBringBack ? (
            <button
              onClick={onBringBack}
              disabled={anyBusy}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-50"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Bring back
            </button>
          ) : (
            <button
              onClick={() => onWrite("reject")}
              disabled={anyBusy}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-50",
                rejectMode
                  ? "border-[color-mix(in_srgb,var(--late)_40%,transparent)] bg-[color-mix(in_srgb,var(--late)_15%,transparent)] text-[color:var(--late)]"
                  : "border-[color-mix(in_srgb,var(--late)_40%,transparent)] bg-transparent text-[color:var(--late)] hover:bg-[color-mix(in_srgb,var(--late)_10%,transparent)] active:bg-[color-mix(in_srgb,var(--late)_10%,transparent)]"
              )}
            >
              {pending.reject ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Reject
            </button>
          )}
        </div>

        {/* Right cluster: side-panel toggle chips */}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {PANEL_CHIPS.filter(
            ({ key }) => showSourceAssetPanels || (key !== "crop" && key !== "expanded")
          ).map(({ key, label, Icon }) => {
            const open = openPanels.has(key);
            return (
              <button
                key={key}
                onClick={() => onTogglePanel(key)}
                aria-pressed={open}
                style={open ? CHOSEN : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  !open &&
                    "border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--mute)] hover:border-[color:var(--line)] hover:text-[color:var(--ink)] active:border-[color:var(--line)] active:text-[color:var(--ink)]"
                )}
              >
                <Icon className="h-3 w-3" />
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
