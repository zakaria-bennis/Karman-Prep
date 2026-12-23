/** Outside production, with DEV_MAIL_LOG set to a file path, an email is written to that file (one
 *  JSON line each) and nothing is sent: how a local test reads the founder's alerts and the families'
 *  emails without mailing anyone. Returns true when it was captured. Server only. */
export async function captured(subject: string, lines: string[], to?: string): Promise<boolean> {
  const file = process.env.DEV_MAIL_LOG;
  if (process.env.NODE_ENV === "production" || !file) return false;
  const { appendFile } = await import("node:fs/promises");
  const at = new Date().toISOString();
  await appendFile(file, `${JSON.stringify({ at, ...(to ? { to } : {}), subject, lines })}\n`);
  return true;
}
