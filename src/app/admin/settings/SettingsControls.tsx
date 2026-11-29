"use client";

// Settings' controls: the generated-questions switch (a springy switch, left to right) and View as.
import { motion } from "framer-motion";
import { useState, useTransition } from "react";
import { POP, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { useStill } from "@/lib/painting/useStill";
import { actionSetImpersonation } from "../impersonation-actions";
import { setHideGenerated } from "../generated/actions";
import { Toast, useAction } from "../_portal/client";
import ui from "../_portal/admin.module.css";
import st from "./settings.module.css";

export function HideGeneratedSwitch({ hidden }: { hidden: boolean }) {
  const still = useStill();
  const [on, setOn] = useState(hidden);
  const { run, pending, said } = useAction();
  const flip = () => {
    const next = !on;
    setOn(next);
    run(
      async () => {
        const r = await setHideGenerated({ hidden: next });
        return r.ok
          ? {
              ok: true,
              message: next ? "Generated questions hidden." : "Generated questions shown.",
            }
          : r;
      },
      (r) => {
        if (!r.ok) setOn(!next);
      }
    );
  };
  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        className={st.switch}
        disabled={pending}
        onClick={flip}
      >
        <span className={st.label}>Hide generated questions from students</span>
        <span className={st.track} data-on={on || undefined}>
          <motion.span className={st.knob} layout transition={still ? STILL : POP} />
        </span>
      </button>
      <Toast said={said} />
    </>
  );
}

export function ViewAs() {
  const [pending, start] = useTransition();
  return (
    <div className={ui.actions}>
      {(["student", "parent", "tutor"] as const).map((r) => (
        <button
          key={r}
          type="button"
          className={ui.btn}
          data-kind="small"
          disabled={pending}
          onClick={() => start(() => actionSetImpersonation(r))}
        >
          {r === "student" ? "A student" : r === "parent" ? "A parent" : "A tutor"}
        </button>
      ))}
    </div>
  );
}
