"use client";

// The lesson on a skill's page (SkillPage.tsx), from src/lib/lessons, one file per skill, loaded when the
// page opens. It ends with the skill's strategy quiz (founder, 2026-11-20: "the strategy quiz actually
// lives at the end of the lesson").
import { useEffect, useState } from "react";
import { lessonFor, skillIdForName, type SkillLessonData } from "@/lib/lessons";
import { Lesson } from "./lesson/Lesson";
import lessonStyles from "./lesson/lesson.module.css";
import { Say } from "./settingsControls";

type Loaded = { id: string; data: SkillLessonData | null; failed?: boolean };

function Waiting() {
  return (
    <div className={lessonStyles.waiting} aria-label="Loading the lesson" role="status">
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}

export function SkillLesson({ name }: { name: string }) {
  const id = skillIdForName(name) ?? "";
  const [lesson, setLesson] = useState<Loaded | null>(null);

  useEffect(() => {
    let live = true;
    lessonFor(id)
      .then((data) => live && setLesson({ id, data }))
      .catch(() => live && setLesson({ id, data: null, failed: true }));
    return () => {
      live = false;
    };
  }, [id]);

  if (lesson?.id !== id) return <Waiting />;
  if (lesson.failed)
    return <Say tone="problem">This didn&rsquo;t load. Try again in a moment.</Say>;
  if (!lesson.data) return <p className={lessonStyles.missing}>No lesson for {name} yet</p>;
  return <Lesson lesson={lesson.data} />;
}
