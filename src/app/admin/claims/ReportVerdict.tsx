"use client";

// Real or fake, for an uploaded score report (the store's own action checks the admin role).
import { actionReviewReport } from "@/lib/score-reports/actions";
import { failedFor, saidFor } from "@/lib/score-reports/review-words";
import { Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";

export default function ReportVerdict({
  id,
  shownTotal,
}: {
  id: string;
  shownTotal: number | null;
}) {
  const { run, pending, said } = useAction();
  const decide = (verdict: "real" | "fake") =>
    run(async () => {
      const r = await actionReviewReport({ id, verdict, shownTotal });
      if (!r.ok) return { ok: false, error: failedFor(r) };
      return { ok: true, message: saidFor(verdict, r) };
    });
  return (
    <span className={ui.actions}>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        disabled={pending}
        onClick={() => decide("real")}
      >
        Real
      </button>
      <button
        type="button"
        className={ui.btn}
        data-kind="danger"
        style={{ minHeight: 36 }}
        disabled={pending}
        onClick={() => decide("fake")}
      >
        Fake
      </button>
      <Toast said={said} />
    </span>
  );
}
