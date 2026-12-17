/*
 * The one gate between generated questions and students (founder, 2026-12-02). The rule lives in the
 * database, public.servable() (migration 20261202030000): a question may reach a student only when it
 * is not generated, or it is graded and the admin's show_graded_generated switch is on. An ungraded
 * generated question is never served, whatever any switch says.
 *
 * Every read of quiz_questions that serves a student applies `servableOnly`. gate.test.ts fails when a
 * read outside the admin's own pages does not.
 */

/** The PostgREST computed column behind public.servable(quiz_questions). */
export const SERVABLE = "servable";

type Gated<Q> = { eq: (column: string, value: boolean) => Q };

/** Narrow a quiz_questions read to the rows a student may be served. */
export function servableOnly<Q extends Gated<Q>>(query: Q): Q {
  return query.eq(SERVABLE, true);
}
