"use client";

// "You" in Settings (founder, 2026-12-30): the person's name and how they sign in, in view,
// then support and asking for the account to be deleted. One card for the parent, tutor, school and admin
// accounts; the student's Profile and Plan and billing are made of the same pieces.
import { useClerk, useUser } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { Chevron, Group, Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import { actionSaveYourName, actionYou, type YouData } from "@/lib/account/you-actions";
import { openAccountWindow } from "@/lib/accountWindow";
import { CONTACT } from "@/lib/marketing/offer";
import { plainName } from "@/lib/marketing/lead-rules";
import kit from "./kit.module.css";
import { useTypedEarly } from "./useTypedEarly";

type Name = { first: string; last: string };
type Answer = ({ ok: true } & Name) | { ok: false; error: string };

const UNSAVED = "That didn't save. Check the connection and try again.";
/** As long as a name can be (settings-schemas.ts). */
const LONGEST = 60;
const PROVIDERS: Record<string, string> = {
  google: "Google",
  microsoft: "Microsoft",
  apple: "Apple",
  github: "GitHub",
};

/** First and last name, saved when a field is left. One that did not save stays as typed, with a way to try
 *  again beside the reason. */
export function NameFields({
  first: startFirst,
  last: startLast,
  save,
  onSaved,
  locked = false,
}: Name & {
  save: (next: Name) => Promise<Answer>;
  onSaved?: (saved: Name) => void;
  locked?: boolean;
}) {
  const [first, setFirst] = useState(startFirst);
  const [last, setLast] = useState(startLast);
  const typed = useRef<Name>({ first: startFirst, last: startLast });
  const kept = useRef<Name>({ first: startFirst, last: startLast });
  const sending = useRef(false);
  const left = useRef(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string; again?: true } | null>(
    null
  );

  const send = async () => {
    // a field left while the other is still saving is sent as soon as that answer is in
    left.current = sending.current;
    if (locked || sending.current) return;
    sending.current = true;
    try {
      for (;;) {
        const next = {
          first: plainName(typed.current.first).trim(),
          last: plainName(typed.current.last).trim(),
        };
        if (next.first === kept.current.first && next.last === kept.current.last) return;
        if (!next.first) return setSaid({ tone: "problem", text: "Type your first name." });
        // said, and not cut: the box used to stop taking letters without a word, in the middle of an emoji too
        const long =
          next.first.length > LONGEST ? "first" : next.last.length > LONGEST ? "last" : null;
        if (long)
          return setSaid({
            tone: "problem",
            text: `Your ${long} name is too long. Use up to ${LONGEST} letters.`,
          });
        setSaid(null);
        setBusy(true);
        const r = await save(next).catch(() => null);
        setBusy(false);
        if (!r) return setSaid({ tone: "problem", text: UNSAVED, again: true });
        if (!r.ok) return setSaid({ tone: "problem", text: r.error });
        kept.current = next;
        onSaved?.({ first: r.first, last: r.last });
        setSaid({ tone: "done", text: "Name saved." });
        if (!left.current) return;
        left.current = false;
      }
    } finally {
      sending.current = false;
      left.current = false;
    }
  };
  const firstBox = useRef<HTMLInputElement>(null);
  const lastBox = useRef<HTMLInputElement>(null);
  // typed, and perhaps left already, before the page's code arrived: taken now, and saved as if left now
  const early =
    (key: keyof Name, set: (v: string) => void, box: typeof firstBox) => (v: string) => {
      set(v);
      typed.current = { ...typed.current, [key]: v };
      if (document.activeElement !== box.current) void send();
    };
  useTypedEarly(firstBox, early("first", setFirst, firstBox));
  useTypedEarly(lastBox, early("last", setLast, lastBox));
  const field = (
    label: string,
    key: keyof Name,
    value: string,
    set: (v: string) => void,
    auto: string,
    box: typeof firstBox
  ) => (
    <label className={settings.field}>
      <span>{label}</span>
      <input
        ref={box}
        value={value}
        autoComplete={auto}
        readOnly={locked}
        onChange={(e) => {
          set(e.target.value);
          typed.current = { ...typed.current, [key]: e.target.value };
          setSaid(null);
        }}
        onBlur={() => void send()}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
    </label>
  );
  return (
    <>
      <div className={settings.twin}>
        {field("First name", "first", first, setFirst, "given-name", firstBox)}
        {field("Last name", "last", last, setLast, "family-name", lastBox)}
      </div>
      {said && <Say tone={said.tone}>{said.text}</Say>}
      {said?.again && (
        <div className={settings.pair}>
          <button type="button" className={kit.quiet} disabled={busy} onClick={() => void send()}>
            Try again
          </button>
        </div>
      )}
    </>
  );
}

type SignedIn = NonNullable<ReturnType<typeof useUser>["user"]>;

/** The ways a person can sign in, each with the address it uses. */
export const waysOf = (user: SignedIn): { name: string; note?: string }[] => [
  { name: "Email code", note: user.primaryEmailAddress?.emailAddress },
  ...(user.passwordEnabled ? [{ name: "Password" }] : []),
  ...user.externalAccounts.map((a) => ({
    name: PROVIDERS[a.provider] ?? a.provider.charAt(0).toUpperCase() + a.provider.slice(1),
    note: a.emailAddress || undefined,
  })),
];

function SignIn({ email, locked }: { email: string; locked: boolean }) {
  const { user } = useUser();
  const clerk = useClerk();
  // while an admin looks at someone's account, the sign-in on this page is the admin's own
  const own = locked ? null : user;
  const names = own ? waysOf(own).map((w) => w.name) : [];
  return (
    <Row name="Ways to sign in" note={[...names, email].filter(Boolean).join(", ") || undefined}>
      <button
        type="button"
        className={kit.quiet}
        disabled={!own}
        onClick={() => openAccountWindow(clerk)}
      >
        Manage
      </button>
    </Row>
  );
}

/** Asks once, then opens an email to support: nothing is deleted from here (founder, 2026-12-30). With no
 *  email app on the device nothing opens, so the address stands there to copy too. */
export function AskToDelete({ email }: { email: string }) {
  const [sure, setSure] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "problem"; text: string } | null>(null);
  // the keyboard goes along: to the words as they open, and back to the button that opened them
  const words = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    (sure ? words : opener).current?.focus();
  }, [sure]);
  const show = (on: boolean) => {
    moved.current = true;
    setSaid(null);
    setSure(on);
  };
  const copy = () =>
    navigator.clipboard.writeText(CONTACT.support).then(
      () => setSaid({ tone: "done", text: "Address copied." }),
      () => setSaid({ tone: "problem", text: `Copy didn't work. Write to ${CONTACT.support}.` })
    );
  if (!sure)
    return (
      <button
        ref={opener}
        type="button"
        className={settings.fold}
        aria-expanded={false}
        onClick={() => show(true)}
      >
        <b data-danger>Delete my account</b>
        <Chevron />
      </button>
    );
  const ask = `mailto:${CONTACT.support}?subject=${encodeURIComponent(
    "Delete my account"
  )}&body=${encodeURIComponent(
    `Please delete my Karman account and all my work.\n\nAccount email: ${email}`
  )}`;
  return (
    <div
      className={settings.sure}
      role="group"
      aria-label="Delete my account"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        show(false);
      }}
    >
      <p ref={words} tabIndex={-1}>
        Ask to delete opens your email app. You can also write to the address below from your
        account&rsquo;s email. We confirm by email before deleting your account. This can&rsquo;t be
        undone.
      </p>
      <div className={settings.wide}>
        <Row name={CONTACT.support}>
          <button
            type="button"
            className={kit.quiet}
            aria-label="Copy the address"
            onClick={() => void copy()}
          >
            Copy
          </button>
        </Row>
        {said && <Say tone={said.tone}>{said.text}</Say>}
      </div>
      <button type="button" className={kit.quiet} onClick={() => show(false)}>
        Keep my account
      </button>
      <a className={kit.danger} href={ask}>
        Ask to delete
      </a>
    </div>
  );
}

