// A tutor's own accounts, linked once in Account (founder, 2026-11-30):
//   google, microsoft   "Link your email": statuses go out from the tutor's own Gmail or Outlook
//   zoom                "Connect Zoom": the tutor's own Zoom account, so each session's
//                       transcript comes back for the status (./zoom.ts)
// Each works only when Karman has registered an app with that company (the client id and secret
// below) AND the server can store tokens encrypted (TUTOR_SECRETS_KEY, ./secrets.ts). Until then
// the setting shows "Coming soon" and nothing is stored. The steps to register each app are in
// prototypes/portals/tutor-REPORT.md.
import { giveUp } from "@/lib/integrations/outside";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { canStoreSecrets, seal, unseal } from "./secrets";

export type LinkService = "google" | "microsoft" | "zoom";

type Endpoints = {
  id: string;
  secret: string;
  authorize: string;
  token: string;
  scope: string;
  extra?: Record<string, string>;
};

function endpoints(service: LinkService): Endpoints | null {
  const env = process.env;
  const pick = (id?: string, secret?: string) => (id && secret ? { id, secret } : null);
  if (service === "google") {
    const c = pick(env.GOOGLE_MAIL_CLIENT_ID, env.GOOGLE_MAIL_CLIENT_SECRET);
    return c
      ? {
          ...c,
          authorize: "https://accounts.google.com/o/oauth2/v2/auth",
          token: "https://oauth2.googleapis.com/token",
          scope: "openid email https://www.googleapis.com/auth/gmail.send",
          extra: { access_type: "offline", prompt: "consent" },
        }
      : null;
  }
  if (service === "microsoft") {
    const c = pick(env.MICROSOFT_MAIL_CLIENT_ID, env.MICROSOFT_MAIL_CLIENT_SECRET);
    return c
      ? {
          ...c,
          authorize: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
          token: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
          scope: "offline_access User.Read Mail.Send",
        }
      : null;
  }
  const c = pick(env.ZOOM_OAUTH_CLIENT_ID, env.ZOOM_OAUTH_CLIENT_SECRET);
  return c
    ? {
        ...c,
        authorize: "https://zoom.us/oauth/authorize",
        token: "https://zoom.us/oauth/token",
        scope: "",
      }
    : null;
}

/** Whether this link can be offered at all on this server. */
export const linkReady = (service: LinkService) => !!endpoints(service) && canStoreSecrets();

/** Whether a tutor of this kind can connect Zoom. Until Zoom has reviewed and published Karman's app, only
 *  people in Karman's own Zoom account can use it, so an outside tutor is offered it once
 *  ZOOM_APP_PUBLISHED is "on". */
export const zoomOpenTo = (kind: "staff" | "affiliate") =>
  linkReady("zoom") && (kind === "staff" || process.env.ZOOM_APP_PUBLISHED === "on");

export function redirectUri(origin: string, service: LinkService) {
  return `${origin}/api/tutor/link/${service}/callback`;
}

export function authorizeUrl(service: LinkService, origin: string, state: string): string | null {
  const e = endpoints(service);
  if (!e) return null;
  const q = new URLSearchParams({
    response_type: "code",
    client_id: e.id,
    redirect_uri: redirectUri(origin, service),
    state,
    ...(e.scope ? { scope: e.scope } : {}),
    ...e.extra,
  });
  return `${e.authorize}?${q}`;
}

type Tokens = { refresh: string; access?: string; expires?: number };

/** The company says this tutor's permission has ended: they connect again. Any other failure is ours or theirs,
 *  and passes. */
class Refused extends Error {}
/** Karman's own keys are wrong: not the tutor's to mend. */
const OURS = new Set(["invalid_client", "unauthorized_client"]);

async function tokenCall(service: LinkService, body: Record<string, string>): Promise<Tokens> {
  const e = endpoints(service);
  if (!e) throw new Error("not configured");
  const form = new URLSearchParams(body);
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (service === "zoom")
    headers.authorization = `Basic ${Buffer.from(`${e.id}:${e.secret}`).toString("base64")}`;
  else {
    form.set("client_id", e.id);
    form.set("client_secret", e.secret);
  }
  const res = await fetch(e.token, { signal: giveUp(), method: "POST", headers, body: form });
  const json = (await res.json()) as {
    refresh_token?: string;
    access_token?: string;
    expires_in?: number;
    error?: string;
  };
  if ((res.status === 400 || res.status === 401) && !OURS.has(json.error ?? ""))
    throw new Refused(`token ${res.status}`);
  if (!res.ok || !json.access_token) throw new Error(`token ${res.status}`);
  return {
    refresh: json.refresh_token ?? body.refresh_token ?? "",
    access: json.access_token,
    expires: Date.now() + (json.expires_in ?? 3000) * 1000 - 60_000,
  };
}

const db = () => createAdminClient() as unknown as SupabaseClient;

