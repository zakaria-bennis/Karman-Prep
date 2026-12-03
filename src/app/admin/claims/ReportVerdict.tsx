"use client";

// Real or fake, for an uploaded score report (the store's own action checks the admin role).
import { actionReviewReport } from "@/lib/score-reports/actions";
import { Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";

export default function ReportVerdict({ id }: { id: string }) {
  const { run, pending, said } = useAction();
  const decide = (verdict: "real" | "fake") =>
    run(async () => {
      const r = await actionReviewReport({ id, verdict });
      return r.ok
        ? { ok: true, message: verdict === "real" ? "Marked real." : "Marked fake." }
        : { ok: false, error: "It could not be saved." };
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
