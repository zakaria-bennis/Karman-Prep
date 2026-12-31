// The name a run keeps when it is the work a teacher gave a class (src/lib/school/homework.ts), by the
// assignment's id. Pure, safe on the client and the server.
const SCOPE = "class:";

export const classScope = (assignmentId: string) => `${SCOPE}${assignmentId}`;

/** Whether a run is work the whole class shares: its questions keep their own letters for everyone. */
export const isClassScope = (scope: string | null | undefined): boolean =>
  !!scope?.startsWith(SCOPE);

/** The assignment a run's name says it is of; null for any other run. */
export const assignmentOfScope = (scope: string | null | undefined): string | null =>
  isClassScope(scope) ? scope!.slice(SCOPE.length) : null;
