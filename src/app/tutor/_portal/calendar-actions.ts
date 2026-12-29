"use server";

// Disconnect a tutor's own calendar (CalendarLink.tsx). Connecting goes through /api/tutor/calendar.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tutorWriter } from "@/lib/tutor-portal/access";
import { calendarSoon, disconnectCalendar } from "@/lib/tutor-calendar/connection";
import { PROVIDERS } from "@/lib/tutor-calendar/sign-in";
import type { Done } from "./actions";

const input = z.object({ provider: z.enum(PROVIDERS) });

export async function actionDisconnectCalendar(raw: z.infer<typeof input>): Promise<Done> {
  if (!input.safeParse(raw).success) return { ok: false, error: "That didn't work. Try again." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  try {
    await disconnectCalendar(caller.userId);
  } catch {
    return { ok: false, error: "It wasn't disconnected. Try again." };
  }
  calendarSoon(caller.userId);
  revalidatePath("/tutor");
  return { ok: true, value: undefined };
}
