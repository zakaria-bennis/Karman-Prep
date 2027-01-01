"use client";

// The school portal's Account page (page.tsx says what is on it).
import { useEffect, useRef, useState, type FormEvent } from "react";
import { You } from "@/components/portal-kit/You";
import kit from "@/components/portal-kit/kit.module.css";
import { SkySwitch } from "@/components/shared/SkySwitch";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { Group, Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { saveSchool } from "../admin-actions";
import { useAct } from "./act";
import { useSchoolMode } from "./Frame";
import s from "./account.module.css";

type About = { name: string; contactName: string; contactEmail: string };

function School({ about, readOnly }: { about: About; readOnly: boolean }) {
  const [now, setNow] = useState(about);
  const [kept, setKept] = useState(about);
  const [done, setDone] = useState(false);
  const { run, pending, problem, clear } = useAct();
  // a phone's menu lies over the end of the page, where this is written (a problem comes into view by itself: Say)
  const said = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (done) said.current?.scrollIntoView?.({ block: "nearest" });
  }, [done]);
  const same = (Object.keys(kept) as (keyof About)[]).every((k) => now[k].trim() === kept[k]);
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (same || readOnly) return;
    run(
      () => saveSchool(now),
      (r) => {
        if (!r.ok) return;
        setKept({
          name: now.name.trim(),
          contactName: now.contactName.trim(),
          contactEmail: now.contactEmail.trim(),
        });
        setDone(true);
      }
    );
  };
  const field = (label: string, key: keyof About, max: number, email = false) => (
    <label className={settings.field}>
      <span>{label}</span>
      <input
        value={now[key]}
        maxLength={max}
        inputMode={email ? "email" : undefined}
        autoCapitalize={email ? "none" : undefined}
        autoComplete="off"
        readOnly={readOnly}
        onChange={(e) => {
          setNow({ ...now, [key]: e.target.value });
          setDone(false);
          clear();
        }}
      />
    </label>
  );
  return (
    <form onSubmit={save} noValidate>
      <Group title="School">
        {field("School name", "name", 120)}
        {field("Contact person", "contactName", 120)}
        {field("Contact email", "contactEmail", 254, true)}
        <button
          type="submit"
          className={`${kit.quiet} ${s.fill}`}
          aria-busy={pending || undefined}
          disabled={same || pending || readOnly}
        >
          {pending ? "Saving" : "Save"}
        </button>
        <div ref={said} className={s.said}>
          {done && <Say tone="done">Saved.</Say>}
          {problem && <Say tone="problem">{problem}</Say>}
        </div>
      </Group>
    </form>
  );
}

export function AccountPage({ about, readOnly }: { about: About | null; readOnly: boolean }) {
  const { dark, setDark } = useSchoolMode();
  const { signOut, leaving } = useSignOut();
  return (
    <div className={`${settings.settings} ${s.account}`} data-two={about ? "" : undefined}>
      <You
        end={
          <button
            type="button"
            className={`${kit.quiet} ${s.fill}`}
            disabled={leaving}
            onClick={signOut}
          >
            {leaving ? "Signing out" : "Sign out"}
          </button>
        }
      >
        <Row name="Appearance">
          <SkySwitch dark={dark} onDark={setDark} />
        </Row>
      </You>
      {about && <School about={about} readOnly={readOnly} />}
    </div>
  );
}
