// Reads a lesson film out of the site's storage to a student who holds a pass for it (film-door.ts). The
// middleware lets only signed-in people this far.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { readPass, serveFilm, type FilmStore } from "@/lib/lessons/film-door";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ pass: string }> }) {
  const secret = process.env.LESSON_FILMS_SECRET;
  const open = secret ? readPass(secret, (await params).pass, Date.now()) : null;
  if (!open) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const store = (env as { R2?: FilmStore }).R2;
  if (!store) return new Response(null, { status: 503 });
  return serveFilm(store, open, request.headers.get("range"));
}
