import "server-only";
// The links that open chat pictures, signed at the moment they are needed (media.ts says how a
// picture is kept, and why).
import { createAdminClient } from "@/lib/supabase/server";
import { chatMediaPath, PICTURE_LINK_SECONDS } from "./media";

/** Slack keeps the link itself, and nobody signs it again there. */
export const SLACK_LINK_SECONDS = 60 * 60 * 24 * 30;

async function sign(paths: string[], seconds: number): Promise<Map<string, string>> {
  const wanted = [...new Set(paths)];
  if (wanted.length === 0) return new Map();
  const { data, error } = await createAdminClient()
    .storage.from("chat-media")
    .createSignedUrls(wanted, seconds);
  if (error) throw error;
  return new Map(
    (data ?? []).flatMap((d) => (d.path && d.signedUrl && !d.error ? [[d.path, d.signedUrl]] : []))
  );
}

/** Opens the pictures of a page of messages in one request, and answers with each message's links. A
 *  picture that cannot be opened is left out: the words are still shown. */
export async function openPictures(
  messages: { media_urls: string[] | null }[]
): Promise<(kept: string[] | null) => string[]> {
  const paths = messages.flatMap((m) => m.media_urls ?? []).flatMap((k) => chatMediaPath(k) ?? []);
  const links = await sign(paths, PICTURE_LINK_SECONDS).catch((e: unknown) => {
    console.error("[chat] the pictures could not be opened", e);
    return new Map<string, string>();
  });
  return (kept) => (kept ?? []).flatMap((k) => links.get(chatMediaPath(k) ?? "") ?? []);
}

/** Links to every picture of one message, for a check or a delivery that must see them all: throws
 *  when one cannot be opened, so a picture nobody looked at is never delivered. */
export async function mustOpen(
  kept: string[],
  seconds: number = PICTURE_LINK_SECONDS
): Promise<string[]> {
  const paths = kept.map((k) => chatMediaPath(k) ?? "");
  const links = await sign(paths, seconds);
  return paths.map((p) => {
    const link = links.get(p);
    if (!link) throw new Error("chat: a picture could not be opened");
    return link;
  });
}
