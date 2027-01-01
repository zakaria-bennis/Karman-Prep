// A status's email asked for under one name, which the provider sends once: one whose answer was lost is asked for once
// more. Every status to parents goes through here.
import "server-only";

type Answer = { data: { id: string } | null; error: { name?: string; message?: string } | null };

/** The provider never answered, or failed at its end: the email may have gone. */
const LOST = ["", "application_error", "internal_server_error"];
/** Other words went under its name. */
export const OTHER_WORDS = "invalid_idempotent_request";
export const UNSURE =
  "We couldn't tell if it was sent. Press Send again today: the parents get it only once.";

/** `lost`: it still can't be told whether it went. */
export async function mailOnce(send: () => Promise<Answer>): Promise<Answer & { lost: boolean }> {
  const ask = () =>
    send().catch((e: unknown): Answer => ({ data: null, error: { name: "", message: String(e) } }));
  const first = await ask();
  if (first.data?.id || !LOST.includes(first.error?.name ?? "")) return { ...first, lost: false };
  const again = await ask();
  // other words under its name is an answer. Any other refusal says nothing of the first
  const told = again.data?.id || again.error?.name === OTHER_WORDS;
  return { ...again, lost: !told };
}
