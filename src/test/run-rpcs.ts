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
      return run ? structuredClone({ ...run, question: found?.question ?? null, answers }) : null;
    },
  };
}
