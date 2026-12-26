"use client";

// A bank question drawn inside a row, read when the row opens. The quiz's own parts are a lot of code,
// so they come only then too.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import type { Shown } from "@/lib/admin/portal/as-student";
import op from "../_portal/opens.module.css";
import { questionAsStudent } from "./reports/actions";

const Wait = () => <div className={op.wait} role="status" aria-label="Loading" />;
const AsStudent = dynamic(() => import("./AsStudent"), { loading: Wait });

const bankQuestion = (id: string) => questionAsStudent({ questionId: id });

export default function QuestionHere({
  id,
  read = bankQuestion,
}: {
  id: string;
  /** How it is read by that id. The same function each time, or it is read again and again. */
  read?: (id: string) => Promise<Shown | null>;
}) {
  const [shown, setShown] = useState<Shown | null | "reading">("reading");
  useEffect(() => {
    let on = true;
    read(id).then(
      (q) => on && setShown(q),
      () => on && setShown(null)
    );
    return () => {
      on = false;
    };
  }, [id, read]);
  if (shown === "reading") return <Wait />;
  if (!shown) return <Say tone="problem">The question didn&rsquo;t load.</Say>;
  return <AsStudent {...shown} />;
}
