"use client";

// ============================================================
// EditableMathText — Notion-style click-to-edit wrapper around
// MathText. View mode renders the LaTeX as the student would
// see it; click → swaps to a textarea showing the RAW source
// (so the admin edits `\sin(x)` not the rendered glyph). Only
// Save or ⌘↵ saves: these are words students read right now, so
// a click elsewhere changes nothing, and leaving the question asks
// (_portal/unsaved.tsx).
//
// Used in the preview page's QuestionPreview + PreviewSidePanel
// to make every text field editable while keeping the student
// view pixel-faithful when nobody's editing.
//
// Companion to InlineTextEdit in @/components/admin — that one
// renders raw text in view mode (good for plain fields like
// hint where no math markup exists). This one renders KaTeX in
// view mode (right for question_text, explanations, passages).
// ============================================================

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import MathText from "@/components/learn/MathText";
import { leaving, useUnsaved } from "@/app/admin/_portal/unsaved";
import type { Saved } from "@/lib/admin/changed";

interface Props {
  value: string;
  /** What these words are, said out loud: "Question text". */
  label: string;
  /** `was`: the words as they were when he opened them. A refusal comes back in words, and his stay. */
  onSave: (next: string, was: string) => Promise<Saved>;
  /** Visual classes for the wrapper around MathText in view mode. */
  className?: string;
  /** Allow saving an empty string (defaults to false). */
  allowEmpty?: boolean;
  /** Disable editing entirely. */
  readOnly?: boolean;
  /** Placeholder shown when value is empty + editable. */
  placeholder?: string;
}

export function EditableMathText({
  value,
  label,
  onSave,
  className,
  allowEmpty = false,
  readOnly = false,
  placeholder = "(click to add)",
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [was, setWas] = useState(value);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useUnsaved(editing && draft !== was);
  const open = () => {
    setDraft(value);
    setWas(value);
    setEditing(true);
  };

  useEffect(() => {
    if (editing && textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }
  }, [editing]);

  // Re-grow on subsequent typing.
  useEffect(() => {
    if (editing && textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [editing, draft]);

  async function commit() {
    if (!editing) return;
    if (draft === was) {
      setEditing(false);
      return;
    }
    if (!allowEmpty && draft.trim() === "") {
      setDraft(value);
      setEditing(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const r = await onSave(draft, was);
      if (r.ok) setEditing(false);
      else setError(r.error);
    } catch (err) {
      console.error(err);
      setError("That did not go through. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    setDraft(value);
    setError(null);
    setEditing(false);
  }

  if (readOnly || !editing) {
    const empty = !value || value.trim() === "";
    return (
      <span
        role={readOnly ? undefined : "button"}
        tabIndex={readOnly ? undefined : 0}
        onClick={() => !readOnly && open()}
        onKeyDown={(e) => {
          if (readOnly) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        }}
        className={cn(
          className,
          !readOnly &&
            "cursor-text rounded-sm hover:bg-[color-mix(in_srgb,var(--raised)_20%,transparent)] focus:bg-[color-mix(in_srgb,var(--raised)_30%,transparent)] focus:outline-none active:bg-[color-mix(in_srgb,var(--raised)_20%,transparent)]"
        )}
        aria-label={readOnly ? undefined : `Edit: ${label}`}
      >
        {empty ? (
          <span className="italic text-[color:var(--mute)]">{placeholder}</span>
        ) : (
          <MathText text={value} />
        )}
      </span>
    );
  }

  return (
    <span className="block">
      <textarea
        ref={textareaRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        aria-label={label}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            void commit();
          }
          if (e.key === "Escape") {
            e.preventDefault();
            leaving(cancel);
          }
        }}
        disabled={saving}
        placeholder={placeholder}
        rows={1}
        className={cn(
          className,
          "block w-full resize-none overflow-hidden rounded-md border border-[color-mix(in_srgb,var(--accent)_60%,transparent)] bg-[color:var(--sunk)] px-2 py-1 font-mono text-[14px] text-[color:var(--ink)]",
          error && "border-[color-mix(in_srgb,var(--late)_40%,transparent)]"
        )}
      />
      <span className="mt-1.5 flex flex-wrap items-center gap-2 font-sans text-[12px] font-normal leading-normal text-[color:var(--mute)]">
        <button
          type="button"
          className="wb-btn"
          data-variant="primary"
          disabled={saving || draft === was}
          onClick={() => void commit()}
        >
          {saving && <Loader2 className="h-3 w-3 animate-spin" />}
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" className="wb-btn" disabled={saving} onClick={() => leaving(cancel)}>
          Cancel
        </button>
        <span>
          <kbd className="rounded bg-[color:var(--raised)] px-1 font-mono">⌘↵</kbd> saves too. Keep
          signs such as $ and &lt;i&gt;: they make the math and the italics.
        </span>
        {error && (
          <span role="alert" className="text-[color:var(--late)]">
            {error}
          </span>
        )}
      </span>
    </span>
  );
}
