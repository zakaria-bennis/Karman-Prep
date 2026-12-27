"use client";
// Looks once, on the portal's first appearance after a load, whether this tab had an activity open. Nearly always it
// had not, and nothing more loads; if it had, ResumePlay brings the student back into it.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { usePortalData } from "../portalData";
import { anythingKept, firstLook, sayLooked } from "./resumeLook";

const ResumePlay = dynamic(() => import("./ResumePlay").then((m) => m.ResumePlay), { ssr: false });

export function ResumeIfKept() {
  const viewer = usePortalData()?.viewer;
  const [kept, setKept] = useState(false);
  useEffect(() => {
    if (!viewer) return;
    if (anythingKept()) setKept(true);
    else if (firstLook()) sayLooked("none");
  }, [viewer]);
  return kept ? <ResumePlay /> : null;
}
