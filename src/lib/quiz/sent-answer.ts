// One answer as the quiz sends it: what is saved, and whether the plan's last questions are close (near-limit.ts).
// One schema for both ways in. The saved answer's own takes no field it does not know, and refused every answer
// that said so (blind test, 2027-01-01: Endless stopped at 20 free questions left).
import { z } from "zod";
import { answerSchema } from "@/lib/assembler/runs";

export const sentAnswerSchema = answerSchema.extend({ nearLimit: z.boolean().optional() });
export type SentAnswer = z.input<typeof sentAnswerSchema>;
