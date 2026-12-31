// The math and English classes as a form may send them. Apart from classes.ts, which runs in the browser too and must
// not bring Zod there.
import { z } from "zod";
import { ENGLISH_IDS, MATH_IDS } from "./classes";

export const classesSchema = z
  .object({ math: z.enum(MATH_IDS).nullable(), english: z.enum(ENGLISH_IDS).nullable() })
  .strict();
