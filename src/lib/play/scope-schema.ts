// What a play scope may be, checked with Zod: one of the 72 skills, a domain, or a section. Shared by
// the play actions (src/app/learn/play-actions.ts) and the page reads (src/app/api/play/state).
import { z } from "zod";
import { isSkill72Id, skill72 } from "@/lib/skills/ids72";
import type { PlayScope, TrialScope } from "./types";

export const skill72IdSchema = z.string().refine(isSkill72Id, "Unknown skill");

export const scopeSchema: z.ZodType<PlayScope> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("skill"), skillId: skill72IdSchema }),
  z.object({ kind: z.literal("domain"), domain: z.string().min(2).max(80) }),
  z.object({ kind: z.literal("section"), section: z.enum(["Reading and Writing", "Math"]) }),
]);

export const trialScopeSchema: z.ZodType<TrialScope> = z.union([
  scopeSchema,
  z
    .object({ kind: z.literal("skills"), skillIds: z.array(skill72IdSchema).min(2).max(3) })
    .refine(
      ({ skillIds }) =>
        new Set(skillIds).size === skillIds.length &&
        new Set(skillIds.map((id) => skill72(id)?.section)).size === 1,
      "Different skills of one section"
    ),
]);
