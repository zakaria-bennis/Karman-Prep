// Everything the tutor portal shows at once: read for the page itself (src/app/tutor/page.tsx), and again behind it
// (/api/tutor/portal).
import "server-only";
import { connectionsOf } from "@/lib/tutor-connections/server";
import type { TutorCaller } from "./access";
import { loadTutorData } from "./load";
import type { TutorData } from "./types";

export async function portalData(caller: TutorCaller): Promise<TutorData> {
  const [data, connections] = await Promise.all([loadTutorData(caller), connectionsOf(caller)]);
  // a Tutor plan that has ended has nothing kept connected
  const open = caller.kind === "staff" || data.seats?.active;
  return { ...data, connections: open ? connections : null };
}
