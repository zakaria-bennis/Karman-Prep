"use client";

import { Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";
import { snapshotNow } from "./actions";

export default function SnapshotButton() {
  const { run, pending, said } = useAction();
  return (
    <>
      <button
        type="button"
        className={ui.btn}
        data-kind="small"
        disabled={pending}
        onClick={() => run(snapshotNow)}
        style={{ justifySelf: "start" }}
      >
        {pending ? "Saving" : "Save today's point"}
      </button>
      <Toast said={said} />
    </>
  );
}
