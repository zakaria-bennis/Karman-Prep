// What the save action accepts as a change to a student's Settings choices, checked with Zod. The rules themselves
// are in prefs.ts, which the portal carries; this file stays on the server.
import { z } from "zod";
import { PREF_KEYS, PREF_SHAPE, type PrefKey, type Prefs } from "./prefs";

const shape = Object.fromEntries(
  PREF_KEYS.map((key) => [key, z.custom<Prefs[typeof key]>(PREF_SHAPE[key]).optional()])
) as { [K in PrefKey]: z.ZodOptional<z.ZodCustom<Prefs[K], Prefs[K]>> };

/** A change to save: known keys only, each of the right kind and in range, and at least one. */
export const prefsPatchSchema = z
  .object(shape)
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "Nothing to save.");
