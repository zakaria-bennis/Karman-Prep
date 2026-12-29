"use client";

// A tutor's private link for Apple Calendar (Account): one tap adds their Karman sessions on an iPhone or a Mac.
// They can make a new link, which stops the old one, or turn it off. Apple gives no sign-in for this, so Karman
// never asks for an Apple password and cannot know whose calendar it is: it says when one last read the link.
import { useState } from "react";
import { Group, Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import kit from "@/components/portal-kit/kit.module.css";
import { actionAppleLink, type AppleLink } from "./connection-actions";
import { useTutor } from "./tutorData";
import { seen, useConnections } from "./useConnections";
import s from "./calendar.module.css";

export function AppleCalendar() {
  const { readOnly } = useTutor();
  const mounted = useMounted();
  const apple = useConnections().all.find((c) => c.service === "apple");
  const [link, setLink] = useState<AppleLink | undefined>(undefined);
  const [sure, setSure] = useState<"reset" | "off" | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  if (!apple || !mounted) return null;
  const on = link === undefined ? apple.health !== "off" : link !== null;

  const run = async (what: "show" | "reset" | "off", done: string | null) => {
    setBusy(true);
    const r = await actionAppleLink({ do: what }).catch(() => null);
    setBusy(false);
    if (!r?.ok)
      return setSaid({ tone: "problem", text: r?.error ?? "That didn't work. Try again." });
    setLink(r.value);
    setSure(null);
    setSaid(done ? { tone: "done", text: done } : null);
  };
  const copy = () =>
    navigator.clipboard.writeText(link!.copy).then(
      () => setSaid({ tone: "done", text: "Link copied. Keep it to yourself." }),
      () => setSaid({ tone: "problem", text: "It wasn't copied. Try again." })
    );
  const quiet = (label: string, go: () => void) => (
    <button type="button" className={kit.quiet} disabled={readOnly || busy} onClick={go}>
      {label}
    </button>
  );

  return (
    <div className={s.place}>
      <Group title="Apple Calendar">
        <Row
          name="Your sessions"
          note={
            !on
              ? "On your iPhone, iPad or Mac"
              : apple.checkedAt && link === undefined
                ? `Your calendar last looked ${seen(apple.checkedAt)}`
                : "No calendar has looked yet"
          }
        >
          {!link && quiet(on ? "Show" : "Turn on", () => void run("show", null))}
        </Row>
        {link && !sure && (
          <div className={s.acts}>
            <a className={kit.quiet} href={link.open}>
              Add to Apple Calendar
            </a>
            {quiet("Copy link", () => void copy())}
            {quiet("New link", () => setSure("reset"))}
            {quiet("Turn off", () => setSure("off"))}
          </div>
        )}
        {sure ? (
          <div className={s.sure}>
            <p>
              {sure === "off"
                ? "Your sessions stop updating in Apple Calendar. Delete the Karman calendar there too."
                : "The old link stops working. Add the new one to Apple Calendar again."}
            </p>
            <div className={s.acts}>
              <button
                type="button"
                className={kit.danger}
                disabled={busy}
                onClick={() =>
                  void run(sure, sure === "off" ? "Turned off." : "New link ready. Add it again.")
                }
              >
                {sure === "off" ? "Turn off" : "Make a new link"}
              </button>
              {quiet("Keep it", () => setSure(null))}
            </div>
          </div>
        ) : (
          <p className={s.about}>
            Apple decides how often it looks for changes, so a new session can take a while to show.
            Karman never asks for your Apple password.
          </p>
        )}
        {said && <Say tone={said.tone}>{said.text}</Say>}
      </Group>
    </div>
  );
}
