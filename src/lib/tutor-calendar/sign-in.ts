// The sign-in for a tutor's calendar at Google or Microsoft. Apart from the one that sends mail
// (tutor-portal/links.ts): its own apps and settings, so a tutor is asked for the calendar alone. It keeps
// tokens the same way, encrypted (tutor-portal/secrets.ts).
//   Google      calendar.app.created: only a calendar Karman makes, and the events in it. Google gives Karman no
//               way to see the tutor's other calendars.
//   Microsoft   Calendars.ReadWrite: the smallest that can write. Karman touches only the calendar it makes.
// Both are off, and nothing about them shows, until their two settings and TUTOR_SECRETS_KEY are set.
import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { giveUp } from "@/lib/integrations/outside";
import { canStoreSecrets, seal, unseal } from "@/lib/tutor-portal/secrets";
import { CalendarProblem } from "./problem";

export const PROVIDERS = ["google", "microsoft"] as const;
export type CalendarProvider = (typeof PROVIDERS)[number];

const GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
const APPS = {
  google: {
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scope: `openid email ${GOOGLE_SCOPE}`,
    // a refresh token comes only with the consent screen
    extra: { access_type: "offline", prompt: "consent select_account" },
    keys: () => [process.env.GOOGLE_CALENDAR_CLIENT_ID, process.env.GOOGLE_CALENDAR_CLIENT_SECRET],
  },
  microsoft: {
    authorize: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    token: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    scope: "openid profile offline_access https://graph.microsoft.com/Calendars.ReadWrite",
    extra: { prompt: "select_account", response_mode: "query" },
    keys: () => [
      process.env.MICROSOFT_CALENDAR_CLIENT_ID,
      process.env.MICROSOFT_CALENDAR_CLIENT_SECRET,
    ],
  },
} as const;

/** The calendars a tutor can be offered here; none until they are set up. */
export const offeredCalendars = (): CalendarProvider[] =>
  canStoreSecrets() ? PROVIDERS.filter((p) => APPS[p].keys().every(Boolean)) : [];

export const callbackUri = (origin: string, provider: CalendarProvider) =>
  `${origin}/api/tutor/calendar/${provider}/callback`;

/** How long the tutor has to finish at Google or Microsoft. */
export const STATE_SECONDS = 600;
type State = {
  provider: CalendarProvider;
  user: string;
  state: string;
  verifier: string;
  at: number;
};

/** Where to send the tutor, and what to keep in their browser meanwhile: sealed, so it can be neither read nor
 *  made up, and only good for this tutor. */
export function beginSignIn(
  provider: CalendarProvider,
  userId: string,
  origin: string
): { url: string; cookie: string } | null {
  if (!offeredCalendars().includes(provider)) return null;
  const app = APPS[provider];
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const kept: State = { provider, user: userId, state, verifier, at: Date.now() };
  const cookie = seal(JSON.stringify(kept));
  if (!cookie) return null;
  const q = new URLSearchParams({
    response_type: "code",
    client_id: app.keys()[0]!,
    redirect_uri: callbackUri(origin, provider),
    scope: app.scope,
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    ...app.extra,
  });
  return { url: `${app.authorize}?${q}`, cookie };
}

/** The verifier kept at the start, when this is the same tutor coming back from the same place in time. */
export function sameSignIn(
  cookie: string | undefined,
  back: { provider: CalendarProvider; user: string; state: string }
): string | null {
  const raw = unseal(cookie);
  if (!raw) return null;
  const kept = JSON.parse(raw) as State;
  const a = Buffer.from(kept.state);
  const b = Buffer.from(back.state);
  const same =
    a.length === b.length &&
    timingSafeEqual(a, b) &&
    kept.provider === back.provider &&
    kept.user === back.user &&
    Date.now() - kept.at < STATE_SECONDS * 1000;
  return same ? kept.verifier : null;
}

export type Tokens = { refresh: string; access: string; expires: number };

type Answer = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  id_token?: string;
  scope?: string;
  error?: string;
};

/** Answers that mean this tutor has to connect again. Any other failure is ours or theirs, and passes. */
const DEAD = new Set(["invalid_grant", "interaction_required", "consent_required"]);

async function tokenCall(
  provider: CalendarProvider,
  body: Record<string, string>
): Promise<Answer & { access_token: string }> {
  const app = APPS[provider];
  const [id, secret] = app.keys();
  if (!id || !secret) throw new CalendarProblem("later");
  let res: Response;
  let json: Answer;
  try {
    res = await fetch(app.token, {
      method: "POST",
      signal: giveUp(),
      body: new URLSearchParams({ client_id: id, client_secret: secret, ...body }),
    });
    json = (await res.json()) as Answer;
  } catch {
    throw new CalendarProblem("later");
  }
  if (res.ok && json.access_token) return { ...json, access_token: json.access_token };
  throw new CalendarProblem(DEAD.has(json.error ?? "") ? "again" : "later", res.status);
}

const tokensOf = (a: Answer & { access_token: string }, before = ""): Tokens => ({
  refresh: a.refresh_token ?? before,
  access: a.access_token,
  expires: Date.now() + (a.expires_in ?? 3000) * 1000 - 60_000,
});

/** Which account it is, to show the tutor: from the sign-in's own answer, so nothing more is asked for. It came
 *  straight from the provider, and is never used to decide who someone is. */
function accountOf(idToken: string | undefined): string | null {
  try {
    const claims = JSON.parse(
      Buffer.from(idToken!.split(".")[1], "base64url").toString("utf8")
    ) as {
      email?: unknown;
      preferred_username?: unknown;
    };
    const name = claims.email ?? claims.preferred_username;
    return typeof name === "string" && name ? name.slice(0, 320) : null;
  } catch {
    return null;
  }
}

/** Trades the code for tokens. "unticked": they signed in but left the calendar out. */
export async function finishSignIn(
  provider: CalendarProvider,
  code: string,
  verifier: string,
  origin: string
): Promise<{ tokens: Tokens; account: string | null } | "unticked"> {
  const a = await tokenCall(provider, {
    grant_type: "authorization_code",
    code,
    code_verifier: verifier,
    redirect_uri: callbackUri(origin, provider),
  });
  const granted = (a.scope ?? "").split(" ");
  // Google lets each permission be ticked on its own
  if (provider === "google" && !granted.includes(GOOGLE_SCOPE)) return "unticked";
  const tokens = tokensOf(a);
  if (!tokens.refresh) throw new CalendarProblem("again");
  return { tokens, account: accountOf(a.id_token) };
}

export async function renew(provider: CalendarProvider, tokens: Tokens): Promise<Tokens> {
  return tokensOf(
    await tokenCall(provider, { grant_type: "refresh_token", refresh_token: tokens.refresh }),
    tokens.refresh
  );
}

/** Gives the permission back at Google. Microsoft has no such call for one app: there the tokens are only
 *  deleted here, and the tutor can take Karman off their account's own page. */
export async function revoke(provider: CalendarProvider, tokens: Tokens): Promise<void> {
  if (provider !== "google") return;
  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    signal: giveUp(),
    body: new URLSearchParams({ token: tokens.refresh }),
  }).catch(() => {
    throw new CalendarProblem("later");
  });
}

export const sealTokens = (t: Tokens) => seal(JSON.stringify(t));
export function openTokens(sealed: string | null): Tokens | null {
  const raw = unseal(sealed);
  return raw ? (JSON.parse(raw) as Tokens) : null;
}
