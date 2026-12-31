import "server-only";
// Where our copies stand: a storage of their own with no public address (RECORDINGS in wrangler.toml).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { FilmStore } from "@/lib/lessons/film-door";

export interface RecordingStore extends FilmStore {
  put(key: string, value: ReadableStream, options?: object): Promise<{ size: number } | null>;
  delete(keys: string | string[]): Promise<void>;
}

/** Null until the storage is made and named in wrangler.toml. */
export async function recordingStore(): Promise<RecordingStore | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return (env as { RECORDINGS?: RecordingStore }).RECORDINGS ?? null;
  } catch {
    return null;
  }
}

export const fileOf = (id: string, part: number) => `sessions/${id}/${part}.mp4`;
