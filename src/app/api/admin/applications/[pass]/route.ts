// Reads an applicant's video, score report or resume out of private storage: only to an admin who is signed in, and only
// with a pass their page was just given, good for half an hour. So a link that is passed on opens nothing.
import { bucket } from "@/lib/apply/bucket";
import { wholeFile } from "@/lib/apply/files";
import { MIME } from "@/lib/apply/rules";
import { readFilePass } from "@/lib/apply/token";
import { requireAdmin } from "@/lib/auth/admin-guard";
import { serveFilm } from "@/lib/lessons/film-door";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ pass: string }> }) {
  const id = readFilePass((await params).pass);
  const admin = id && (await requireAdmin().catch(() => null));
  if (!id || !admin) return new Response(null, { status: 404 });
  const file = await wholeFile(id);
  if (!file) return new Response(null, { status: 404 });
  const res = await serveFilm(
    await bucket(),
    { key: file.key, part: "mp4" },
    request.headers.get("range")
  );
  // it came from a stranger: it is only ever shown as what we found it to be
  res.headers.set("content-type", MIME[file.type]);
  res.headers.set("x-content-type-options", "nosniff");
  res.headers.set("content-disposition", `inline; filename="${file.name}"`);
  res.headers.set("cache-control", "private, no-store");
  return res;
}
