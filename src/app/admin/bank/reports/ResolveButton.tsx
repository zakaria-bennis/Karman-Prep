"use client";

import { resolveFlag } from "../actions";
import { Confirm, Toast, useAction } from "../../_portal/client";
import { resolveStudentReport } from "./actions";

/** "Dealt with": a student's report, or an import flag. */
export default function ResolveButton({
  id,
  kind,
  questionId,
}: {
  id: string;
  kind: "student" | "import";
  questionId: string;
}) {
  const { run, pending, said } = useAction();
  return (
    <>
      <Confirm
        disabled={pending}
        sure="Dealt with?"
        onConfirm={() =>
          run(async () => {
            if (kind === "student") return resolveStudentReport({ reportId: id });
            const r = await resolveFlag({ flagId: id, questionId });
            return r.ok ? { ok: true, message: "Marked as dealt with." } : r;
          })
        }
      >
        Done
      </Confirm>
      <Toast said={said} />
    </>
  );
}
