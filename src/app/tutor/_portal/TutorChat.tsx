"use client";

// Chat: the student portal's own Chat, which already serves tutors (src/app/api/chat/me says
// staff: every class they teach, posting announcements, and a private chat with each student).
// The page is given a student portal context so its live chat starts; the tutor's own data is not
// a student's, and Chat reads nothing else from it.
import { useEffect, useState } from "react";
import type { Trail } from "@/app/dashboard/student/_portal/MistakeLog";
import { PortalDataProvider } from "@/app/dashboard/student/_portal/portalData";
import { Chat } from "@/app/dashboard/student/_portal/lazyTabs";
import { chat } from "@/app/dashboard/student/_portal/chatStore";
import type { PortalData } from "@/lib/portal/data";
import { Empty, Head } from "./Bits";
import { useTutor } from "./tutorData";
import t from "./tutor.module.css";

/** Chat asks only whether someone is signed in (a non-null context). */
const SIGNED_IN = {} as PortalData;

export default function TutorChat({ rail }: { rail: boolean }) {
  const { students, classes } = useTutor();
  // on a phone an open chat takes the page: its name, and the way back to the list
  const [trail, setTrail] = useState<Trail | null>(null);
  // the design page's made-up chats never show here
  useEffect(() => chat.empty(), []);
  if (students.length === 0 && classes.length === 0)
    return (
      <div className={t.page}>
        <Head title="Chat" />
        <section className={t.glass}>
          <Empty
            title="No chats yet"
            line="Your classes and students show up here once you are matched."
          />
        </section>
      </div>
    );
  return (
    <div className={t.page}>
      <Head
        title={trail?.name ?? "Chat"}
        back={trail ? { label: trail.back, go: trail.go } : undefined}
      />
      <PortalDataProvider data={SIGNED_IN}>
        <Chat rail={rail} alone={false} onTrail={setTrail} />
      </PortalDataProvider>
    </div>
  );
}
