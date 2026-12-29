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

/** The same, saying why there is none. none: not linked. refused: the company ended it, and it is now kept as not
 *  linked. unsure: no answer, or one that says nothing about this tutor. `spent`: an access token they refused
 *  before its time, so it is not handed out again. */
export async function askAccess(
  service: LinkService,
  tutorUserId: string,
  spent?: string
): Promise<{ access: string } | "none" | "refused" | "unsure"> {
  if (!linkReady(service)) return "none";
  const { data, error } = await db()
    .from("tutor_settings")
    .select("mail_provider, mail_token_enc, zoom_oauth_enc")
    .eq("tutor_user_id", tutorUserId)
    .maybeSingle();
  if (error) return "unsure";
  const row = data as {
    mail_provider: string | null;
    mail_token_enc: string | null;
    zoom_oauth_enc: string | null;
  } | null;
  const column = COLUMN[service];
  const stored = row?.[column];
  if (!stored || (service !== "zoom" && row.mail_provider !== service)) return "none";
  const usable = (sealed: string | null) => {
    const t = JSON.parse(unseal(sealed) ?? "{}") as Partial<Tokens>;
    return t.access && t.access !== spent && t.expires && t.expires > Date.now() ? t.access : null;
  };
  const raw = unseal(stored);
  if (!raw) return "unsure";
  const still = usable(stored);
  if (still) return { access: still };
  try {
    const fresh = await tokenCall(service, {
      grant_type: "refresh_token",
      refresh_token: (JSON.parse(raw) as Tokens).refresh,
    });
    // saved only over the tokens this refresh started from, so two refreshes at once cannot leave
    // the older (now dead) refresh token stored
    await db()
      .from("tutor_settings")
      .update({ [column]: seal(JSON.stringify(fresh)) })
      .eq("tutor_user_id", tutorUserId)
      .eq(column, stored);
    return { access: fresh.access! };
  } catch (err) {
    // another refresh may have won: use what it stored
    const { data: again } = await db()
      .from("tutor_settings")
      .select(column)
      .eq("tutor_user_id", tutorUserId)
      .maybeSingle();
    const now = (again as Record<string, string | null> | null)?.[column] ?? null;
    if (now !== stored) {
      const won = usable(now);
      return won ? { access: won } : "unsure";
    }
    if (!(err instanceof Refused)) return "unsure";
    // refused: show the account as not connected, not "connected"
    await db()
      .from("tutor_settings")
      .update(
        service === "zoom"
          ? {
              zoom_oauth_enc: null,
              zoom_connected_at: null,
              zoom_lost_at: new Date().toISOString(),
            }
          : { mail_token_enc: null, mail_provider: null, mail_address: null }
      )
      .eq("tutor_user_id", tutorUserId)
      .eq(column, stored);
    return "refused";
  }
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
