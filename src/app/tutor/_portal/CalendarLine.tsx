"use client";

// Schedule's one line about an outside tutor's own calendar, with the way to it in Account (Connections.tsx).
// Nothing shows until a calendar is set up on the server (src/lib/tutor-calendar/).
import { SERVICE_NAME } from "@/lib/tutor-connections/health";
import type { Go } from "./go";
import { useTutor } from "./tutorData";
import s from "./calendar.module.css";

export function CalendarLine({ onGo }: { onGo: Go }) {
  const { calendar } = useTutor();
  if (!calendar) return null;
  const { linked, offered } = calendar;
  const fine = linked?.state === "on" || linked?.state === "late";
  return (
    <p className={s.line}>
      <span>
        {linked
          ? `${fine ? "Shown in " : ""}${SERVICE_NAME[linked.provider]}${fine ? "" : " disconnected"}`
          : `See these in ${offered.map((p) => SERVICE_NAME[p]).join(" or ")}`}
      </span>
      <button type="button" onClick={() => onGo({ page: "account" })}>
        {fine ? "Change" : linked ? "Connect again" : "Connect"}
      </button>
    </p>
  );
}
