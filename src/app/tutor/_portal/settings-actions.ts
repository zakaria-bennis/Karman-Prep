"use server";

// A Karman tutor's own links (Account): the Zoom link, Connect Zoom and its set-up check, the
// Fireflies key and Link your email. Secrets are kept only encrypted (src/lib/tutor-portal/secrets.ts); with no key on the
// server nothing secret is stored. Each action reads the tutor again and validates its input.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { tutorCaller, tutorWriter } from "@/lib/tutor-portal/access";
import { linkReady } from "@/lib/tutor-portal/links";
import { canStoreSecrets, seal } from "@/lib/tutor-portal/secrets";
import { zoomSetup } from "@/lib/tutor-portal/zoom";
import { setupLines, type SetupLine } from "@/lib/tutor-portal/zoom-setup";
import type { Done } from "./actions";

const db = () => createAdminClient() as unknown as SupabaseClient;

export type TutorLinks = {
  zoomLink: string | null;
  zoom: { ready: boolean; connected: boolean; setup: SetupLine[] };
  fireflies: { canStore: boolean; saved: boolean };
  mail: {
    google: boolean;
    microsoft: boolean;
    linked: "google" | "microsoft" | null;
    address: string | null;
  };
};

export async function actionTutorLinks(): Promise<Done<TutorLinks>> {
  const caller = await tutorCaller();
  if (!caller || caller.kind !== "staff")
    return { ok: false, error: "Only Karman tutors have this." };
  const { data } = await db()
    .from("tutor_settings")
    .select("zoom_link, zoom_connected_at, fireflies_key_enc, mail_provider, mail_address")
    .eq("tutor_user_id", caller.userId)
    .maybeSingle();
  const s = data as {
    zoom_link: string | null;
    zoom_connected_at: string | null;
    fireflies_key_enc: string | null;
    mail_provider: "google" | "microsoft" | null;
    mail_address: string | null;
  } | null;
  const ready = linkReady("zoom");
  const connected = ready && !!s?.zoom_connected_at;
  const facts = connected ? await zoomSetup(caller.userId).catch(() => null) : null;
  return {
    ok: true,
    value: {
      zoomLink: s?.zoom_link ?? null,
      zoom: { ready, connected, setup: setupLines({ ready, connected, facts }) },
      fireflies: { canStore: canStoreSecrets(), saved: !!s?.fireflies_key_enc },
      mail: {
        google: linkReady("google"),
        microsoft: linkReady("microsoft"),
        linked: s?.mail_provider ?? null,
        address: s?.mail_address ?? null,
      },
    },
  };
}

/** A personal meeting link: https on a Zoom address. */
const zoomLinkSchema = z
  .string()
  .trim()
  .max(300)
  .url()
  .refine((u) => {
    // the refinement runs even when .url() has already failed, so the text may not parse
    if (!URL.canParse(u)) return false;
    const url = new URL(u);
    return (
      url.protocol === "https:" && /(^|\.)zoom\.(us|com)$|(^|\.)zoomgov\.com$/.test(url.hostname)
    );
  });

async function save(userId: string, fields: Record<string, unknown>): Promise<Done> {
  const { error } = await db()
    .from("tutor_settings")
    .upsert({ tutor_user_id: userId, ...fields, updated_at: new Date().toISOString() });
  return error
    ? { ok: false, error: "That didn't save. Try again." }
    : { ok: true, value: undefined };
}

export async function actionSaveZoomLink(input: { link: string | null }): Promise<Done> {
  const parsed = z.object({ link: zoomLinkSchema.nullable() }).safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Paste your Zoom meeting link, starting with https://" };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (caller.kind !== "staff") return { ok: false, error: "Only Karman tutors have this." };
  return save(caller.userId, { zoom_link: parsed.data.link });
}

export async function actionSaveFirefliesKey(input: { key: string | null }): Promise<Done> {
  const parsed = z.object({ key: z.string().trim().min(10).max(200).nullable() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That doesn't look like a Fireflies key." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (caller.kind !== "staff") return { ok: false, error: "Only Karman tutors have this." };
  if (parsed.data.key === null) return save(caller.userId, { fireflies_key_enc: null });
  const sealed = seal(parsed.data.key);
  if (!sealed)
    return {
      ok: false,
      error: "Keys can't be kept safely here yet. Type it in when you fetch a transcript.",
    };
  return save(caller.userId, { fireflies_key_enc: sealed });
}

export async function actionUnlink(input: { service: "zoom" | "mail" }): Promise<Done> {
  const parsed = z.object({ service: z.enum(["zoom", "mail"]) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That didn't work." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  return save(
    caller.userId,
    parsed.data.service === "zoom"
      ? { zoom_oauth_enc: null, zoom_connected_at: null, zoom_user_id: null }
      : { mail_provider: null, mail_address: null, mail_token_enc: null }
  );
}

/** The first-visit tour: "offered" once the welcome is answered (it opens once), "seen" once the
 *  tour is finished (Account stops offering it). */
export async function actionTour(input: { mark: "offered" | "seen" }): Promise<Done> {
  const parsed = z.object({ mark: z.enum(["offered", "seen"]) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That wasn't saved. Try again." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const now = new Date().toISOString();
  const { error } = await db()
    .from("tutor_settings")
    .upsert(
      {
        tutor_user_id: caller.userId,
        tour_offered_at: now,
        ...(parsed.data.mark === "seen" ? { tour_seen_at: now } : {}),
      },
      { onConflict: "tutor_user_id" }
    );
  return error
    ? { ok: false, error: "That wasn't saved. Try again." }
    : { ok: true, value: undefined };
}
