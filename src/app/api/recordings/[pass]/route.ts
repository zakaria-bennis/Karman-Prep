// Reads a session's video out of its private storage to whoever was just given a pass for it
// (src/lib/recordings). Nothing is kept in the browser.
import { serveFilm } from "@/lib/lessons/film-door";
import { readRecordingPass } from "@/lib/recordings/door";
import { recordingsOn } from "@/lib/recordings/rules";
import { fileOf, recordingStore } from "@/lib/recordings/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ pass: string }> }) {
  const secret = process.env.SESSION_RECORDINGS_SECRET;
  const open =
    recordingsOn() && secret ? readRecordingPass(secret, (await params).pass, Date.now()) : null;
  if (!open) return new Response(null, { status: 404 });
  const store = await recordingStore();
  if (!store) return new Response(null, { status: 503 });
  const res = await serveFilm(
    store,
    { key: fileOf(open.id, open.part), part: "mp4" },
    request.headers.get("range")
  );
  res.headers.set("cache-control", "private, no-store");
  return res;
}
