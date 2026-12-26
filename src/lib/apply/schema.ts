// The server's own check of an application, on the same rules as the screen (rules.ts).
import { z } from "zod";
import { APPLY_ERRORS, APPLY_RULES, type ApplyField, type ApplyFile } from "./rules";

const field = (k: ApplyField) =>
  z
    .string({ message: APPLY_ERRORS[k] })
    .max(4000, { message: APPLY_ERRORS[k] })
    .refine((v) => !APPLY_RULES[k](v), { message: APPLY_ERRORS[k] });
/** One line: control and invisible characters are dropped. */
const oneLine = (v: string) =>
  v
    .replace(/[\p{C}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export const aboutSchema = z.object({
  name: field("name").transform(oneLine),
  email: field("email").transform((v) => v.trim().toLowerCase()),
  phone: field("phone").transform((v) => v.trim() || null),
  adult: field("adult"),
  /** A hidden field people never see; anything in it means a bot filled the form. */
  website: z.literal("").optional(),
});

export const teachingSchema = z.object({
  occupation: field("occupation"),
  subjects: field("subjects"),
  score: field("score").transform((v) => (v.trim() ? Number(v) : null)),
  experience: field("experience").transform((v) => v.trim()),
});

/** Which application, and the key only its own browser has. */
export const ownSchema = z.object({ id: z.uuid(), key: z.uuid() });

export const fileSchema = z.object({
  kind: z.enum(["resume", "video"]) satisfies z.ZodType<ApplyFile>,
  size: z.number().int().positive(),
  type: z.string().max(120),
});
