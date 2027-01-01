"use client";

// The way from a phone to a laptop: one private link that opens this step there, with everything filled in. Share opens the
// phone's own sheet (AirDrop and the rest). In this drawing the link opens the made-up applicant on the same dev server and
// the email is not sent; README.md says how the real one is made and ended.
import { useEffect, useState } from "react";
import { text, type Application } from "./useApplication";
import { W } from "./words";
import s from "./form.module.css";

/** Long and random, as the real one: nothing of the person can be read in it. */
const SHOWN = "karmanprep.com/teach/r7Kq2vXw9TnB4hLc";

export default function Link({ app, onBack }: { app: Application; onBack: () => void }) {
  const [said, setSaid] = useState<"copied" | "emailed" | null>(null);
  useEffect(() => {
    if (said !== "copied") return;
    const id = setTimeout(() => setSaid(null), 2600);
    return () => clearTimeout(id);
  }, [said]);
  const url = () => `${location.origin}/dev/tutor-application?at=${app.at}&link=open`;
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
  return (
    <div className={s.step}>
      <h1>{W.link.title}</h1>
      <p className={s.line}>{W.link.line}</p>
      <div className={s.link} role="group" aria-label={W.link.name}>
        <span>{SHOWN}</span>
        <button type="button" onClick={() => void copy()}>
          {said === "copied" ? W.link.copied : W.link.copy}
        </button>
      </div>
      <button type="button" className="btn" onClick={() => void share()}>
        <span className="lb">{W.link.share}</span>
      </button>
      {said === "emailed" ? (
        <p className={s.line}>{W.link.emailed(text(app.a.email))}</p>
      ) : (
        <button type="button" className={s.quiet} onClick={() => setSaid("emailed")}>
          {W.link.email}
        </button>
      )}
      <p className={s.note}>{W.link.days}</p>
      <button type="button" className={s.quiet} onClick={onBack}>
        {W.link.back}
      </button>
      <p className={s.sr} role="status">
        {said === "copied"
          ? W.link.copied
          : said === "emailed"
            ? W.link.emailed(text(app.a.email))
            : ""}
      </p>
    </div>
  );
}
