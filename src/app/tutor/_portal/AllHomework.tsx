"use client";

// Homework, an outside tutor's: every student on their code, what each has set, and what to set next
// (Assign.tsx, which a Karman tutor opens from a class or a student).
import kit from "@/components/portal-kit/kit.module.css";
import { glass } from "@/components/portal-kit/kit";
import Assign from "./Assign";
import { Empty, Head } from "./Bits";
import type { Go } from "./go";
import { PlanOff, planOff } from "./PlanOff";
import { useTutor } from "./tutorData";
import s from "./student.module.css";
import t from "./tutor.module.css";

export default function AllHomework({ onGo }: { onGo: Go }) {
  const data = useTutor();
  const { students } = data;
  if (students.length === 0)
    return (
      <div className={t.page}>
        <Head title="Homework" />
        <section className={`${glass} ${s.panel}`}>
          <Empty
            title="No students yet"
            line="Once a student is on your code, set their work here."
          >
            <button type="button" className={kit.go} onClick={() => onGo({ page: "code" })}>
              Share your code
            </button>
          </Empty>
        </section>
      </div>
    );
  if (planOff(data))
    return (
      <div className={t.page}>
        <Head title="Homework" />
        <section className={`${glass} ${s.panel}`}>
          <PlanOff onGo={onGo} />
        </section>
      </div>
    );
  // whoever has nothing to do comes first
  const first = students.find((x) => x.homeworkOpen === 0) ?? students[0];
  return (
    <Assign
      title="Homework"
      source={{ clerkIds: students.map((x) => x.clerkId).slice(0, 40) }}
      start={first.id}
    />
  );
}
