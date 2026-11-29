"use client";

// A Karman tutor's own links, set once (founder, 2026-11-30):
//   Zoom       a personal meeting link pasted once (works today: Start for the tutor, Join for the
//              student and parent, in all three portals), or Connect Zoom (a meeting per session,
//              its transcript back) once Karman registers a Zoom app
//   Email      statuses from the tutor's own Gmail or Outlook, once Karman registers those apps
//   Notetaker  a Fireflies key; any other notetaker's notes are pasted on the status page
// Anything not yet registered says "Coming soon" instead of offering a button that does nothing.
import { useCallback, useEffect, useState } from "react";
import { Empty } from "./Bits";
import {
  actionSaveFirefliesKey,
  actionSaveZoomLink,
  actionTutorLinks,
  actionUnlink,
  type TutorLinks,
} from "./settings-actions";
import { useTutor } from "./tutorData";
import t from "./tutor.module.css";

function Soon() {
  return (
    <span className={t.tag} data-tone="accent">
      Coming soon
    </span>
  );
}

export function AccountLinks() {
  const { readOnly } = useTutor();
  const [links, setLinks] = useState<TutorLinks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState("");
  const [key, setKey] = useState("");
  const [said, setSaid] = useState<Record<string, string>>({});
  const load = useCallback(() => {
    actionTutorLinks().then((r) => {
      if (!r.ok) return setError(r.error);
      setLinks(r.value);
      setZoom(r.value.zoomLink ?? "");
    });
  }, []);
  useEffect(load, [load]);
  const say = (k: string, v: string) => setSaid((s) => ({ ...s, [k]: v }));

  if (error)
    return (
      <section className={t.glass}>
        <Empty title="These didn't open" line={error} />
      </section>
    );
  if (!links)
    return (
      <div className={t.split}>
        <div className={t.skeleton} />
        <div className={t.skeleton} />
      </div>
    );

  return (
    <div className={t.split}>
      <section className={t.glass} aria-labelledby="zoom">
        <h2 id="zoom">Zoom</h2>
        <p className={t.mute} style={{ padding: "0 4px" }}>
          Your meeting link. Start opens it for you, and Join opens it for your students and their
          parents.
        </p>
        <label className={t.field}>
          Your Zoom link
          <input
            value={zoom}
            onChange={(e) => setZoom(e.target.value)}
            placeholder="https://us02web.zoom.us/j/..."
            inputMode="url"
            disabled={readOnly}
          />
        </label>
        <div className={t.actions}>
          <button
            type="button"
            className={t.go}
            disabled={readOnly || zoom.trim() === (links.zoomLink ?? "")}
            onClick={async () => {
              const r = await actionSaveZoomLink({ link: zoom.trim() || null });
              say("zoom", r.ok ? "Saved." : r.error);
              if (r.ok) load();
            }}
          >
            Save
          </button>
        </div>
        {said.zoom && (
          <p className={t.mute} role="status">
            {said.zoom}
          </p>
        )}
        <div className={t.row} style={{ minHeight: 56 }}>
          <span className={t.rowText}>
            <b>Connect Zoom</b>
            <span>A meeting for each session, and its transcript for the status.</span>
          </span>
          <span className={t.rowEnd}>
            {!links.zoom.ready ? (
              <Soon />
            ) : links.zoom.connected ? (
              <button
                type="button"
                className={t.soft}
                disabled={readOnly}
                onClick={async () => (await actionUnlink({ service: "zoom" })).ok && load()}
              >
                Disconnect
              </button>
            ) : (
              <a className={t.soft} href="/api/tutor/link/zoom/start" aria-disabled={readOnly}>
                Connect
              </a>
            )}
          </span>
        </div>
      </section>

      <section className={t.glass} aria-labelledby="mail">
        <h2 id="mail">Email</h2>
        <p className={t.mute} style={{ padding: "0 4px" }}>
          Statuses can go out from your own address. Until you link one, they go from Karman and
          replies come to you.
        </p>
        {links.mail.linked ? (
          <div className={t.row} style={{ minHeight: 56 }}>
            <span className={t.rowText}>
              <b>{links.mail.linked === "google" ? "Gmail" : "Outlook"}</b>
              <span>{links.mail.address ?? "Linked"}</span>
            </span>
            <span className={t.rowEnd}>
              <button
                type="button"
                className={t.soft}
                disabled={readOnly}
                onClick={async () => (await actionUnlink({ service: "mail" })).ok && load()}
              >
                Unlink
              </button>
            </span>
          </div>
        ) : (
          (["google", "microsoft"] as const).map((p) => (
            <div key={p} className={t.row} style={{ minHeight: 56 }}>
              <span className={t.rowText}>
                <b>{p === "google" ? "Gmail" : "Outlook"}</b>
                <span>{p === "google" ? "Google accounts" : "Microsoft accounts"}</span>
              </span>
              <span className={t.rowEnd}>
                {links.mail[p] ? (
                  <a className={t.soft} href={`/api/tutor/link/${p}/start`}>
                    Link
                  </a>
                ) : (
                  <Soon />
                )}
              </span>
            </div>
          ))
        )}
      </section>

      <section className={t.glass} aria-labelledby="notetaker">
        <h2 id="notetaker">Notetaker</h2>
        <p className={t.mute} style={{ padding: "0 4px" }}>
          Granola, Wispr, Otter or any other: paste or upload the notes on a session&apos;s status
          page. Fireflies and Zoom can be fetched from there too.
        </p>
        {links.fireflies.canStore ? (
          <>
            <label className={t.field}>
              {links.fireflies.saved ? "Fireflies key (saved)" : "Fireflies key"}
              <input
                value={key}
                onChange={(e) => setKey(e.target.value)}
                type="password"
                autoComplete="off"
                placeholder={links.fireflies.saved ? "Saved. Paste a new one to replace it." : ""}
                disabled={readOnly}
              />
            </label>
            <div className={t.actions}>
              <button
                type="button"
                className={t.go}
                disabled={readOnly || key.trim().length < 10}
                onClick={async () => {
                  const r = await actionSaveFirefliesKey({ key: key.trim() });
                  say("ff", r.ok ? "Saved, encrypted." : r.error);
                  if (r.ok) {
                    setKey("");
                    load();
                  }
                }}
              >
                Save key
              </button>
              {links.fireflies.saved && (
                <button
                  type="button"
                  className={t.soft}
                  disabled={readOnly}
                  onClick={async () => (await actionSaveFirefliesKey({ key: null })).ok && load()}
                >
                  Remove
                </button>
              )}
            </div>
          </>
        ) : (
          <p className={t.mute} style={{ padding: "0 4px" }}>
            Fireflies keys can&apos;t be kept here yet. You type yours in when you fetch a
            transcript, and it isn&apos;t kept.
          </p>
        )}
        {said.ff && (
          <p className={t.mute} role="status">
            {said.ff}
          </p>
        )}
      </section>
    </div>
  );
}
