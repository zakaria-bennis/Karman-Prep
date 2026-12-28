"use client";
// Looks once, on the portal's first appearance after a load, whether this tab had an activity open. Nearly always it
// had not, and nothing more loads; if it had, ResumePlay brings the student back into it.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { usePlayViewer } from "./playViewer";
import { anythingKept, examReviewKept, firstLook, sayLooked } from "./resumeLook";

const ResumePlay = dynamic(() => import("./ResumePlay").then((m) => m.ResumePlay), { ssr: false });

export function ResumeIfKept({
  examOnly = false,
  onClosed,
}: {
  /** On the exam pages: only the review of an exam's mistakes comes back there. Anything else stays kept
   *  for the portal, so it never opens over an exam. */
  examOnly?: boolean;
  onClosed?: () => void;
}) {
  const viewer = usePlayViewer();
  const [kept, setKept] = useState(false);
  useEffect(() => {
    if (!viewer) return;
    if (examOnly ? examReviewKept() : anythingKept()) setKept(true);
    else if (!(examOnly && anythingKept()) && firstLook()) sayLooked("none");
  }, [viewer, examOnly]);
  return kept ? <ResumePlay onClosed={onClosed} /> : null;
}
