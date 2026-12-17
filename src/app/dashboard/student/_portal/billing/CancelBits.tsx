"use client";

// The cancel step's parts: the reasons (one is picked, one to a line) and the optional note.
import { CANCEL_REASONS, NOTE_MAX, type CancelReason } from "@/lib/portal/billing-model";
import { Pick } from "../settingsControls";
import own from "./billing.module.css";
import { REASON_WORDS, WORDS } from "./words";

export function Reasons({
  value,
  onChange,
}: {
  value: CancelReason | null;
  onChange: (reason: CancelReason) => void;
}) {
  return (
    <Pick
      label={WORDS.why}
      value={value}
      options={CANCEL_REASONS.map((r) => ({ value: r, label: REASON_WORDS[r] }))}
      onChange={(r) => r && onChange(r)}
    />
  );
}

export function Note({ value, onChange }: { value: string; onChange: (note: string) => void }) {
  return (
    <label className={own.note}>
      <span>{WORDS.note}</span>
      <textarea
        rows={3}
        maxLength={NOTE_MAX}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
