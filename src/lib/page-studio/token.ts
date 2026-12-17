// The secret in a helper's invite link (src/lib/page-studio/access.ts). 32 random bytes, written in
// URL-safe base64; only its SHA-256 is stored, so the table alone never opens the studio. Web Crypto,
// so it runs the same in the Worker, in Node and in tests.

/** The shape of a link's secret: 43 URL-safe base64 characters. */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
