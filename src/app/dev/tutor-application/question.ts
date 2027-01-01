"use server";
// Hands out one question, and only when the recording has begun: until then there is no question in the page, in its
// code or in anything it has loaded. The mockup already works this way; the real one adds what is written in
// prototypes/tutor-application/README.md (the attempt is kept, one question to an attempt, and the bank's own question).
import { z } from "zod";
import { QUESTIONS, type Question } from "./questions";

const Asked = z.object({ had: z.array(z.string().max(40)).max(20) });

export async function askQuestion(input: unknown): Promise<Question | null> {
  if (process.env.NODE_ENV === "production") return null;
  const asked = Asked.safeParse(input);
  if (!asked.success) return null;
  const fresh = QUESTIONS.filter((q) => !asked.data.had.includes(q.id));
  const last = asked.data.had.at(-1);
  const from = fresh.length ? fresh : QUESTIONS.filter((q) => q.id !== last);
  return from[Math.floor(Math.random() * from.length)] ?? null;
}
