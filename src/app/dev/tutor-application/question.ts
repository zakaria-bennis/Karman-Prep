"use server";
// Hands out one question, and only when the recording has begun: until then there is no question in the page, in its
// code or in anything it has loaded. The mockup already works this way; the real one adds what is written in
// prototypes/tutor-application/README.md (the attempt is kept, one question to an attempt, and the bank's own question).
import { z } from "zod";
import type { StudentQuizQuestion } from "@/types/quiz";
import { QUESTIONS } from "./questions";

const Asked = z.object({
  of: z.enum(["reading", "math"]),
  had: z.array(z.string().max(40)).max(20),
});

export async function askQuestion(input: unknown): Promise<StudentQuizQuestion | null> {
  if (process.env.NODE_ENV === "production") return null;
  const asked = Asked.safeParse(input);
  if (!asked.success) return null;
  const { of, had } = asked.data;
  const all = QUESTIONS.filter((q) => q.subject === of);
  const fresh = all.filter((q) => !had.includes(q.id));
  const from = fresh.length ? fresh : all.filter((q) => q.id !== had.at(-1));
  return from[Math.floor(Math.random() * from.length)] ?? null;
}
