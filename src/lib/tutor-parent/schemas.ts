// What a tutor sends in a chat with a parent, checked on the server. Apart from model.ts, which the browser reads too:
// Zod would travel with every page for nothing.
import { z } from "zod";

export const chatOf = z.object({ parentId: z.string().uuid(), studentId: z.string().uuid() });
export type ChatOf = z.output<typeof chatOf>;
export const tutorSays = chatOf.extend({
  body: z
    .string()
    .transform((s) => s.replace(/\r\n/g, "\n").trim())
    .pipe(
      z.string().min(1, "Write a short message first.").max(4000, "Keep it under 4,000 characters.")
    ),
});
