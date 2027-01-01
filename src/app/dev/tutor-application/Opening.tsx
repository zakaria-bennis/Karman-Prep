// The first page: the live "Teach at Karman" page's first screen, and nothing under it. Words and one button on the left,
// a student's work on the right, with one line that went wrong. The website's own bar is over it until the application begins.
import { KarmanLogo } from "@/components/shared/KarmanLogo";
import { ROUTES } from "@/components/site/routes";
import { SITE } from "@/lib/marketing/site-copy";
import Board from "./Board";
import { W } from "./words";
import s from "./open.module.css";

const LINKS = [
  [ROUTES.program, SITE["program link"], "nl"],
  [ROUTES.guarantee, SITE["guarantee link"], "nl nl-wide"],
  [ROUTES.private, SITE["private link"], "nl"],
  [ROUTES.pricing, SITE["pricing link"], "nl"],
  [ROUTES.signIn, SITE["sign in link"], "nl si"],
  [ROUTES.signUp, SITE["sign up link"], "cta"],
] as const;

export default function Opening({
  onStart,
  onRight,
}: {
  onStart: () => void;
  /** A line was right: the lake answers. */
  onRight: () => void;
}) {
  return (
    <div className={s.page}>
      <header className={`hd ${s.bar}`}>
        <a className="mark" href={ROUTES.home} aria-label={SITE.logo}>
          <KarmanLogo tone="site" />
        </a>
        <nav aria-label="Main">
          {LINKS.map(([to, label, name]) => (
            <a key={to} className={name} href={to}>
              {label}
            </a>
          ))}
        </nav>
      </header>
      <div className={s.two}>
        <div className={s.say}>
          <h1>{W.open.title}</h1>
          <p>{W.open.line}</p>
          <button type="button" className="btn" onClick={onStart}>
            <span className="lb">{W.open.go}</span>
          </button>
        </div>
        <Board onRight={onRight} />
      </div>
    </div>
  );
}
