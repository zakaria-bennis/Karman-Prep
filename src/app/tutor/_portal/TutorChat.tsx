"use client";

// Chat: two views under one tab (founder, 2026-12-20), switched in the heading.
//   Chat      the student portal's own Chat, which already serves tutors (src/app/api/chat/me says
// staff: every class they teach, posting announcements, and a private chat with each student).
//             Above the students stand their parents, each in a private chat with this tutor (ParentChat.tsx)
//   Statuses  each session's status to the parents, to review and send (Statuses.tsx)
// The page is given a student portal context so its live chat starts; the tutor's own data is not
// a student's, and Chat reads nothing else from it.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Trail } from "@/app/dashboard/student/_portal/MistakeLog";
import { browserOf } from "@/app/dashboard/student/_portal/browserKeys";
import { PortalDataProvider } from "@/app/dashboard/student/_portal/portalData";
import { Chat } from "@/app/dashboard/student/_portal/lazyTabs";
import { keepOpen, lastOpen } from "@/app/dashboard/student/_portal/chatOpen";
import { chat } from "@/app/dashboard/student/_portal/chatStore";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import type { PortalData } from "@/lib/portal/data";
import { Empty, Head, Seg } from "./Bits";
import { chatNames } from "./chatNames";
import { ChatPause } from "./ChatPause";
import { familyKey, type Go } from "./go";
import { NotYours, ParentRows, ParentsLost, ParentTalk } from "./ParentChat";
import Statuses from "./Statuses";
import { useTutor, useTutorViewer } from "./tutorData";
import t from "./tutor.module.css";

/** The address says something else from now on, and it is no step for Back: what it asked for is over, or open again. */
const rewrite = (change: (q: URLSearchParams) => void) => {
  const q = new URLSearchParams(window.location.search);
  change(q);
  window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
};
/** Another student was chosen than the one asked for: a reload must not bring that one back. */
const chose = () => rewrite((q) => q.delete("with"));
/** How a parent's chat is kept as the last one open (chatOpen.ts). */
const PARENT = "parent:";

export default function TutorChat({
  rail,
  with: chatWith = null,
  family = null,
  statuses: asked = false,
  open = null,
  reviewed = 0,
  onGo,
}: {
  rail: boolean;
  with?: string | null;
  /** The parent whose chat is open (go.ts, familyKey). */
  family?: string | null;
  /** The Statuses view, and the session whose status is open. */
  statuses?: boolean;
  open?: string | null;
  reviewed?: number;
  onGo: Go;
}) {
  const { students, classes, families, closed = [] } = useTutor();
  // Chat asks only whose it is. Said here too: the last chat open is looked up before Chat is drawn
  const viewer = useTutorViewer();
  browserOf(viewer);
  const signedIn = useMemo(() => ({ viewer: viewer ?? undefined }) as PortalData, [viewer]);
  const parent = families?.find((f) => familyKey(f) === family);
  const back = useCallback(() => onGo({ page: "chat" }), [onGo]);
  // a parent's chat that was open last is open again, as a student's is (Chat.tsx)
  useEffect(() => {
    const last = lastOpen();
    if (rail && !asked && !chatWith && !family && last?.startsWith(PARENT))
      rewrite((q) => q.set("family", last.slice(PARENT.length)));
    // as the page is opened, or Statuses left: closing that chat does not open it again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rail, asked]);
  const parentKey = parent && !asked ? familyKey(parent) : null;
  useEffect(() => {
    if (parentKey) keepOpen(PARENT + parentKey);
  }, [parentKey]);
  // on a phone an open chat takes the page: its name, and the way back to the list
  const [trail, setTrail] = useState<Trail | null>(null);
  // the design page's made-up chats never show here
  useEffect(() => chat.empty(), []);
  // two students whose names read the same in Chat are told apart
  const names = useMemo(
    () => chatNames([...students, ...closed], classes),
    [students, closed, classes]
  );
  // a chat's times are the tutor's own ("4:00 PM", "Yesterday"), which the server cannot know, so the
  // chat is drawn once the browser has the page, as in the student portal (useMounted.ts)
  const mounted = useMounted();
  // only a student of this tutor's own, or of a closed class of theirs, is opened, by name; any other ?with=
  // is ignored (the server refuses a tutor's first message to anyone else in any case)
  const found = chatWith ? [...students, ...closed].find((s) => s.clerkId === chatWith) : undefined;
  const target = found ? { id: found.clerkId, name: found.name } : null;
  // the switch shows what was chosen at once: the address, which the page follows, can wait for the server
  const [statuses, setStatuses] = useState(asked);
  const [was, setWas] = useState(asked);
  if (was !== asked) {
    setWas(asked);
    setStatuses(asked);
  }
  const views = (
    <Seg
      label="Show"
      options={[
        { id: "chat", name: "Chat" },
        { id: "statuses", name: "Statuses" },
      ]}
      value={statuses ? "statuses" : "chat"}
      onChange={(v) => {
        setStatuses(v === "statuses");
        onGo({ page: "chat", view: v === "statuses" ? "statuses" : undefined });
      }}
    />
  );
  if (statuses) {
    // on a phone an open status takes the page; its heading leads back to the list
    const alone = !rail && !!open;
    return (
      <div className={t.page}>
        <Head
          title={alone ? "Status" : "Chat"}
          back={
            alone
              ? { label: "Statuses", go: () => onGo({ page: "chat", view: "statuses" }) }
              : undefined
          }
        >
          {alone ? null : views}
        </Head>
        <Statuses open={open} reviewed={reviewed} wide={rail} onGo={onGo} />
      </div>
    );
  }
  if (students.length === 0 && classes.length === 0 && closed.length === 0)
    return (
      <div className={t.page}>
        <Head title="Chat">{views}</Head>
        <section className={t.glass}>
          <Empty
            title="No chats yet"
            line="Your classes and students show up here once you are matched."
          />
        </section>
      </div>
    );
  return (
    <div className={`${t.page} ${t.chats}`}>
      <Head
        title={trail?.name ?? "Chat"}
        back={trail ? { label: trail.back, go: trail.go } : undefined}
      >
        {trail ? null : views}
      </Head>
      {mounted && (
        <PortalDataProvider data={signedIn}>
          <Chat
            rail={rail}
            alone={false}
            onTrail={setTrail}
            openWith={target}
            begins={!chatWith && !family}
            onChoose={chatWith ? chose : undefined}
            peer="Student"
            names={names}
            above={
              <>
                {chatWith && !found && <NotYours />}
                {families === null ? (
                  <ParentsLost />
                ) : families?.length ? (
                  <ParentRows
                    families={families}
                    open={parent ? familyKey(parent) : null}
                    onOpen={(key) => onGo({ page: "chat", family: key })}
                  />
                ) : null}
              </>
            }
            beside={
              parent
                ? {
                    name: parent.parent,
                    pane: <ParentTalk key={familyKey(parent)} family={parent} />,
                    close: back,
                  }
                : null
            }
            noteOn={(id) =>
              students.some((s) => s.clerkId === id) && <ChatPause key={id} clerkId={id} inChat />
            }
          />
        </PortalDataProvider>
      )}
    </div>
  );
}
