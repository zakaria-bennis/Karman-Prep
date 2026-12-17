/** Says out loud that a real-Postgres proof did not run: without CATALOG_POOL_PG every test in the
 *  file skips, and a skipped proof must never read as a passed one. */
export function noteSkippedPg(file: string): void {
  if (process.env.CATALOG_POOL_PG) return;
  console.warn(
    `[pg] ${file}: SKIPPED, CATALOG_POOL_PG is not set. These real-Postgres proofs did not run.`
  );
}
