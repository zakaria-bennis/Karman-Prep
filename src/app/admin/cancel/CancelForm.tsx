"use client";

// Why, then the button, which asks once more by name. What went wrong stays on the page, not only in the toast.
import { useState } from "react";
import { Confirm, Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";
import { cancelSeatNow } from "./actions";

export function CancelForm({
  checkout,
  shownBack,
  sure,
  halfway,
}: {
  checkout: string;
  /** The cents to give back, as the page shows them. */
  shownBack: number;
  /** "Yes, cancel Maya's seat". */
  sure: string;
  /** A cancel that stopped before its end: its reason may be kept already. */
  halfway: boolean;
}) {
  const { run, pending, said } = useAction();
  const [why, setWhy] = useState("");
  const [wrong, setWrong] = useState<string | null>(null);
  return (
    <div className={ui.stack}>
      <label className={ui.field}>
        <span>Why (only you see this)</span>
        <input
          className={ui.input}
          value={why}
          onChange={(e) => setWhy(e.target.value)}
          placeholder="The family asked by email"
          maxLength={300}
        />
      </label>
      <span className={ui.actions}>
        <Confirm
          kind="danger"
          sure={sure}
          disabled={pending || why.trim().length < 3}
          onConfirm={() =>
            run(
              () => cancelSeatNow({ checkout, why, shownBack }),
              (r) => setWrong(r.ok ? null : r.error)
            )
          }
        >
          {pending ? "Canceling" : halfway ? "Finish canceling" : "Cancel it"}
        </Confirm>
      </span>
      {wrong && (
        <p className={ui.note} role="alert">
          {wrong}
        </p>
      )}
      <Toast said={said} />
    </div>
  );
}
