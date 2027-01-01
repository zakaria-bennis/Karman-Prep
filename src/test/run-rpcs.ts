// The saved quizzes' database functions (supabase/migrations/20270101010000_question_past.sql) over in-memory
// tables. The real ones are tested on Postgres in src/lib/assembler/question-past.pg.test.ts.
type Args = Record<string, unknown>;

export function runRpcs(tables: Record<string, Args[]>): Record<string, (args: Args) => unknown> {
  /** Here a question never changed since it was asked. */
  const asAsked = (args: Args) =>
    (args.p_ids as string[]).flatMap((id, i) => {
      const question = (tables.quiz_questions ?? []).find((q) => q.id === id);
      const choices = (tables.answer_choices ?? []).filter((c) => c.question_id === id);
      return question ? [{ n: i + 1, question: { answer_choices: choices, ...question } }] : [];
    });
  return {
    questions_as_asked: asAsked,
    run_with_question: (args) => {
      const run = (tables.quiz_runs ?? []).find(
        (r) => r.id === args.p_run && r.student_id === args.p_student
      );
      const [found] = asAsked({ p_ids: [args.p_question] });
      const answers = (tables.quiz_run_responses ?? [])
        .filter((a) => a.run_id === args.p_run)
        .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
      if (!run) return null;
      const mine = (tables.quiz_run_responses ?? []).filter((a) => a.student_id === args.p_student);
      const handedIn = (a: Args) => {
        const of = (tables.quiz_runs ?? []).find((r) => r.id === a.run_id);
        const grading = (of?.form as Args | undefined)?.grading;
        return ["time-trial", "diagnostic"].includes(String(of?.kind)) || grading === "end";
      };
      const within = (minutes: number) =>
        mine.filter(
          (a) => !handedIn(a) && Date.parse(String(a.answered_at)) >= Date.now() - minutes * 60_000
        ).length;
      const may = (run.snapshots as { q?: string; student?: { id: string } }[]).map(
        (x) => x.q ?? x.student?.id
      );
      const seen = mine
        .filter((a) => may.includes(a.question_id as string))
        .sort((a, b) => Date.parse(String(a.answered_at)) - Date.parse(String(b.answered_at)))
        .map((a) => [a.question_id, a.answered_at]);
      return structuredClone({
        ...run,
        question: found?.question ?? null,
        answers,
        levels: (tables.student_skill_levels ?? []).filter((l) => l.student_id === args.p_student),
        pace: [within(1), within(15), within(60)],
        seen: (run.form as Args)?.adaptive && !run.completed_at ? Object.fromEntries(seen) : null,
      });
    },
  };
}
