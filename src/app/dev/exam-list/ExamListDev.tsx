"use client";
import { useState } from "react";
import { useMode } from "@/app/dashboard/student/_portal/useShellEffects";
import { ExamList } from "@/components/learn/exam/ExamList";
import { FlowStage } from "@/components/quiz-flows/FlowStage";
import type { ExamList as ExamListData } from "@/lib/exams/service";

export default function ExamListDev({
  data,
  night,
  first,
}: {
  data: ExamListData;
  night: boolean;
  /** Forget that the Saturday card was seen, so it shows again. */
  first: boolean;
}) {
  useMode(night, false);
  // before the page's own effects run, so the card reads an empty store
  useState(() => {
    if (first && typeof window !== "undefined") window.localStorage.removeItem("kp:exam-day-seen");
  });
  return (
    <FlowStage back={{ href: "/dashboard/student?page=library", label: "Library" }}>
      <ExamList canTest={false} initial={data} fixed />
    </FlowStage>
  );
}
