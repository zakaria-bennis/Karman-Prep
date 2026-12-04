// What a play scope may be, checked with Zod: one of the 72 skills, a domain, or a section. Shared by
// the play actions (src/app/learn/play-actions.ts) and the page reads (src/app/api/play/state).
import { z } from "zod";
import { isSkill72Id } from "@/lib/skills/ids72";
import type { PlayScope } from "./types";

export const skill72IdSchema = z.string().refine(isSkill72Id, "Unknown skill");

export const scopeSchema: z.ZodType<PlayScope> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("skill"), skillId: skill72IdSchema }),
  z.object({ kind: z.literal("domain"), domain: z.string().min(2).max(80) }),
  z.object({ kind: z.literal("section"), section: z.enum(["Reading and Writing", "Math"]) }),
]);
