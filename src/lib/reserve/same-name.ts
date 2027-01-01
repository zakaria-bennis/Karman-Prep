import { plainName } from "@/lib/marketing/lead-rules";

/** A first name as it is compared: two ways of typing it are one. */
export const sameName = (name: string | null) =>
  plainName(name ?? "")
    .trim()
    .toLowerCase();
