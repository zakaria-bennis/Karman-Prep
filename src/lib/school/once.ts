import { createHash } from "node:crypto";
/** An id worked out from what asked for the row, so the same press or the same practice can only ever make one:
 *  a second insert meets the first one's id (23505) and is answered as done. */
export function onceId(...parts: string[]): string {
  const hex = createHash("sha256").update(parts.join("|")).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
