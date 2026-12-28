"use server";
/* Hands a student the lesson film for a skill. Everyone signed in gets its still; the film and its captions
 * come with the plans that hold video (src/lib/plans). */
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { canAccess, getPlan } from "@/lib/plans";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";
import { filmPass, type FilmPart } from "./film-door";
import { filmFor } from "./films";

const input = z.string().regex(/^[a-z0-9-]{1,60}$/);

export interface OpenFilm {
  still: string;
  /** Null when the student's plan has no films. */
  watch: { video: string; captions: string } | null;
}

export async function openFilmAction(raw: unknown): Promise<OpenFilm | null> {
  const parsed = input.safeParse(raw);
  const secret = process.env.LESSON_FILMS_SECRET;
  const { userId } = await safeAuth();
  const film = parsed.success ? filmFor(parsed.data) : null;
  if (!film || !secret || !userId) return null;
  const { clerkId } = await resolveEffectiveClerkId(userId);
  const now = Date.now();
  const at = (part: FilmPart) => `/api/lessons/film/${filmPass(secret, film, part, now)}`;
  const may = canAccess(await getPlan(clerkId), "explanations:video");
  return { still: at("jpg"), watch: may ? { video: at("mp4"), captions: at("vtt") } : null };
}
