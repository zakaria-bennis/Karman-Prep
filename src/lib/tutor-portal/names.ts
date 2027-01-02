/** "Ada, Luca and Nina". */
export function names(list: readonly string[], most = 3): string {
  if (list.length > most)
    return `${list.slice(0, most - 1).join(", ")} and ${list.length - most + 1} more`;
  if (list.length <= 1) return list.join("");
  return `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}
