"use client";

// Real or fake, for an uploaded score report (the store's own action checks the admin role). It waits a moment with
// Undo beside it, because once saved it may set a guarantee's start or email the student.
import { failedFor, saidFor } from "@/lib/score-reports/review-words";
import { Toast, useAction, type Result } from "../_portal/client";
import { Held, useHeld } from "../_portal/held";
import { saveLate } from "../_portal/late";
import ui from "../_portal/admin.module.css";
import { reviewReport } from "./actions";

export default function ReportVerdict({
  id,
  shownTotal,
}: {
  id: string;
  shownTotal: number | null;
}) {
  const { run, pending, said } = useAction();
  const review = async (verdict: "real" | "fake"): Promise<Result> => {
    const r = await reviewReport({ id, verdict, shownTotal });
    if (!r.ok) return { ok: false, error: failedFor(r) };
    return { ok: true, message: saidFor(verdict, r) };
  };
  const decide = (verdict: "real" | "fake", left: boolean) =>
    left
      ? void saveLate(review(verdict), `A score report was not marked ${verdict}.`)
      : run(() => review(verdict));
  const { held, hold, undo } = useHeld<"real" | "fake">(decide);
  if (held) return <Held words={`Marked ${held}`} onUndo={undo} />;
  return (
    <span className={ui.actions}>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        disabled={pending}
        onClick={() => hold("real")}
      >
        Real
      </button>
      <button
        type="button"
        className={ui.btn}
        data-kind="danger"
        style={{ minHeight: 36, padding: "0 14px", fontSize: 14 }}
        disabled={pending}
        onClick={() => hold("fake")}
      >
        Fake
      </button>
      <Toast said={said} />
    </span>
  );
}
