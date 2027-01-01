/** People picked from a list by name: two of one name are told apart by their email address. */
export function tellApart<T extends { name: string }>(
  people: readonly T[],
  emailOf: (p: T) => string | null | undefined
): T[] {
  const times = new Map<string, number>();
  for (const p of people) times.set(p.name, (times.get(p.name) ?? 0) + 1);
  return people.map((p) => {
    const email = emailOf(p);
    return times.get(p.name)! > 1 && email && email !== p.name
      ? { ...p, name: `${p.name}, ${email}` }
      : p;
  });
}
