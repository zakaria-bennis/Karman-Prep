// What Today shows of a tutor's tasks: at most five lines, however many students there are. Tasks of one kind
// that would fill the page stand together on one line. Pure, so it is unit-tested (urgent.test.ts).
import type { Task } from "./tasks";

/** The most lines before "Show all". */
export const SHOWN = 5;
/** How many of a kind stand on their own before the rest share a line. The others are one line from two up. */
const ALONE: Partial<Record<Task["kind"], number>> = {
  owed: 0,
  status: 2,
  parent: 2,
  chat: 2,
  flag: 0,
};

export type Kind = "owed" | "status" | "parent" | "chat" | "flag";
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

/** "Yuna, Ruby, Owen and 8 more": each name once, and everyone else counted, two who share a first name
 *  too, so the line adds up to the number above it. Someone there for two things is one person. */
export function someOf(people: readonly { id: string; name: string }[], most = 3): string {
  const all = [...new Map(people.map((p) => [p.id, p.name])).values()];
  const names = [...new Set(all)].slice(0, most);
  const more = all.length - names.length;
  if (more > 0) return `${names.join(", ")} and ${more} more`;
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
    : (names[0] ?? "");
}
