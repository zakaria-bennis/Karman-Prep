// What deleting an outside tutor ends for their students, in the words the founder reads before he presses.
export interface EndsForStudents {
  /** On their code now. */
  students: number;
  /** Still to come. */
  sessions: number;
}

/** Null when it ends nothing for anybody. */
export function endsWords(ends: EndsForStudents | null): string | null {
  if (!ends)
    return "We could not check their students just now. If they have students on their code, those students lose Pro at once, and their sessions to come are deleted.";
  const { students, sessions } = ends;
  const parts = [
    students === 1
      ? "The 1 student on their code loses the Pro it gives them, at once."
      : students > 1
        ? `The ${students} students on their code lose the Pro it gives them, at once.`
        : null,
    sessions === 1
      ? "The 1 session they have coming up is deleted."
      : sessions > 1
        ? `The ${sessions} sessions they have coming up are deleted.`
        : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : null;
}
