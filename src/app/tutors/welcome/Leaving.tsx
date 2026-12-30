"use client";

// The buttons that sign out and go on somewhere: Create a tutor account, Sign in as a tutor, and Sign out in the
// corner. One is pressed at a time, so they share what is happening (Leaving, around the whole page): the pressed one
// says so, the others wait, and if it fails the page says what to do.
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useSignOut } from "@/app/dashboard/student/_portal/useSignOut";
import { orb } from "@/components/site/live/kit";
import { AFTER_SIGN_OUT } from "@/lib/auth/sign-out";

interface Leave {
  /** Where the pressed button goes, while it is on its way. */
  to: string | null;
  stuck: boolean;
  go: (to: string) => void;
}
const LeaveContext = createContext<Leave>({ to: null, stuck: false, go: () => {} });

export function Leaving({ children }: { children: ReactNode }) {
  const { signOutTo, leaving, stuck } = useSignOut();
  const [to, setTo] = useState<string | null>(null);
  // Back, after signing out: the browser may show this page as it was left, with an account that is gone
  useEffect(() => {
    const back = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  const go = (next: string) => {
    if (leaving) return;
    setTo(next);
    signOutTo(next);
  };
  return (
    <LeaveContext.Provider value={{ to: leaving ? to : null, stuck, go }}>
      {children}
    </LeaveContext.Provider>
  );
}

function Orb() {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => (host.current ? orb(host.current) : undefined), []);
  return <span ref={host} />;
}

/** Signs out, then opens `to`. `children` is what it says; `end` is the arrow, which the loader takes the place of. */
export function LeaveButton({
  to = AFTER_SIGN_OUT,
  className,
  busy,
  end,
  children,
}: {
  to?: string;
  className: string;
  /** What it says while it works. */
  busy: string;
  end?: ReactElement;
  children: ReactNode;
}) {
  const { to: going, go } = useContext(LeaveContext);
  const mine = going === to;
  return (
    <button
      type="button"
      className={className}
      aria-disabled={going !== null || undefined}
      aria-busy={mine || undefined}
      onClick={() => go(to)}
    >
      {mine ? <span>{busy}</span> : children}
      {mine && end ? <Orb /> : end}
    </button>
  );
}

/** Says that signing out did not work, and is read out when it appears. */
export function Stuck({ words }: { words: string }) {
  const { stuck } = useContext(LeaveContext);
  return (
    <div className="tw-stuck" role="alert">
      {stuck ? <p>{words}</p> : null}
    </div>
  );
}
