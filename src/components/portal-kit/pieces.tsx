// Small pieces every portal screen shares: the round icon button, the row that opens something, and the two
// buttons that belong together. No hooks, so a server page can draw them too. The look is pieces.module.css.
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import s from "./pieces.module.css";

const DRAWN = {
  close: "M6 6l12 12M18 6L6 18",
  search: "M16.500 16.500L20.500 20.500M18.500 11a7.500 7.500 0 1 1-15 0a7.500 7.500 0 0 1 15 0z",
  plus: "M12 5v14M5 12h14",
};

/** A round button of one picture, 44 across. `label` is what a screen reader says. */
export function IconButton({
  label,
  icon,
  children,
  className = "",
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "children"> & {
  label: string;
  /** One of ours; or draw your own as `children`, a 24 by 24 drawing. */
  icon?: keyof typeof DRAWN;
  children?: ReactNode;
}) {
  return (
    <button type="button" {...rest} className={`${s.icon} ${className}`} aria-label={label}>
      {icon ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={DRAWN[icon]} />
        </svg>
      ) : (
        children
      )}
    </button>
  );
}

/** A full-width row that opens something: what it is, one quiet line under it if it needs one, and a chevron.
 *  With `href` it is a link, else a button. */
export function Row({
  name,
  line,
  start,
  end,
  href,
  onClick,
  disabled,
}: {
  name: ReactNode;
  line?: ReactNode;
  /** A face or a mark before the words. */
  start?: ReactNode;
  /** A pill or a number after them, before the chevron. */
  end?: ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const inside = (
    <>
      {start}
      <span className={s.words}>
        <b>{name}</b>
        {line ? <small>{line}</small> : null}
      </span>
      {end}
      <svg className={s.chevron} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9.500 6.500l5.500 5.500-5.500 5.500" />
      </svg>
    </>
  );
  return href ? (
    <Link href={href} className={s.row} onClick={onClick}>
      {inside}
    </Link>
  ) : (
    <button type="button" className={s.row} onClick={onClick} disabled={disabled}>
      {inside}
    </button>
  );
}

/** Two buttons that belong together: on a phone side by side while both stay on one line, else under each
 *  other. Put the main one first. */
export function Actions({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${s.actions} ${className}`}>{children}</div>;
}
