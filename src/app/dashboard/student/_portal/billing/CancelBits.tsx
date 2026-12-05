"use client";

// The parts of the cancel step the three designs share: the reasons (one is picked) and the
// optional note. Each design lays the reasons out its own way.
import { CANCEL_REASONS, NOTE_MAX, type CancelReason } from "@/lib/portal/billing-model";
import { Pick } from "../settingsControls";
import { tick } from "../sound";
import own from "./billing.module.css";
import { REASON_WORDS, WORDS } from "./words";

export function Reasons({
  value,
  onChange,
  look,
}: {
  value: CancelReason | null;
  onChange: (reason: CancelReason) => void;
  /** one to a line with a round tick, pills that wrap, or two columns of tiles */
  look: "list" | "chips" | "tiles";
}) {
  if (look === "list")
    return (
      <Pick
        label={WORDS.why}
        value={value}
        options={CANCEL_REASONS.map((r) => ({ value: r, label: REASON_WORDS[r] }))}
        onChange={(r) => r && onChange(r)}
      />
    );
  return (
    <div role="radiogroup" aria-label={WORDS.why} className={own[look]}>
      {CANCEL_REASONS.map((r) => (
        <button
          key={r}
          type="button"
          role="radio"
          aria-checked={value === r}
          onClick={() => {
            tick();
            onChange(r);
          }}
        >
          {REASON_WORDS[r]}
        </button>
      ))}
    </div>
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