const COLUMN: Record<LinkService, "mail_token_enc" | "zoom_oauth_enc"> = {
  google: "mail_token_enc",
  microsoft: "mail_token_enc",
  zoom: "zoom_oauth_enc",
};

/** Finishes a link: trades the code for tokens and stores them encrypted. */
export async function finishLink(
  service: LinkService,
  tutorUserId: string,
  code: string,
  origin: string
): Promise<boolean> {
  if (!linkReady(service)) return false;
  try {
    const tokens = await tokenCall(service, {
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(origin, service),
    });
    const sealed = seal(JSON.stringify(tokens));
    if (!sealed) return false;
    const now = new Date().toISOString();
    const row: Record<string, unknown> = {
      tutor_user_id: tutorUserId,
      [COLUMN[service]]: sealed,
      updated_at: now,
    };
    if (service === "zoom") {
      row.zoom_connected_at = now;
      // the Zoom user id, so a transcript Zoom announces (its webhook) finds its tutor
      const me = await zoomMe(tokens.access!).catch(() => null);
      row.zoom_user_id = me?.id ?? null;
      row.zoom_account_email = me?.email?.slice(0, 320) ?? null;
      // the first check comes as Account opens (zoom-check.ts)
      Object.assign(row, ZOOM_UNCHECKED);
    } else {
      row.mail_provider = service;
      row.mail_address = await whoIs(service, tokens.access!).catch(() => null);
    }
    const { error } = await db().from("tutor_settings").upsert(row);
    return !error;
  } catch {
    return false;
  }
}

/** A connection not looked at yet. */
export const ZOOM_UNCHECKED = {
  zoom_check: null,
  zoom_checked_at: null,
  zoom_tried_at: null,
  zoom_unsure_at: null,
  zoom_lost_at: null,
  zoom_refresh_until: null,
} as const;

async function zoomMe(access: string): Promise<{ id?: string; email?: string } | null> {
  const res = await fetch("https://api.zoom.us/v2/users/me", {
    signal: giveUp(),
    headers: { authorization: `Bearer ${access}` },
  });
  return res.ok ? ((await res.json()) as { id?: string; email?: string }) : null;
}

async function whoIs(service: "google" | "microsoft", access: string): Promise<string | null> {
  const url =
    service === "google"
      ? "https://openidconnect.googleapis.com/v1/userinfo"
      : "https://graph.microsoft.com/v1.0/me";
  const res = await fetch(url, {
    signal: giveUp(),
    headers: { authorization: `Bearer ${access}` },
  });
  const j = (await res.json()) as { email?: string; mail?: string; userPrincipalName?: string };
  return j.email ?? j.mail ?? j.userPrincipalName ?? null;
}

/** A fresh access token for a linked account, or null when it is not linked. */
export async function accessFor(service: LinkService, tutorUserId: string): Promise<string | null> {
  const got = await askAccess(service, tutorUserId);
  return typeof got === "string" ? null : got.access;
}

/** Whoever refreshes a tutor's Zoom token holds the turn this long at most: longer than Zoom may take to answer
 *  (giveUp) and the token to be saved. After that the run is taken for dead. */
const TURN_MS = 60_000;
/** The others look again this often, this many times: fifteen seconds in all. */
const LOOK_MS = 500;
const LOOKS = 30;
/** Refused: looked at this many times, a second apart, for a newer token before the connection is ended. */
const LAST_LOOKS = 3;
const SAVES = 4;
const pause = (ms: number) => new Promise<void>((go) => setTimeout(go, ms));

/** The same, saying why there is none. none: not linked. refused: the company ended it, and it is now kept as not
 *  linked. unsure: no answer, or one that says nothing about this tutor. `spent`: an access token they refused
 *  before its time, so it is not handed out again.
 *  Zoom's refresh token works once, so one caller at a time refreshes and the rest wait for what it saves. */
export async function askAccess(
  service: LinkService,
  tutorUserId: string,
  spent?: string
): Promise<{ access: string } | "none" | "refused" | "unsure"> {
  if (!linkReady(service)) return "none";
  for (let look = 0; look < LOOKS; look += 1) {
    if (look) await pause(LOOK_MS);
    const stored = await storedToken(service, tutorUserId);
    if (stored === undefined) return "unsure";
    if (stored === null) return "none";
    if (!unseal(stored)) return "unsure";
    const still = usable(stored, spent);
    if (still) return { access: still };
    const turn = await takeTurn(service, tutorUserId, stored);
    if (turn === "unsure") return "unsure";
    if (turn) return refresh(service, tutorUserId, stored, spent);
  }
  return "unsure";
}

/** The sealed token kept for a service; null when it is not linked, undefined when it could not be read. */
async function storedToken(
  service: LinkService,
  tutorUserId: string
): Promise<string | null | undefined> {
  const { data, error } = await db()
    .from("tutor_settings")
    .select("mail_provider, mail_token_enc, zoom_oauth_enc")
    .eq("tutor_user_id", tutorUserId)
    .maybeSingle();
  if (error) return undefined;
  const row = data as {
    mail_provider: string | null;
    mail_token_enc: string | null;
    zoom_oauth_enc: string | null;
  } | null;
  if (service !== "zoom" && row?.mail_provider !== service) return null;
  return row?.[COLUMN[service]] ?? null;
}

