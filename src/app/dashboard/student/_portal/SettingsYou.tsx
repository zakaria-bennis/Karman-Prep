"use client";

// Settings, the You set: Profile (picture, name, email, ways to sign in) and My SAT (the test dates,
// SettingsSatDates.tsx, and extra time). A signed-in student's name goes to their account (users and
// Clerk), the picture to Clerk and their account. The local sign-in bypass has no Clerk
// session, so there the picture and the ways to sign in are left out. The design page shows
// stand-ins.
import { useClerk, useUser } from "@clerk/nextjs";
import { useRef, useState } from "react";
import { openAccountWindow } from "@/lib/accountWindow";
import { actionSaveName, actionSyncPhoto } from "@/lib/portal/settings-actions";
import { NameFields, waysOf } from "@/components/portal-kit/You";
import { usePortalData } from "./portalData";
import { Group, Row, Say, Seg } from "./settingsControls";
import { ScoreReports } from "./SettingsScores";
import { SatDates } from "./SettingsSatDates";
import { setSetting, useSettings } from "./settingsStore";
import { Me } from "./shellBits";
import kit from "@/components/portal-kit/kit.module.css";
import styles from "./settings.module.css";

type Said = { tone: "done" | "problem"; text: string } | null;

const MAX_PHOTO_MB = 10;

/** The student's picture: their own (Clerk keeps it), or Karman's default one. */
function Photo() {
  const real = usePortalData();
  const { user } = useUser();
  const { photo } = useSettings();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>(null);
  /* a real student needs a real Clerk session to keep a picture */
  const can = !real || Boolean(user);

  const save = async (chosen: File | null) => {
    setSaid(null);
    if (chosen && !chosen.type.startsWith("image/"))
      return setSaid({ tone: "problem", text: "Choose a picture: a JPG, PNG or HEIC file." });
    if (chosen && chosen.size > MAX_PHOTO_MB * 1024 * 1024)
      return setSaid({ tone: "problem", text: `That picture is over ${MAX_PHOTO_MB} MB.` });
    if (!real) return setSetting("photo", chosen ? URL.createObjectURL(chosen) : null);
    if (!user) return;
    setBusy(true);
    try {
      await user.setProfileImage({ file: chosen });
      await user.reload();
      const r = await actionSyncPhoto({});
      if (!r.ok) return setSaid({ tone: "problem", text: r.error });
      setSetting("photo", r.photo);
      setSaid({ tone: "done", text: chosen ? "Your picture is saved." : "Picture removed." });
    } catch {
      setSaid({ tone: "problem", text: "Your picture didn't save. Try a smaller one." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className={styles.photo}>
        <span aria-hidden="true">
          <Me />
        </span>
        {can && (
          <div className={styles.pair}>
            <button
              type="button"
              className={kit.quiet}
              disabled={busy}
              onClick={() => file.current?.click()}
            >
              {busy ? "Saving" : photo ? "Change picture" : "Upload a picture"}
            </button>
            {photo && !busy && (
              <button type="button" className={kit.quiet} onClick={() => void save(null)}>
                Remove
              </button>
            )}
          </div>
        )}
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            e.target.value = "";
            if (chosen) void save(chosen);
          }}
        />
      </div>
      {said && <Say tone={said.tone}>{said.text}</Say>}
    </>
  );
}

/** First and last name, saved when the student leaves a field. */
function Name() {
  const real = usePortalData();
  const s = useSettings();
  const full = real ? real.name : s.name;
  const first = real?.firstName?.trim() || full.split(" ")[0] || "";
  return (
    <NameFields
      first={first}
      last={full.startsWith(first) ? full.slice(first.length).trim() : ""}
      save={async (next) => (real ? actionSaveName(next) : { ok: true, ...next })}
      onSaved={(n) => setSetting("name", `${n.first} ${n.last}`.trim())}
    />
  );
}

/** The ways this student can sign in, and one button to Clerk's own window to change them. */
function SignIn() {
  const real = usePortalData();
  const { user } = useUser();
  const clerk = useClerk();
  if (real && !user) return null;
  const ways: { name: string; note?: string }[] = user
    ? waysOf(user)
    : [{ name: "Google", note: "maya.okafor@example.com" }, { name: "Password" }];
  return (
    <Group title="Ways to sign in">
      {ways.map((way) => (
        <Row key={way.name} name={way.name} note={way.note} />
      ))}
      <div className={styles.pair}>
        <button
          type="button"
          className={kit.quiet}
          onClick={() => user && openAccountWindow(clerk)}
        >
          Manage
        </button>
      </div>
    </Group>
  );
}

export function Profile() {
  const real = usePortalData();
  const { user } = useUser();
  return (
    <>
      <Group>
        <Photo />
        <Name />
        <label className={styles.field}>
          <span>Email</span>
          <input value={real ? (real.email ?? "") : "maya.okafor@example.com"} readOnly />
        </label>
        {/* only with the ways to sign in below, which is where it is changed */}
        {(!real || user) && <Say>To change your email, press Manage under Ways to sign in.</Say>}
      </Group>
      <SignIn />
    </>
  );
}

export function Sat() {
  const s = useSettings();
  return (
    <>
      <SatDates />
      <ScoreReports />
      <Group title="Extra time on the SAT">
        <Seg
          label="Extra time"
          value={s.extraTime}
          options={[
            { value: 1, label: "Standard" },
            { value: 1.5, label: "1.5x" },
            { value: 2, label: "2x" },
          ]}
          onChange={(x) => setSetting("extraTime", x)}
        />
        <Say>Counts from your next practice exam.</Say>
      </Group>
    </>
  );
}
