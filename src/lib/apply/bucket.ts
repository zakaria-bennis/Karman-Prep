import "server-only";
// The private storage the files of an application go to: Cloudflare R2, through the APPLICATIONS binding in
// wrangler.toml. It has no public address and must never get one. `next dev` has a storage of its own on the computer.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { FilmStore } from "@/lib/lessons/film-door";

export interface Part {
  partNumber: number;
  etag: string;
}
interface Upload {
  uploadId: string;
  uploadPart(n: number, body: Uint8Array): Promise<Part>;
  complete(parts: Part[]): Promise<{ size: number }>;
  abort(): Promise<void>;
}
export interface Bucket extends FilmStore {
  createMultipartUpload(
    key: string,
    options: { httpMetadata: { contentType: string } }
  ): Promise<Upload>;
  resumeMultipartUpload(key: string, uploadId: string): Upload;
  list(options: { prefix: string }): Promise<{ objects: { key: string }[] }>;
  delete(keys: string[]): Promise<void>;
}

/** Throws when there is none: an upload then says that it failed, and nothing is lost in silence. */
export async function bucket(): Promise<Bucket> {
  const { env } = await getCloudflareContext({ async: true });
  const found = (env as { APPLICATIONS?: Bucket }).APPLICATIONS;
  if (!found) throw new Error("apply: the private storage was not found");
  return found;
}

const folder = (application: string) => `tutor-applications/${application}/`;
export const keyOf = (application: string, file: string) => folder(application) + file;

/** Everything of one application, a file whose row is gone included. Throws unless nothing is left. */
export async function emptyFolder(application: string): Promise<void> {
  const from = await bucket();
  for (let round = 0; round < 10; round++) {
    const { objects } = await from.list({ prefix: folder(application) });
    if (!objects.length) return;
    await from.delete(objects.map((o) => o.key));
  }
  throw new Error("apply: files are still there");
}
