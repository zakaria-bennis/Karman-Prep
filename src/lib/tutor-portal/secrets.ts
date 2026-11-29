// Secrets a tutor gives the portal (a Fireflies API key, Zoom and email sign-in tokens) are kept
// only encrypted: AES-256-GCM with the server's TUTOR_SECRETS_KEY (32 bytes, base64). With no key
// configured nothing is stored at all, and the portal asks for the secret each time it is needed.
import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function key(): Buffer | null {
  const raw = process.env.TUTOR_SECRETS_KEY;
  if (!raw) return null;
  const k = Buffer.from(raw, "base64");
  return k.length === 32 ? k : null;
}

/** Whether the portal can store a secret safely. */
export const canStoreSecrets = () => key() !== null;

/** "v1.<iv>.<tag>.<data>", base64url; null with no key. */
export function seal(plain: string): string | null {
  const k = key();
  if (!k) return null;
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv, c.getAuthTag(), data]
    .map((p) => (typeof p === "string" ? p : p.toString("base64url")))
    .join(".");
}

/** The secret back, or null if there is no key or it does not open. */
export function unseal(sealed: string | null | undefined): string | null {
  const k = key();
  if (!k || !sealed) return null;
  const [v, iv, tag, data] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !data) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
