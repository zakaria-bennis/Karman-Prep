// ============================================================
// Per-tutor Cal.com OAuth state. Reads + mutations against the
// cal_oauth_* / cal_event_type_* / cal_connected_at columns on
// the `users` table (added in 20260515021748_users_cal_oauth.sql).
//
// All functions take the tutor's app-side UUID (users.id), not
// Clerk id. Caller is responsible for resolving that.
// ============================================================

import { seal, unseal } from "@/lib/tutor-portal/secrets";
import { createAdminClient } from "@/lib/supabase/server";
import {
  refreshAccessToken,
  type CalOAuthTokens,
  type CalEventType,
} from "@/lib/integrations/cal/oauth";

export interface CalConnectionStatus {
  connected: boolean;
  /** True when the tutor has authorized Cal but hasn't picked / matched
   *  an event-type yet. The tutor portal's account page shows the dropdown. */
  needsEventTypePick: boolean;
  eventTypeId: number | null;
  eventTypeTitle: string | null;
  connectedAt: string | null;
}

export async function getCalConnectionStatus(tutorUserId: string): Promise<CalConnectionStatus> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("users")
    .select("cal_connected_at, cal_event_type_id, cal_event_type_title")
    .eq("id", tutorUserId)
    .maybeSingle();
  if (error) throw error;
  const connected = !!data?.cal_connected_at;
  const eventTypeId = data?.cal_event_type_id ?? null;
  return {
    connected,
    needsEventTypePick: connected && eventTypeId === null,
    eventTypeId: eventTypeId === null ? null : Number(eventTypeId),
    eventTypeTitle: data?.cal_event_type_title ?? null,
    connectedAt: data?.cal_connected_at ?? null,
  };
}

/** A Cal.com token as it is kept: encrypted with the server's TUTOR_SECRETS_KEY, like a tutor's Zoom
 *  and mail tokens (src/lib/tutor-portal/secrets.ts), so the users table, its backups and anyone
 *  reading a row hold nothing that opens a tutor's calendar (2026-12-27). With no key configured it
 *  is kept as before, so connecting a calendar never fails for want of the key. */
const kept = (token: string): string => seal(token) ?? token;

/** The token back. One saved before 2026-12-27 is plain and reads as it is; an encrypted one that
 *  does not open (the key changed) reads as none, and the tutor is asked to connect again. */
const opened = (stored: string | null | undefined): string | null =>
  !stored ? null : stored.startsWith("v1.") ? unseal(stored) : stored;

/** Persist a fresh OAuth token pair (and an optional auto-matched
 *  event-type) on the tutor. Called from the OAuth callback. */
export async function storeCalConnection(args: {
  tutorUserId: string;
  tokens: CalOAuthTokens;
  pickedEventType: CalEventType | null;
}): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("users")
    .update({
      cal_oauth_access_token: kept(args.tokens.accessToken),
      cal_oauth_refresh_token: kept(args.tokens.refreshToken),
      cal_oauth_expires_at: args.tokens.expiresAt.toISOString(),
      cal_connected_at: new Date().toISOString(),
      cal_event_type_id: args.pickedEventType?.id ?? null,
      cal_event_type_title: args.pickedEventType?.title ?? null,
      // Clear any stale "we emailed admin about this tutor" flag — now
      // that they're (re)connected, the next setup gap should re-alert.
      cal_setup_alerted_at: null,
    })
    .eq("id", args.tutorUserId);
  if (error) throw error;
}

/** Tutor picked / changed which of their event-types is the Karman one
 *  from the dropdown on the tutor portal's account page. */
export async function setCalEventType(args: {
  tutorUserId: string;
  eventTypeId: number;
  eventTypeTitle: string;
}): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("users")
    .update({
      cal_event_type_id: args.eventTypeId,
      cal_event_type_title: args.eventTypeTitle,
      cal_setup_alerted_at: null,
    })
    .eq("id", args.tutorUserId);
  if (error) throw error;
}

/** Tutor disconnected — wipe everything Cal-related. */
export async function clearCalConnection(tutorUserId: string): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("users")
    .update({
      cal_oauth_access_token: null,
      cal_oauth_refresh_token: null,
      cal_oauth_expires_at: null,
      cal_connected_at: null,
      cal_event_type_id: null,
      cal_event_type_title: null,
      cal_setup_alerted_at: null,
    })
    .eq("id", tutorUserId);
  if (error) throw error;
}

/** Returns a valid (unexpired) access token for the tutor, refreshing
 *  lazily if it's within 60 seconds of expiry. Returns null if the
 *  tutor has never connected or the refresh fails (caller treats null
 *  as "tutor needs to reconnect"). */
export async function getValidCalAccessToken(tutorUserId: string): Promise<string | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("users")
    .select("cal_oauth_access_token, cal_oauth_refresh_token, cal_oauth_expires_at")
    .eq("id", tutorUserId)
    .maybeSingle();
  if (error || !data) return null;
  const accessToken = opened(data.cal_oauth_access_token);
  const refreshToken = opened(data.cal_oauth_refresh_token);
  if (!accessToken || !refreshToken) return null;

  const expiresAt = data.cal_oauth_expires_at ? new Date(data.cal_oauth_expires_at) : null;
  const stillValid = expiresAt !== null && expiresAt.getTime() - Date.now() > 60_000;
  if (stillValid) return accessToken;

  // Refresh lazily.
  try {
    const fresh = await refreshAccessToken(refreshToken);
    const { error: updErr } = await supabase
      .from("users")
      .update({
        cal_oauth_access_token: kept(fresh.accessToken),
        cal_oauth_refresh_token: kept(fresh.refreshToken),
        cal_oauth_expires_at: fresh.expiresAt.toISOString(),
      })
      .eq("id", tutorUserId);
    if (updErr) {
      console.error("[cal-oauth] failed to persist refreshed token:", updErr);
    }
    return fresh.accessToken;
  } catch (err) {
    console.error("[cal-oauth] refresh failed for tutor", tutorUserId, err);
    return null;
  }
}

/** Claims the one email every 24 hours that says this tutor has no booking calendar yet
 *  (src/lib/bookings/setup-alert.ts). Two students at once cannot both win it: the claim is a single
 *  conditional update. Answers the claim's stamp, or null when the day's email has gone. */
export async function claimSetupAlert(tutorUserId: string): Promise<string | null> {
  const now = Date.now();
  const stamp = new Date(now).toISOString();
  const cutoff = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await createAdminClient()
    .from("users")
    .update({ cal_setup_alerted_at: stamp })
    .eq("id", tutorUserId)
    .or(`cal_setup_alerted_at.is.null,cal_setup_alerted_at.lt.${cutoff}`)
    .select("id");
  if (error) throw error;
  return data && data.length > 0 ? stamp : null;
}

/** Gives a claim back when its email failed, so the next student who is stopped tries again. */
export async function releaseSetupAlert(tutorUserId: string, stamp: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("users")
    .update({ cal_setup_alerted_at: null })
    .eq("id", tutorUserId)
    .eq("cal_setup_alerted_at", stamp);
  if (error) console.error("[bookings] could not give the setup alert back", error.message);
}
