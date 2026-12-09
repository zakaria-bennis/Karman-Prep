// Small pieces every marketing page shares: the marigold button, the drawn iPhone, icons, the hero line
// that rises word by word.
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { SITE, type CopySection } from "@/lib/marketing/site-copy";
import { MARCH_PROGRAM as MP } from "@/lib/marketing/offer";
import { ARROW_SVG, iconSvg, type IconName } from "./live/icons";
import PhoneFrame from "./PhoneFrame";
import { ROUTES } from "./routes";

/** Our own constant drawing markup (screens, drawings, icons). Never pass visitor input here. */
export function Drawn({
  html,
  className,
  as: Tag = "span",
  ...rest
}: {
  html: string;
  className?: string;
  as?: "span" | "div" | "figure";
  "aria-hidden"?: boolean;
}) {
  return <Tag className={className} {...rest} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return <Drawn html={iconSvg(name, className)} className="k-icon-wrap" aria-hidden />;
}

export function Arrow() {
  return <Drawn html={ARROW_SVG} className="k-arrow-wrap" aria-hidden />;
}

/** --d: the reveal's delay in seconds */
export const delay = (d: number) => ({ "--d": `${d}s` }) as CSSProperties;

/** The one highlighted button: marigold, black words, the arrow in a black circle.
 *  Start free, for someone already signed in, is "Go to your portal" (founder, 2026-12-08: one press, on
 *  his iPhone too). Both are in the page as it arrives, and SitePage's boot script picks one before
 *  anything is drawn (data-in; .when-in and .when-out in painted.css), so the button is a real link to
 *  the portal before any script has run, and its words never change under the finger. */
export function Btn({ label, href }: { label: string; href: string }) {
  if (href === ROUTES.signUp)
    return (
      <>
        <BtnLink className="btn when-out" label={label} href={href} />
        <BtnLink className="btn when-in" label={SITE["portal link"]} href={ROUTES.portal} />
      </>
    );
  return <BtnLink className="btn" label={label} href={href} />;
}

function BtnLink({ className, label, href }: { className: string; label: string; href: string }) {
  return (
    <a className={className} href={href}>
      <span className="lb">{label}</span>
      <span className="go">
        <Arrow />
      </span>
    </a>
  );
}

/** A plain text link with the small arrow. */
export function TextLink({ label, href }: { label: string; href: string }) {
  return (
    <a className="lk" href={href}>
      {label}
      <Arrow />
    </a>
  );
}

/** A button with its small note beside it. */
export function Action({
  f,
  href,
  className = "act",
  style,
}: {
  f: CopySection;
  href: string;
  className?: string;
  style?: CSSProperties;
}) {
  if (!f.button) return null;
  return (
    <div className={className} style={style}>
      <Btn label={f.button} href={href} />
      {f["button note"] ? <small>{f["button note"]}</small> : null}
    </div>
  );
}

/** The iPhone 17 Pro in Cosmic Orange (PhoneFrame.tsx), showing a drawn screen or its children. */
export function Phone({ screen, children }: { screen?: string; children?: ReactNode }) {
  return (
    <PhoneFrame>
      {children ? (
        <div className="scr-host">{children}</div>
      ) : (
        <Drawn html={screen ?? ""} className="scr-host" />
      )}
    </PhoneFrame>
  );
}

/** The hero line, word by word, so it can rise in on arrival. */
export function Kinetic({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").map((word, i) => (
        <Fragment key={i}>
          <span className="w">
            <span style={{ "--i": i } as CSSProperties}>{word}</span>
          </span>{" "}
        </Fragment>
      ))}
    </>
  );
}

/** The class's paid seats as a row of rings, the held ones filled, with the words beside them, shown only
 *  when one or two seats are left. The count comes from offer.ts (paidSeatsTaken). */
export function Seats({ label, className = "" }: { label?: string; className?: string }) {
  const left = MP.paidSeats - MP.paidSeatsTaken;
  // only real scarcity is shown: with three or more seats open, nothing is
  if (!label || left > 2 || left < 1) return null;
  return (
    <p className={`seats ${className}`}>
      <span className="seat-row" aria-hidden="true">
        {Array.from({ length: MP.paidSeats }, (_, k) => (
          <i
            key={k}
            className={k < MP.paidSeatsTaken ? "held" : ""}
            style={{ "--k": k } as CSSProperties}
          />
        ))}
      </span>
      {label}
    </p>
  );
}
