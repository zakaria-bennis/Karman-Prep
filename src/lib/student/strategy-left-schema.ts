// What the server accepts and reads back of a strategy quiz left halfway (strategy-left.ts).
import { z } from "zod";
import type { KeptLeft } from "./strategy-left";

export const leftSchema = z
  .object({
    of: z.string().min(1).max(12),
    answers: z
      .array(z.enum(["A", "B", "C", "D"]).nullable())
      .min(1)
      .max(5),
    index: z.number().int().min(0).max(4),
  })
  .strict() satisfies z.ZodType<KeptLeft>;
