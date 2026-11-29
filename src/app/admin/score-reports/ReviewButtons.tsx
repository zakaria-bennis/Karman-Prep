"use client";

// Real or fake: an admin's decision on one score report, which settles the automatic check.
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { WbPill } from "@/components/admin/workbench";
import { actionReviewReport } from "@/lib/score-reports/actions";

export function ReviewButtons({ id, verdict }: { id: string; verdict: "real" | "fake" | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const decide = (next: "real" | "fake") =>
    start(async () => {
      await actionReviewReport({ id, verdict: next });
      router.refresh();
    });
  return (
    <div className="wb-actions">
      {verdict ? (
        <WbPill tone={verdict === "real" ? "ok" : "fail"}>
          {verdict === "real" ? "Real" : "Fake"}
        </WbPill>
      ) : null}
      <button className="wb-btn" type="button" disabled={busy} onClick={() => decide("real")}>
        Real
      </button>
      <button className="wb-btn" type="button" disabled={busy} onClick={() => decide("fake")}>
        Fake
      </button>
    </div>
  );
}
