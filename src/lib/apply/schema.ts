// The server's own check of what the page sends, on the same rules as the screen (rules.ts).
import { z } from "zod";
import { savedName } from "@/lib/marketing/lead-rules";
import { ASKED, type Field, type FieldKey } from "./ask";
import { KINDS, okStart, STEPS, SUBJECTS } from "./rules";
import { TOKEN } from "./token-shape";

/** The fields of every screen, by name. */
export const FIELDS = Object.fromEntries(
  ASKED.flatMap((x) => x.fields.map((f) => [f.k, f]))
) as Record<FieldKey, Field>;

/** An answer that is being filled in: nothing yet, or one that can be right. A half-typed email is left for later. */
const answer = (f: Field) => {
  if (f.kind === "pick") return z.string().refine((v) => !v || f.of.includes(v));
  if (f.kind === "week") return z.array(z.string().max(20)).max(21);
  if (f.kind === "date") return z.string().refine((v) => !v || okStart(v));
  return z
    .string()
    .max(f.type === "email" ? 254 : f.type === "tel" ? 24 : 60)
    .transform((v) => (f.type ? v.trim() : savedName(v)));
};
export const answersSchema = z
  .object({
    ...(Object.fromEntries(
      Object.values(FIELDS).map((f) => [f.k, answer(f).optional()])
    ) as unknown as Record<FieldKey, z.ZodOptional<z.ZodType<string | string[]>>>),
    adult: z.boolean().optional(),
    zone: z
      .string()
      .max(60)
      .regex(/^[A-Za-z0-9_+/-]*$/)
      .optional(),
  })
  .strict();

export const beginSchema = z.object({
  answers: answersSchema,
  /** A hidden field people never see; anything in it means a bot filled the form. */
  website: z.literal(""),
});
export const saveSchema = z.object({
  rev: z.number().int().min(0),
  step: z.enum(STEPS as [string, ...string[]]),
  answers: answersSchema,
});
export const fileSchema = z.object({
  kind: z.enum(KINDS),
  name: z.string().max(400),
  size: z.number().int().positive(),
});
export const lessonSchema = z.object({ of: z.enum(SUBJECTS) });
export const finishSchema = z.object({ id: z.uuid(), count: z.number().int().min(1).max(60) });
export const idSchema = z.object({ id: z.uuid() });
export const tokenSchema = z.object({ token: z.string().regex(TOKEN) });
export const pageSchema = z.object({ token: z.string().max(80) });
export const bookSchema = pageSchema.extend({ at: z.iso.datetime({ offset: true }) });
