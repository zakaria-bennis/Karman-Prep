// The one call to POST /api/play/start (warm.ts, dailyMix.ts).
import type { StartAhead } from "@/app/api/play/start/route";

export async function postStart(ahead: StartAhead): Promise<unknown> {
  const res = await fetch("/api/play/start", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(ahead),
  });
  return res.json();
}
