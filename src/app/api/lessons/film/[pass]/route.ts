// Reads a lesson film out of its private storage to a student who holds a pass for it (film-door.ts). The
// signed pass is the credential, not the sign-in: that is renewed by the page every minute, and a player
// asking for the next part of a film with one just run out would be turned away in the middle of it.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { readPass, serveFilm, type FilmStore } from "@/lib/lessons/film-door";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ pass: string }> }) {
  const secret = process.env.LESSON_FILMS_SECRET;
  const open = secret ? readPass(secret, (await params).pass, Date.now()) : null;
  if (!open) return new Response(null, { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const store = (env as { LESSON_FILMS?: FilmStore }).LESSON_FILMS;
  if (!store) return new Response(null, { status: 503 });
  return serveFilm(store, open, request.headers.get("range"));
}
