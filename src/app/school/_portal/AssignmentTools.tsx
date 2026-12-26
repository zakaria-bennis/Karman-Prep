"use client";
// Takes an assignment off its students' Homework, once the teacher has said so twice.
import { useRouter } from "next/navigation";
import { cancelAssignment } from "../actions";
import { Ask } from "./Ask";
import s from "./school.module.css";

export function AssignmentTools({ assignmentId, title }: { assignmentId: string; title: string }) {
  const router = useRouter();
  return (
    <Ask
      title="Take it off?"
      yes="Take it off"
      act={() => cancelAssignment({ assignmentId })}
      after={() => router.push("/school/homework")}
      trigger={(ask) => (
        <button type="button" className={s.minor} data-tone="danger" onClick={ask}>
          Take it off
        </button>
      )}
    >
      {title} leaves everyone&apos;s Homework. What they already did still counts for them.
    </Ask>
  );
}
