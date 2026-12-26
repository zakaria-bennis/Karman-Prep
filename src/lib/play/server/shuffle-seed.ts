import "server-only";
import { createHash } from "node:crypto";

/** A short value fixed per student that orders their answer choices (the same order every time). */
export function seedOf(clerkId: string): string {
  return createHash("sha256").update(`karman-shuffle:${clerkId}`).digest("hex").slice(0, 16);
}
