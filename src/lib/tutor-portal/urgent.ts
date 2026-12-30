// What Today shows of a tutor's tasks: at most five lines, however many students there are. Tasks of one kind
// that would fill the page stand together on one line. Pure, so it is unit-tested (urgent.test.ts).
import type { Task } from "./tasks";

/** The most lines before "Show all". */
export const SHOWN = 5;
/** How many of a kind stand on their own before the rest share a line. The others are one line from two up. */
const ALONE: Partial<Record<Task["kind"], number>> = {
  status: 2,
  parent: 2,
  chat: 2,
  flag: 0,
  homework: 0,
};

export type Kind = "status" | "parent" | "chat" | "flag" | "homework";
export type Line =
  | { id: string; task: Task; group?: undefined; tasks?: undefined }
  | { id: string; group: Kind; tasks: Task[]; task?: undefined };

/** In the order given, the most pressing first. */
export function linesOf(tasks: readonly Task[]): Line[] {
  const lines: Line[] = [];
  const seen = new Map<Task["kind"], number>();
  for (const task of tasks) {
    const alone = ALONE[task.kind];
    const nth = seen.get(task.kind) ?? 0;
    seen.set(task.kind, nth + 1);
    if (alone === undefined || nth < alone) {
      lines.push({ id: task.id, task });
      continue;
    }
    if (nth > alone) continue;
    const rest = tasks.filter((x) => x.kind === task.kind).slice(alone);
    lines.push(
      rest.length === 1
        ? { id: task.id, task }
        : { id: `all ${task.kind}`, group: task.kind as Kind, tasks: rest }
    );
  }
  return lines;
}

/** "Yuna, Ruby, Owen and 8 more": each name once. */
export function someOf(names: readonly string[], most = 3): string {
  const all = [...new Set(names)];
  const more = all.length - most;
  if (more > 0) return `${all.slice(0, most).join(", ")} and ${more} more`;
  return all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : (all[0] ?? "");
}
