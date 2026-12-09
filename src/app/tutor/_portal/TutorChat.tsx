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
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import type { PortalData } from "@/lib/portal/data";
import { Empty, Head } from "./Bits";
import { useTutor } from "./tutorData";
import t from "./tutor.module.css";

/** Chat asks only whether someone is signed in (a non-null context). */
const SIGNED_IN = {} as PortalData;

export default function TutorChat({
  rail,
  with: chatWith = null,
}: {
  rail: boolean;
  with?: string | null;
}) {
  const { students, classes } = useTutor();
  // on a phone an open chat takes the page: its name, and the way back to the list
  const [trail, setTrail] = useState<Trail | null>(null);
  // the design page's made-up chats never show here
  useEffect(() => chat.empty(), []);
  // a chat's times are the tutor's own ("4:00 PM", "Yesterday"), which the server cannot know, so the
  // chat is drawn once the browser has the page, as in the student portal (useMounted.ts)
  const mounted = useMounted();
  // only a student on this tutor's own roster is opened, under the roster's name; any other ?with=
  // is ignored (the server refuses a tutor's first message to anyone else in any case)
  const found = chatWith ? students.find((s) => s.clerkId === chatWith) : undefined;
  const target = found ? { id: found.clerkId, name: found.name } : null;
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
      {mounted && (
        <PortalDataProvider data={SIGNED_IN}>
          <Chat rail={rail} alone={false} onTrail={setTrail} openWith={target} />
        </PortalDataProvider>
      )}
    </div>
  );
}
