// What the live site needs set before it takes paying families, read from the Worker's settings at
// request time. Only whether each one is set (and, for keys, which Stripe or Clerk mode) is shown:
// never a value. Listed in the order the launch checklist gives them (docs/launch-checklist.md).

import { aiReady, type AiJob } from "@/lib/ai/host";
import { keyMode } from "@/lib/integrations/key-mode";

export type SetupTone = "good" | "bad" | "warn";
export interface SetupRow {
  label: string;
  state: string;
  tone: SetupTone;
  detail: string;
}

type Env = Record<string, string | undefined>;

const has = (v: string | undefined) => !!v?.trim();

/** One row per setting. `bad` blocks taking payments or sending email, `warn` is test mode or a
 *  default worth a look, `good` is ready. */
export function launchSetup(env: Env): SetupRow[] {
  const sk = keyMode(env.STRIPE_SECRET_KEY, "sk");
  const pk = keyMode(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, "pk");
  const clerk = keyMode(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, "pk");
  const locked = has(env.SITE_PASSWORD);
  const modeRow = (label: string, mode: "live" | "test" | null, detail: string): SetupRow => ({
    label,
    state: mode === "live" ? "Live" : mode === "test" ? "Test mode" : "Missing",
    tone: mode === "live" ? "good" : mode === "test" ? "warn" : "bad",
    detail,
  });
  const setRow = (label: string, value: string | undefined, detail: string): SetupRow => ({
    label,
    state: has(value) ? "Set" : "Missing",
    tone: has(value) ? "good" : "bad",
    detail,
  });
  const aiRow = (label: string, job: AiJob, detail: string): SetupRow => ({
    label,
    state: aiReady(env, job) ? "Set" : "Missing",
    tone: aiReady(env, job) ? "good" : "bad",
    detail,
  });
  return [
    modeRow("Stripe secret key", sk, "Every payment fails without it."),
    modeRow(
      "Stripe publishable key",
      pk,
      sk && pk && sk !== pk
        ? "Its mode differs from the secret key's, so the payment form will not load. Rebuild with the matching key."
        : "Read when the site is built; a change needs a rebuild."
    ),
    setRow(
      "Stripe webhook secret",
      env.STRIPE_WEBHOOK_SECRET,
      "Without it renewals, installments and the hosted Cohort checkout are never recorded."
    ),
    modeRow("Clerk", clerk, "Sign-in. Test mode accounts are separate from live ones."),
    setRow("Resend key", env.RESEND_API_KEY, "Without it every email is skipped quietly."),
    {
      label: "Sender address",
      state: has(env.RESEND_FROM_EMAIL) ? "Set" : "Default",
      tone: has(env.RESEND_FROM_EMAIL) ? "good" : "warn",
      detail: "Its domain must be verified in Resend.",
    },
    setRow(
      "Sale alert address",
      env.ADMIN_NOTIFICATION_EMAIL,
      "Where new sales and form leads are sent."
    ),
    aiRow(
      "AI key, DeepSeek",
      "message-check",
      "Without it photos in chat wait, words go out on two checks in place of three, and the AI is off but for the tutor and Try one like it."
    ),
    aiRow(
      "AI key, Claude",
      "tutor",
      "Without it the tutor and Try one like it are off. Nothing else answers in their place."
    ),
    setRow(
      "Cron secret",
      env.CRON_SECRET,
      "Parent daily emails, alerts, reminders and the check on free trials run on it."
    ),
    setRow(
      "Numbers key",
      env.NUMBERS_KEY,
      "Lets Claude read the Growth page's counts at /api/numbers. Without it that address stays shut."
    ),
    {
      label: "Password lock",
      state: locked ? "On" : "Off",
      tone: locked ? "warn" : "good",
      detail: locked
        ? "Visitors see the password page. Delete the SITE_PASSWORD secret to open the site."
        : "The site is open to everyone.",
    },
  ];
}
