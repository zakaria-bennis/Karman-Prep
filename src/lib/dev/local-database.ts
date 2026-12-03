/*
 * Whether a Supabase URL is a database on this machine (or its Docker host), never production. Dev
 * fixtures (scripts/dev/seed-practice-math.ts) refuse every other address.
 */

const LOCAL_HOSTS: ReadonlySet<string> = new Set([
  "localhost",
  "127.0.0.1",
  "[::1]",
  "host.docker.internal",
]);

/** True only for a plain http(s) URL whose host is local; anything unparseable is not local. */
export function isLocalDatabaseUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  return LOCAL_HOSTS.has(host) || host.endsWith(".localhost");
}

/** Throws unless the URL is local, naming the host it refused. */
export function assertLocalDatabase(url: string | undefined | null): void {
  if (isLocalDatabaseUrl(url)) return;
  let host = "an unreadable address";
  try {
    host = new URL(url ?? "").hostname || host;
  } catch {
    // keep the plain wording
  }
  throw new Error(`refusing ${host}: dev fixtures go to a local database only`);
}
