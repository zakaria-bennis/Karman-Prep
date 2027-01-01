// The filters of the test database (memory-supabase.ts).

export function compare(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  return (a as number | string) < (b as number | string) ? -1 : 1;
}

/** What a filter asks of a value. */
export function passing(op: string, value: unknown): (v: unknown) => boolean {
  const some = (test: (v: unknown) => boolean) => (v: unknown) => v != null && test(v);
  switch (op) {
    case "eq":
      return (v) => v === value;
    case "neq":
      return (v) => v !== value;
    case "in":
      return (v) => (value as unknown[]).includes(v);
    case "contains":
      return some((v) => (value as unknown[]).every((x) => (v as unknown[]).includes(x)));
    case "gte":
      return some((v) => compare(v, value) >= 0);
    case "gt":
      return some((v) => compare(v, value) > 0);
    case "lte":
      return some((v) => compare(v, value) <= 0);
    case "lt":
      return some((v) => compare(v, value) < 0);
    case "is":
      return (v) => (v ?? null) === value;
    case "ilike":
    case "like": {
      const pattern = new RegExp(
        `^${String(value)
          .split("%")
          .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .join(".*")}$`,
        op === "ilike" ? "i" : ""
      );
      return (v) => pattern.test(String(v ?? ""));
    }
    default:
      throw new Error(`memory supabase: no filter ${op}`);
  }
}
