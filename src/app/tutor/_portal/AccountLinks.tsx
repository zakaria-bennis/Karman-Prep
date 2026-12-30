"use client";

// A Karman tutor's own links, set once (founder, 2026-11-30). Zoom's are in Connections (ZoomLink.tsx).
//   Email      statuses from the tutor's own Gmail or Outlook, once Karman registers those apps
//   Notetaker  a Fireflies key
// Anything not yet registered says "Coming soon" instead of offering a button that does nothing.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { Group, Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import {
  actionSaveFirefliesKey,
  actionTutorLinks,
  actionUnlink,
  type TutorLinks,
} from "./settings-actions";
import { useTutor } from "./tutorData";

type Said = { tone: "done" | "problem"; text: string };
const UNSENT: Said = { tone: "problem", text: "That didn't save. Try again." };

export function AccountLinks() {
  const { readOnly } = useTutor();
  const [links, setLinks] = useState<TutorLinks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [key, setKey] = useState("");
  const [said, setSaid] = useState<Partial<Record<"mail" | "ff", Said>>>({});
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setError(null);
    actionTutorLinks().then(
      (r) => {
        if (!r.ok) return setError(r.error);
        setLinks(r.value);
      },
      () => setError("This didn't load. Check the connection and try again.")
    );
  }, []);
  useEffect(() => load(), [load]);

  /** Runs one change, says how it went under its own control, and reads the links again. */
  const change = async (
    at: "mail" | "ff",
    job: () => Promise<{ ok: true } | { ok: false; error: string }>,
    done: string
  ) => {
    setBusy(true);
    const r = await job().catch(() => ({ ok: false as const, error: UNSENT.text }));
    setBusy(false);
    setSaid((was) => ({
      ...was,
      [at]: r.ok ? { tone: "done", text: done } : { tone: "problem", text: r.error },
    }));
    if (r.ok) load();
    return r.ok;
  };
  const say = (at: "mail" | "ff"): ReactNode =>
    said[at] && <Say tone={said[at].tone}>{said[at].text}</Say>;

  if (error)
    return (
      <Group title="Email and notetaker">
        <Row name="Not loaded" note={error}>
          <button type="button" className={kit.quiet} onClick={load}>
            Try again
          </button>
        </Row>
      </Group>
    );
  if (!links) return null;

  return (
    <>
      <Group title="Send statuses from">
        {links.mail.linked ? (
          <Row
            name={links.mail.linked === "google" ? "Gmail" : "Outlook"}
            note={links.mail.address ?? "Linked"}
          >
            <button
              type="button"
              className={kit.quiet}
              disabled={readOnly || busy}
              onClick={() =>
                void change("mail", () => actionUnlink({ service: "mail" }), "Unlinked.")
              }
            >
              Unlink
            </button>
          </Row>
        ) : (
          <>
            <Row name="Karman" note="Replies come to you">
              <b>In use</b>
            </Row>
            {(["google", "microsoft"] as const).map((p) => (
              <Row key={p} name={p === "google" ? "Gmail" : "Outlook"}>
                {links.mail[p] ? (
                  <a
                    className={kit.quiet}
                    href={readOnly ? undefined : `/api/tutor/link/${p}/start`}
                    role={readOnly ? "link" : undefined}
                    aria-disabled={readOnly || undefined}
                  >
                    Link
                  </a>
                ) : (
                  <small>Coming soon</small>
                )}
              </Row>
            ))}
          </>
        )}
        {say("mail")}
      </Group>

      <Group title="Notetaker">
        {links.fireflies.canStore ? (
          <form
            className={settings.inline}
            onSubmit={(e) => {
              e.preventDefault();
              void change(
                "ff",
                () => actionSaveFirefliesKey({ key: key.trim() }),
                "Saved, encrypted."
              ).then((ok) => ok && setKey(""));
            }}
          >
            <label className={settings.field}>
              <span>{links.fireflies.saved ? "Fireflies key, saved" : "Fireflies key"}</span>
              <input
                value={key}
                onChange={(e) => setKey(e.target.value)}
                type="password"
                autoComplete="off"
                placeholder={links.fireflies.saved ? "Paste a new one to replace it" : ""}
                readOnly={readOnly}
              />
            </label>
            {links.fireflies.saved && key.trim() === "" ? (
              <button
                type="button"
                className={kit.quiet}
                disabled={readOnly || busy}
                onClick={() =>
                  void change("ff", () => actionSaveFirefliesKey({ key: null }), "Removed.")
                }
              >
                Remove
              </button>
            ) : (
              <button
                type="submit"
                className={kit.quiet}
                disabled={readOnly || busy || key.trim().length < 10}
              >
                Save
              </button>
            )}
          </form>
        ) : (
          <Row name="Fireflies">
            <small>Coming soon</small>
          </Row>
        )}
        {say("ff")}
      </Group>
    </>
  );
}
