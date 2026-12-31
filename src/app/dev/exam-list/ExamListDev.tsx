"use client";
import { useState } from "react";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { ExamList } from "@/components/learn/exam/ExamList";
import { EXAM_INTRO_SEEN } from "@/components/learn/exam/ExamIntro";
import { FlowStage } from "@/components/quiz-flows/FlowStage";
import type { ExamsPage } from "@/lib/exams/left-to-fix";

export default function ExamListDev({
  data,
  asOf,
  night,
  first,
}: {
  /** Null: the list did not load. It is then asked for, as on the real page. */
  data: ExamsPage | null;
  asOf: number;
  night: boolean;
  /** Forget that the first-visit card was seen, so it shows again. */
  first: boolean;
}) {
  useMode(night, false);
  // before the page's own effects run, so the card reads an empty store
  useState(() => {
    if (first && typeof window !== "undefined") window.localStorage.removeItem(EXAM_INTRO_SEEN);
  });
  return (
    <FlowStage back={{ href: "/dashboard/student?page=library", label: "Library" }}>
      <ExamList canTest={false} initial={data} asOf={asOf} fixed={data !== null} />
    </FlowStage>
  );
}
