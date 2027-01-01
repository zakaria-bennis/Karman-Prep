"use client";

// The way from a phone to a laptop: one private link that opens this step there, with everything filled in. Share opens the
// phone's own sheet (AirDrop and the rest). The key in it is shown here once: the server keeps only its hash.
import { useCallback, useEffect, useRef, useState } from "react";
import { mailLink, newLink, turnLinkOff } from "@/app/(site)/teach/actions";
import { text } from "@/lib/apply/rules";
import { TEACH as W } from "@/lib/marketing/teach-copy";
import type { Application } from "./useApplication";
import { whyNot } from "./useFiles";
import s from "./form.module.css";

export default function Link({
  app,
  held,
  onBack,
}: {
  app: Application;
  /** The key made on this page before: coming back here does not end it. */
  held: { current: string };
  onBack: () => void;
}) {
  const [token, setToken] = useState(held.current);
  const [said, setSaid] = useState<"copied" | "emailed" | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const asked = useRef(false);
  const email = text(app.a.email);
  const { flush } = app;

  const make = useCallback(async () => {
    setProblem("");
    setOver(false);
    setSaid(null);
    // everything typed here is there when it is opened
    await flush();
    const r = await newLink().catch(() => null);
    if (!r?.ok) return setProblem(whyNot(r?.why ?? "server"));
    held.current = r.token;
    setToken(r.token);
  }, [flush, held]);
  useEffect(() => {
    if (held.current || asked.current) return;
    asked.current = true;
    const id = setTimeout(() => void make(), 0);
    return () => {
      asked.current = false;
      clearTimeout(id);
    };
  }, [held, make]);
  useEffect(() => {
    if (said !== "copied") return;
    const id = setTimeout(() => setSaid(null), 2600);
    return () => clearTimeout(id);
  }, [said]);

  const url = () => `${location.origin}/teach#${token}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setSaid("copied");
    } catch {
      /* the address is on the screen, to be copied by hand */
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    // closing the sheet without choosing is not a mistake
    await navigator.share({ url: url() }).catch(() => undefined);
  };
  const call = async (work: () => Promise<{ ok: true } | { ok: false; why: string }>) => {
    if (busy) return false;
    setBusy(true);
    setProblem("");
    const r = await work().catch(() => null);
    setBusy(false);
    if (!r?.ok) setProblem(whyNot(r?.why ?? "server"));
    return !!r?.ok;
  };
  const mail = async () => {
    if (await call(() => mailLink({ token }))) setSaid("emailed");
  };
  const off = async () => {
    if (!(await call(turnLinkOff))) return;
    held.current = "";
    setToken("");
    setOver(true);
  };
  const wrong = problem ? (
    <p className={s.problem} role="alert">
      <span>{problem}</span>
    </p>
  ) : null;
  return (
    <div className={s.step}>
      <h1>{W.link.title}</h1>
      {token ? (
        <>
          <p className={s.line}>{W.link.line}</p>
          <div className={s.link} role="group" aria-label={W.link.name}>
            <span>{url().replace(/^https?:\/\//, "")}</span>
            <button type="button" onClick={() => void copy()}>
              {said === "copied" ? W.link.copied : W.link.copy}
            </button>
          </div>
          <button type="button" className="btn" onClick={() => void share()}>
            <span className="lb">{W.link.share}</span>
          </button>
          {wrong}
          {said === "emailed" ? (
            <p className={s.line}>{W.link.emailed(email)}</p>
          ) : (
            <button type="button" className={s.quiet} disabled={busy} onClick={() => void mail()}>
              {W.link.email}
            </button>
          )}
          <p className={s.note}>{W.link.days}</p>
          <button type="button" className={s.quiet} disabled={busy} onClick={() => void off()}>
            {W.link.off}
          </button>
        </>
      ) : (
        <>
          <p className={s.line} role="status">
            {over ? W.link.ended : problem ? "" : W.link.making}
          </p>
          {wrong}
          {over || problem ? (
            <button type="button" className="btn" onClick={() => void make()}>
              <span className="lb">{W.link.fresh}</span>
            </button>
          ) : null}
        </>
      )}
      <button type="button" className={s.quiet} onClick={onBack}>
        {W.link.back}
      </button>
      <p className={s.sr} role="status">
        {said === "copied" ? W.link.copied : said === "emailed" ? W.link.emailed(email) : ""}
      </p>
    </div>
  );
}
