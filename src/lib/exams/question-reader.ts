import { keptExamQuestions } from "./kept-questions";
import type { ExamQuestion } from "./questions";

export type ReadQuestions = (ids: readonly string[]) => Promise<Map<string, ExamQuestion>>;

/** Reads an exam's questions, each one once however often it is asked for. Made for one request, which
 *  grades a module, chooses the next one from it and shows a module (service.ts). */
export function questionReader(): ReadQuestions {
  const reads = new Map<string, ReturnType<ReadQuestions>>();
  return async (ids) => {
    const missing = ids.filter((id) => !reads.has(id));
    if (missing.length) {
      const read = keptExamQuestions(missing);
      for (const id of missing) reads.set(id, read);
      // one that failed is asked for again the next time
      read.catch(() => missing.forEach((id) => reads.delete(id)));
    }
    const found = await Promise.all(ids.map((id) => reads.get(id)!));
    return new Map(
      ids.flatMap((id, i) => {
        const question = found[i].get(id);
        return question ? [[id, question] as const] : [];
      })
    );
  };
}
