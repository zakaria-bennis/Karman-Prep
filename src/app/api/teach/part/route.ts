// One part of a file somebody applying to teach sends (src/lib/apply/files.ts). The application's own key, in a cookie
// no script can read, opens it; the address says only which file and which part. A lost part is simply sent again.
import { putPart } from "@/lib/apply/files";
import { PART } from "@/lib/apply/rules";
import { heldBy } from "@/lib/apply/store";
import { heldHash } from "@/lib/apply/token";
import { clientIp, withinLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const answer = (said: string, status: number) =>
  Response.json({ said }, { status, headers: { "cache-control": "no-store" } });

export async function PUT(req: Request) {
  // another site's page cannot send here, whatever its visitor's browser holds
  const from = req.headers.get("sec-fetch-site");
  if (from && from !== "same-origin") return answer("gone", 403);
  // refused before it is read
  if (Number(req.headers.get("content-length") ?? 0) > PART) return answer("size", 413);
  const url = new URL(req.url);
  const id = url.searchParams.get("file") ?? "";
  const n = Number(url.searchParams.get("n"));
  if (!/^[0-9a-f-]{36}$/.test(id) || !Number.isInteger(n) || n < 1 || n > 60)
    return answer("gone", 400);
  try {
    const held = await heldHash();
    if (!held) return answer("gone", 403);
    if (!(await withinLimit("ai", `part:${clientIp(req.headers)}`))) return answer("many", 429);
    const app = await heldBy(held);
    if (!app || app.status !== "started") return answer("gone", 403);
    const said = await putPart(app.id, id, n, new Uint8Array(await req.arrayBuffer()));
    return answer(said, said === "ok" ? 200 : said === "gone" ? 404 : 422);
  } catch (e) {
    console.error("[teach/part]", e instanceof Error ? e.message : e);
    return answer("server", 503);
  }
}
