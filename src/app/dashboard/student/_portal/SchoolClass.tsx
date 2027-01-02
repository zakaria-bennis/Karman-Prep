"use client";
// The school classes a student sits in, and the code that joins one (Settings, Parent, tutor and class). A
// student without a name is asked for it first: their teacher sees it, and never their email. Once in, the
// one thing to do next is their homework. `NameForClass` asks a student who joined before names were asked.
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { actionSaveName } from "@/lib/portal/settings-actions";
import { actionJoinClass, type PeopleState } from "@/lib/portal/settings-people-actions";
import lib from "./library.module.css";
import { usePortalData } from "./portalData";
import { Group, Row, Say } from "./settingsControls";
import { setSetting } from "./settingsStore";
import styles from "./settings.module.css";
import { useFreshPage } from "./useFreshPage";

/** A call that threw (the network): the words Settings already uses for a failed change. */
const AGAIN = "That didn't work. Try again.";
const unsent = () => (navigator.onLine ? AGAIN : "You're offline. Try again once you're back.");

type Named = { first: string; last: string };
const NO_ONE: Named = { first: "", last: "" };

function NameFields({ name, onChange }: { name: Named; onChange: (name: Named) => void }) {
  return (
    <>
      <label className={styles.field}>
        <span>First name</span>
        <input
          value={name.first}
          maxLength={60}
          autoComplete="given-name"
          required
          onChange={(e) => onChange({ ...name, first: e.target.value })}
        />
      </label>
      <label className={styles.field}>
        <span>Last name</span>
        <input
          value={name.last}
          maxLength={60}
          autoComplete="family-name"
          onChange={(e) => onChange({ ...name, last: e.target.value })}
        />
      </label>
    </>
  );
}

export function SchoolClass({
  state,
  onChange,
}: {
  state: PeopleState | null;
  onChange: () => void;
}) {
  const data = usePortalData();
  const real = data !== null;
  const asked = useSearchParams().get("class") ?? "";
  const [code, setCode] = useState(asked.toUpperCase().slice(0, 12));
  const [name, setName] = useState(NO_ONE);
  const [nameless, setNameless] = useState(real && !data.name);
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const join = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setProblem(null);
    if (!real) return setJoined("Algebra 2 at Lincoln High");
    setBusy(true);
    const r = await actionJoinClass({ code: code.trim(), ...(nameless ? { name } : {}) }).catch(
      () => null
    );
    setBusy(false);
    if (r && !r.ok && r.nameless && !nameless) {
      // an account with a last name only: the page knew a name, and the first one is still asked for, here
      setName({ first: "", last: data?.name ?? "" });
      return setNameless(true);
    }
    if (!r?.ok) return setProblem(r ? r.error : unsent());
    setJoined(r.joined);
    onChange();
  };
  return (
    <Group title="School class">
      {(state?.classes ?? []).map((c) => (
        <Row key={`${c.name} ${c.school}`} name={c.name} note={c.school ?? undefined} />
      ))}
      {joined ? (
        <>
          <Say tone="done">
            You joined {joined}. Your school&rsquo;s Pro access is active on your account.
          </Say>
          <a className={`${kit.go} ${styles.onward}`} href="/dashboard/student?page=homework">
            Go to Homework
          </a>
        </>
      ) : (
        <form onSubmit={join}>
          {nameless && (
            <>
              <Say>Your teacher sees your name, so type it as they know you.</Say>
              <NameFields name={name} onChange={setName} />
            </>
          )}
          <div className={styles.inline}>
            <label className={styles.field}>
              <span>Class code</span>
              <input
                value={code}
                maxLength={12}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
            </label>
            <button type="submit" className={kit.go} disabled={busy || !code.trim()}>
              {busy ? "Checking" : "Join"}
            </button>
          </div>
        </form>
      )}
      {problem && <Say tone="problem">{problem}</Say>}
    </Group>
  );
}

/** On Homework, for a student a teacher gave work who has no name on their account. */
export function NameForClass() {
  const data = usePortalData();
  const freshPage = useFreshPage();
  const [name, setName] = useState(NO_ONE);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!data || data.name || !data.homework?.work.some((w) => w.className)) return null;
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const r = await actionSaveName(name).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setProblem(r ? r.error : unsent());
    setSetting("name", [r.first, r.last].filter(Boolean).join(" "));
    freshPage();
  };
  return (
    <form className={`${lib.glass} ${styles.settings} ${styles.named}`} onSubmit={save}>
      <h2>What&rsquo;s your name?</h2>
      <p>Your teacher sees it, so type it as they know you.</p>
      <NameFields name={name} onChange={setName} />
      <button type="submit" className={kit.go} disabled={busy || !name.first.trim()}>
        {busy ? "Saving" : "Save"}
      </button>
      {problem && <Say tone="problem">{problem}</Say>}
    </form>
  );
}
