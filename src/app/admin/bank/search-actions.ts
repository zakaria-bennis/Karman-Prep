"use server";

// The bank's search, read by the page as he types, so a lost connection never takes the page away. Reading only.
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin-guard";
import { SEARCH_MOST, searchBank, type SearchFound } from "@/lib/admin/bank";

const schema = z.object({
  q: z.string().trim().min(1).max(500),
  first: z.number().int().min(1).max(SEARCH_MOST),
});

/** Null when it was not read. */
export async function findQuestions(input: unknown): Promise<SearchFound | null> {
  const v = schema.safeParse(input);
  if (!v.success) return null;
  await requireAdmin();
  return searchBank(v.data.q, v.data.first).catch(() => null);
}