export function You({
  children,
  end,
}: {
  /** The portal's own rows, after the ways to sign in (light or dark). */
  children?: ReactNode;
  /** What closes the card (Sign out). */
  end?: ReactNode;
}) {
  const [you, setYou] = useState<YouData | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const load = useCallback(() => {
    setProblem(null);
    actionYou({}).then(
      (r) => (r.ok ? setYou(r.you) : setProblem(r.error)),
      () => setProblem("This didn't load. Check the connection and try again.")
    );
  }, []);
  useEffect(() => load(), [load]);
  return (
    <Group title="You">
      {problem ? (
        <Row name="Not loaded" note={problem}>
          <button type="button" className={kit.quiet} onClick={load}>
            Try again
          </button>
        </Row>
      ) : (
        // the fields keep their place, empty, while they are read
        <NameFields
          key={you ? "read" : "waiting"}
          first={you?.first ?? ""}
          last={you?.last ?? ""}
          locked={!you || you.readOnly}
          save={actionSaveYourName}
        />
      )}
      <SignIn email={you?.email ?? ""} locked={!you || you.readOnly} />
      {children}
      <a className={settings.fold} href={`mailto:${CONTACT.support}`}>
        <b>Contact support</b>
        <Chevron />
      </a>
      <AskToDelete email={you?.email ?? ""} />
      {end}
    </Group>
  );
}
