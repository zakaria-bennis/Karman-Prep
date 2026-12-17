"use client";
// The admin's tools on Teachers: invite by email, change a role, remove someone, cancel an invite.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changeRole, inviteMember, removeMember, revokeInvite } from "../admin-actions";
import { useAct } from "./useAct";
import { GO, QUIET } from "./btn";
import s from "./school.module.css";

export function InviteForm() {
  const { run, pending } = useAct();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"teacher" | "admin">("teacher");
  return (
    <form
      className={s.stack}
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => inviteMember({ email, role }),
          (r) => r.ok && setEmail("")
        );
      }}
    >
      <label className={s.field}>
        <span>Email</span>
        <input
          className={s.input}
          type="email"
          inputMode="email"
          autoComplete="off"
          required
          maxLength={254}
          placeholder="teacher@school.org"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <div className={s.chips} role="radiogroup" aria-label="Role">
        {(["teacher", "admin"] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={role === r}
            className={s.chip}
            onClick={() => setRole(r)}
          >
            {r === "teacher" ? "Teacher" : "Admin"}
          </button>
        ))}
      </div>
      <p className={s.note}>
        {role === "teacher"
          ? "Teachers see and run their own classes."
          : "Admins see every class, the teachers and billing."}
      </p>
      <div>
        <button type="submit" className={GO} disabled={pending || !email.trim()}>
          {pending ? "Inviting" : "Invite"}
        </button>
      </div>
    </form>
  );
}

export function MemberActions({
  userId,
  name,
  role,
}: {
  userId: string;
  name: string;
  role: "admin" | "teacher";
}) {
  const { run, pending } = useAct();
  const [sure, setSure] = useState(false);
  if (sure)
    return (
      <span className={s.inline}>
        <button
          type="button"
          className={s.minor}
          data-tone="danger"
          disabled={pending}
          onClick={() => run(() => removeMember({ userId }))}
        >
          Remove {name.split(" ")[0]}
        </button>
        <button type="button" className={s.minor} onClick={() => setSure(false)}>
          Keep
        </button>
      </span>
    );
  return (
    <span className={s.inline}>
      <button
        type="button"
        className={s.minor}
        disabled={pending}
        onClick={() =>
          run(() => changeRole({ userId, role: role === "admin" ? "teacher" : "admin" }))
        }
      >
        {role === "admin" ? "Make teacher" : "Make admin"}
      </button>
      <button type="button" className={s.minor} data-tone="danger" onClick={() => setSure(true)}>
        Remove
      </button>
    </span>
  );
}

export function RevokeInvite({ inviteId }: { inviteId: string }) {
  const { run, pending } = useAct();
  return (
    <button
      type="button"
      className={s.minor}
      disabled={pending}
      onClick={() => run(() => revokeInvite({ inviteId }))}
    >
      Cancel
    </button>
  );
}

/** Reads the page again after a part of it could not be read. */
export function RetryButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className={QUIET}
      aria-busy={pending || undefined}
      disabled={pending}
      onClick={() => start(() => router.refresh())}
    >
      Try again
    </button>
  );
}
