"use client";

// A tutor's own links, set once (founder, 2026-11-30). An outside tutor has Zoom's alone:
//   Zoom       a personal meeting link pasted once (works today: Start for the tutor, Join for the
//              student and parent, in all three portals), and, for transcripts, the tutor's own Zoom
//              set up and connected, a step at a time (SetupGuide.tsx)
//   Email      statuses from the tutor's own Gmail or Outlook, once Karman registers those apps
//   Notetaker  a Fireflies key
// Anything not yet registered says "Coming soon" instead of offering a button that does nothing.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { Group, Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import {
  actionSaveFirefliesKey,
  actionSaveZoomLink,
  actionTutorLinks,
  actionUnlink,
  type TutorLinks,
} from "./settings-actions";
import { Sheet } from "./Bits";
import { SetupGuide } from "./SetupGuide";
import { useTutor } from "./tutorData";
import { seen, useConnections } from "./useConnections";
import cal from "./calendar.module.css";

type Said = { tone: "done" | "problem"; text: string };
const UNSENT: Said = { tone: "problem", text: "That didn't save. Try again." };

export function AccountLinks({
  notice,
  here,
  zoomOnly = false,
}: {
  /** Why a Zoom or email link failed, back from connecting it. */
  notice: string | null;
  /** Back from connecting one: open on these. */
  here: boolean;
  /** An outside tutor: no email of their own to link, and no notetaker. */
  zoomOnly?: boolean;
}) {
  const { readOnly } = useTutor();
  const { all, checking } = useConnections();
  const zoomNow = all.find((c) => c.service === "zoom" && c.health !== "off");
  const [links, setLinks] = useState<TutorLinks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState("");
  const [key, setKey] = useState("");
  const [said, setSaid] = useState<Partial<Record<"zoom" | "steps" | "mail" | "ff", Said>>>({});
  const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("guide")) setGuide(true);
  }, []);
  useEffect(() => {
    if (here) top.current?.scrollIntoView?.({ block: "start" });
  }, [here]);
  const load = useCallback(() => {
    setError(null);
    actionTutorLinks().then(
      (r) => {
        if (!r.ok) return setError(r.error);
        setLinks(r.value);
        setZoom(r.value.zoomLink ?? "");
      },
      () => setError("This didn't load. Check the connection and try again.")
    );
  }, []);
  // read again once the check has come back: the steps below are what it found
  useEffect(() => {
    if (!checking) load();
  }, [load, checking]);

  /** Runs one change, says how it went under its own control, and reads the links again. */
  const change = async (
    at: "zoom" | "steps" | "mail" | "ff",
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
  const say = (at: "zoom" | "steps" | "mail" | "ff"): ReactNode =>
    said[at] && <Say tone={said[at].tone}>{said[at].text}</Say>;

  if (error)
    return (
      <Group title="Zoom, email and notetaker">
        <Row name="Not loaded" note={error}>
          <button type="button" className={kit.quiet} onClick={load}>
            Try again
          </button>
        </Row>
        {notice && <Say tone="problem">{notice}</Say>}
      </Group>
    );
  if (!links) return null;
  const steps = links.zoom.setup;
  const ready = steps.filter((l) => l.state === "ready").length;
  const changed = zoom.trim() !== (links.zoomLink ?? "");

  return (
    <>
      <div ref={top} style={{ scrollMarginTop: 16 }}>
        <Group title="Zoom">
          <form
            className={settings.inline}
            onSubmit={(e) => {
              e.preventDefault();
              if (changed)
                void change(
                  "zoom",
                  () => actionSaveZoomLink({ link: zoom.trim() || null }),
                  !zoom.trim()
                    ? "Removed."
                    : zoomOnly
                      ? "Saved. Your students join here."
                      : "Saved. Students and parents join here."
                );
            }}
          >
            <label className={settings.field}>
              <span>Your meeting link</span>
              <input
                value={zoom}
                onChange={(e) => setZoom(e.target.value)}
                placeholder="https://us02web.zoom.us/j/..."
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                readOnly={readOnly}
              />
            </label>
            <button type="submit" className={kit.quiet} disabled={readOnly || busy || !changed}>
              Save
            </button>
          </form>
          {say("zoom")}
          {zoomNow && (
            <Row
              name={zoomNow.account ?? (zoomNow.plan ? "Your Zoom" : "Zoom")}
              note={[
                zoomNow.plan && (zoomNow.plan === "paid" ? "Paid plan" : "Free plan"),
                zoomNow.health === "unsure"
                  ? checking
                    ? "Checking"
                    : "Couldn't check just now"
                  : zoomNow.checkedAt && `Checked ${seen(zoomNow.checkedAt)}`,
              ]
                .filter(Boolean)
                .join(". ")}
            />
          )}
          {zoomNow?.fix && (
            <>
              <Say tone="problem">{zoomNow.fix.says}</Say>
              <div className={cal.acts}>
                <a
                  className={kit.go}
                  href={readOnly ? undefined : zoomNow.fix.href}
                  role={readOnly ? "link" : undefined}
                  aria-disabled={readOnly || undefined}
                  {...(zoomNow.fix.href.startsWith("http")
                    ? { target: "_blank", rel: "noreferrer" }
                    : {})}
                >
                  {zoomNow.fix.label}
                </a>
              </div>
            </>
          )}
          {/* offered to an outside tutor once Zoom lets them connect (links.ts zoomOpenTo) */}
          {(!zoomOnly || links.zoom.ready) && (
            <Row name="Session transcripts" note={`${ready} of ${steps.length} steps done`}>
              {links.zoom.connected && (
                <button
                  type="button"
                  className={kit.quiet}
                  disabled={readOnly || busy}
                  onClick={() =>
                    void change("steps", () => actionUnlink({ service: "zoom" }), "Disconnected.")
                  }
                >
                  Disconnect
                </button>
              )}
              <button type="button" className={kit.quiet} onClick={() => setGuide(true)}>
                {ready === steps.length ? "See steps" : "Set up"}
              </button>
            </Row>
          )}
          {say("steps")}
          {notice && <Say tone="problem">{notice}</Say>}
        </Group>
      </div>

      {!zoomOnly && (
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
      )}

      <Sheet
        open={guide}
        title="Zoom set-up"
        wide
        onClose={() => {
          setGuide(false);
          load();
        }}
      >
        <SetupGuide
          lines={steps}
          ready={links.zoom.ready}
          onClose={() => {
            setGuide(false);
            load();
          }}
        />
      </Sheet>
    </>
  );
}
