"use client";

// The page behind the button in an applicant's emails. Its key stands after the # in the address, where no log, search
// engine or visit record sees it, and it is taken out of the address as soon as it is read.
import { useEffect, useRef, useState } from "react";
import { whereIStand } from "@/app/(site)/teach/next/actions";
import { StepFrame } from "@/app/onboarding/_steps/StepFrame";
import type { Sent } from "@/lib/apply/kept";
import { NEXT as N, TEACH as W } from "@/lib/marketing/teach-copy";
import { ROUTES } from "@/components/site/routes";
import Next from "./Next";
import { whyNot } from "./useFiles";
import { useSky } from "./useSky";
import s from "./form.module.css";

const KEEP = "karman-teach-next";
/** The key in the address, or the one this tab read before it was loaded again. */
function keyHere(): string {
  const here = location.hash.slice(1);
  try {
    if (here) sessionStorage.setItem(KEEP, here);
    return here || (sessionStorage.getItem(KEEP) ?? "");
  } catch {
    return here;
  }
}

export default function NextPage() {
  const { sky, lake } = useSky(0.74);
  const [sent, setSent] = useState<Sent | null>(null);
  const [problem, setProblem] = useState<"" | "gone" | "many" | "server">("");
  const key = useRef("");
  useEffect(() => {
    const read = async () => {
      if (key.current && !location.hash) return;
      key.current = keyHere();
      if (location.hash) history.replaceState(null, "", location.pathname);
      const r = await whereIStand({ token: key.current }).catch(() => null);
      if (r?.ok) setSent(r.sent);
      setProblem(r?.ok ? "" : (r?.why ?? "server"));
    };
    void read();
    const again = () => void read();
    addEventListener("hashchange", again);
    return () => removeEventListener("hashchange", again);
  }, []);
  useEffect(() => lake.current?.shade(1.5), [lake, sent]);
  return (
    <div className={s.world}>
      {sky}
      <StepFrame>
        {sent && !problem ? (
          <Next sent={sent} onSent={setSent} />
        ) : problem ? (
          <div className={s.step}>
            <h1>{problem === "gone" ? N.closed.title : W.errors.title}</h1>
            <p className={s.line}>{problem === "gone" ? N.closed.line : whyNot(problem)}</p>
            <a className={`btn ${s.home}`} href={ROUTES.home}>
              <span className="lb">{W.sent.go}</span>
            </a>
          </div>
        ) : (
          <p className={s.sr} role="status">
            {W.closed.opening}
          </p>
        )}
      </StepFrame>
    </div>
  );
}
