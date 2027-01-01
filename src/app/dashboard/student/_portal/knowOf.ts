// What the account knows about a student's skills, for picking the one to work on (src/lib/skills/work-on.ts).
import type { PortalData } from "@/lib/portal/data";

export const knowOf = (data: Pick<PortalData, "reinforce" | "homework" | "skills">) => ({
  costly: data.reinforce.map((r) => r.skillId),
  focus: data.homework?.plan?.focus,
  levels: Object.fromEntries(Object.entries(data.skills).map(([name, s]) => [name, s.level])),
  tried: Object.entries(data.skills).flatMap(([name, s]) => (s.tried ? [name] : [])),
});
