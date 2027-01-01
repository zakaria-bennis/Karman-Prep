/** Does this for each one, a few at a time. */
export async function atOnce<T>(
  all: readonly T[],
  most: number,
  work: (one: T) => Promise<void>
): Promise<void> {
  const left = all.values();
  await Promise.all(
    Array.from({ length: Math.min(most, all.length) }, async () => {
      for (const one of left) await work(one);
    })
  );
}