function usable(sealed: string | null | undefined, spent?: string): string | null {
  const t = JSON.parse((sealed && unseal(sealed)) || "{}") as Partial<Tokens>;
  return t.access && t.access !== spent && t.expires && t.expires > Date.now() ? t.access : null;
}

/** Takes the turn to refresh this very token. False when someone else has it, or has just refreshed. */
async function takeTurn(
  service: LinkService,
  tutorUserId: string,
  stored: string
): Promise<boolean | "unsure"> {
  // a mail company's refresh token can be used again
  if (service !== "zoom") return true;
  const now = Date.now();
  const { data, error } = await db()
    .from("tutor_settings")
    .update({ zoom_refresh_until: new Date(now + TURN_MS).toISOString() })
    .eq("tutor_user_id", tutorUserId)
    .eq("zoom_oauth_enc", stored)
    .or(`zoom_refresh_until.is.null,zoom_refresh_until.lt.${new Date(now).toISOString()}`)
    .select("tutor_user_id");
  return error ? "unsure" : (data ?? []).length > 0;
}

/** Changes the tutor's row only while it still holds the token this began from. False when it no longer does,
 *  null when the database did not answer. */
async function overStored(
  service: LinkService,
  tutorUserId: string,
  stored: string,
  change: Record<string, unknown>
): Promise<boolean | null> {
  const { data, error } = await db()
    .from("tutor_settings")
    .update({ ...change, ...(service === "zoom" ? { zoom_refresh_until: null } : {}) })
    .eq("tutor_user_id", tutorUserId)
    .eq(COLUMN[service], stored)
    .select("tutor_user_id");
  return error ? null : (data ?? []).length > 0;
}

async function refresh(
  service: LinkService,
  tutorUserId: string,
  stored: string,
  spent?: string
): Promise<{ access: string } | "refused" | "unsure"> {
  /** What someone else has stored since. */
  const newer = async () => {
    const access = usable(await storedToken(service, tutorUserId), spent);
    return access ? { access } : ("unsure" as const);
  };
  let fresh: Tokens;
  try {
    fresh = await tokenCall(service, {
      grant_type: "refresh_token",
      refresh_token: (JSON.parse(unseal(stored)!) as Tokens).refresh,
    });
  } catch (err) {
    if (!(err instanceof Refused)) {
      await overStored(service, tutorUserId, stored, {});
      return newer();
    }
    // a refresh that won may still be saving what it got
    for (let look = 0; look < LAST_LOOKS; look += 1) {
      await pause(1000);
      const now = await storedToken(service, tutorUserId);
      if (now === undefined) return "unsure";
      if (now !== stored) return newer();
    }
    // refused: show the account as not connected, not "connected"
    const ended = await overStored(
      service,
      tutorUserId,
      stored,
      service === "zoom"
        ? {
            zoom_oauth_enc: null,
            zoom_connected_at: null,
            zoom_lost_at: new Date().toISOString(),
          }
        : { mail_token_enc: null, mail_provider: null, mail_address: null }
    );
    return ended ? "refused" : newer();
  }
  // the old one is dead now, so the new one must be kept
  const sealed = seal(JSON.stringify(fresh));
  for (let time = 1; time <= SAVES; time += 1) {
    const kept = await overStored(service, tutorUserId, stored, { [COLUMN[service]]: sealed });
    if (kept) return { access: fresh.access! };
    // connected again meanwhile, or saved by a try whose answer was lost
    if (kept === false) return newer();
    if (time < SAVES) await pause(time * 700);
  }
  console.error(`[tutor-links] a new ${service} token could not be saved`);
  return { access: fresh.access! };
}

/** Sends a plain-text status from the tutor's own linked Gmail or Outlook. */
export async function sendFromLinkedMail(
  tutorUserId: string,
  provider: "google" | "microsoft",
  mail: { to: string[]; subject: string; text: string }
): Promise<boolean> {
  const access = await accessFor(provider, tutorUserId);
  if (!access) return false;
  const auth = { authorization: `Bearer ${access}`, "content-type": "application/json" };
  if (provider === "google") {
    const raw = [
      `To: ${mail.to.join(", ")}`,
      `Subject: ${mail.subject}`,
      "Content-Type: text/plain; charset=UTF-8",
      "",
      mail.text,
    ].join("\r\n");
    const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ raw: Buffer.from(raw).toString("base64url") }),
    });
    return res.ok;
  }
  const res = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      message: {
        subject: mail.subject,
        body: { contentType: "Text", content: mail.text },
        toRecipients: mail.to.map((address) => ({ emailAddress: { address } })),
      },
      saveToSentItems: true,
    }),
  });
  return res.ok;
}
