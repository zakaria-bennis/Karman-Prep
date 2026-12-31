"use client";

// "Your student" on the payment page (PayStage.tsx), between the contact information and the payment method: the
// name and email the hours are for. Somebody whose account does not say who they are is asked first whether it
// is for their student or for themselves. Words: private-order-copy.ts.
import { okEmail, okName } from "@/lib/marketing/lead-rules";
import type { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";
import { tidyName } from "@/lib/marketing/typed-name";

type Words = (typeof PRIVATE_ORDER)["who"];
export interface StudentOf {
  self: boolean;
  name: string;
  email: string;
}
export interface StudentAsk {
  w: Words;
  /** Ask whose it is: a new account may be the student's own. */
  whose: boolean;
  /** What they gave before, coming back. */
  first: StudentOf;
}
export interface StudentGap {
  field: "name" | "email";
  said: string;
}
/** What is still missing, or null. */
export function studentGap(s: StudentOf, w: Words): StudentGap | null {
  if (s.self) return null;
  if (!okName(s.name)) return { field: "name", said: w.errors.name };
  if (!okEmail(s.email.trim())) return { field: "email", said: w.errors.email };
  return null;
}

export default function PayStudent({
  ask: { w, whose },
  value,
  bad,
  onChange,
  onLeave,
}: {
  ask: StudentAsk;
  value: StudentOf;
  bad: StudentGap | null;
  onChange: (next: StudentOf) => void;
  onLeave: (field: StudentGap["field"]) => void;
}) {
  const field = (id: StudentGap["field"], input: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label
      className="co-row"
      data-filled={value[id] ? true : undefined}
      data-bad={bad?.field === id || undefined}
    >
      <span>{w[id]}</span>
      <input
        id={`co-student-${id}`}
        required
        value={value[id]}
        aria-invalid={bad?.field === id || undefined}
        aria-describedby={bad?.field === id ? "co-student-msg" : undefined}
        onChange={(e) => {
          if (id === "name") tidyName(e.target, e.nativeEvent);
          onChange({ ...value, [id]: e.target.value });
        }}
        onBlur={() => onLeave(id)}
        // the buyer's own name and email are not the student's: the browser is not asked to fill them
        autoComplete="off"
        spellCheck={false}
        {...input}
      />
    </label>
  );
  return (
    <div className="co-part">
      <h2>{whose ? w.ask : w.title}</h2>
      {whose ? (
        <div className="co-whose" role="radiogroup" aria-label={w.ask}>
          {([false, true] as const).map((self) => (
            <label key={String(self)}>
              <input
                type="radio"
                name="co-whose"
                checked={value.self === self}
                onChange={() => onChange({ ...value, self })}
              />
              <span>{self ? w.whose.self : w.whose.student}</span>
            </label>
          ))}
        </div>
      ) : null}
      {value.self ? null : (
        <div className="co-group">
          {field("name", { type: "text", autoCapitalize: "words", maxLength: 60 })}
          {field("email", {
            type: "email",
            inputMode: "email",
            autoCapitalize: "off",
            maxLength: 254,
          })}
        </div>
      )}
      {bad ? (
        <p className="rs-msg co-msg" id="co-student-msg" role="alert">
          {bad.said}
        </p>
      ) : null}
    </div>
  );
}
