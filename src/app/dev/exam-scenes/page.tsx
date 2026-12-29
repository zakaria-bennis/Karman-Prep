"use client";

// A dev-only look at a scene on the real exam card, before it is on Today.
//   /dev/exam-scenes?scene=northern-lights&left=6&light=night&exam=3   `left`: the days left
import { notFound, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo } from "react";
import { ExamBanner } from "@/app/dashboard/student/_portal/HomeworkBits";
import { SCENES } from "@/app/dashboard/student/_portal/exam-scenes/scenes";
import homework from "@/app/dashboard/student/_portal/homework.module.css";
import library from "@/app/dashboard/student/_portal/library.module.css";
import { portalFontVars } from "@/components/portal/fonts";

const DAY = 24 * 60 * 60 * 1000;

function Look() {
  const q = useSearchParams();
  const exam = Number(q.get("exam")) || 3;
  const left = Number(q.get("left") ?? 0);
  const light = q.get("light") === "day" ? "light" : "dark";
  const due = useMemo(() => new Date(Date.now() + left * DAY + (left ? 60_000 : -60_000)), [left]);
  useEffect(() => {
    document.documentElement.setAttribute("data-kp-mode", light);
  }, [light]);
  return (
    <main
      className={`${portalFontVars} ${library.library} ${homework.homework}`}
      style={{
        fontFamily: "var(--font-hanken), sans-serif",
        ["--font-serif" as string]: "var(--font-young-serif), serif",
      }}
    >
      <ExamBanner
        opens={0}
        closes={Infinity}
        name={[`Full-length exam ${exam}`, `Exam ${exam}`]}
        number={exam}
        scene={SCENES.find((s) => s.id === q.get("scene")) ?? SCENES[0]}
        open={false}
        due={due}
        character={false}
      />
    </main>
  );
}

export default function ExamScenesDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense>
      <Look />
    </Suspense>
  );
}
