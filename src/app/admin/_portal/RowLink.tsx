"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { openedBy } from "./beside";

/** A row that opens its page. Where the list stays beside what it opened (beside.tsx), the row that is open is marked. */
export function RowLink({
  href,
  className,
  say,
  children,
}: {
  href: string;
  className: string;
  say?: string;
  children: ReactNode;
}) {
  const open = usePathname() === href;
  return (
    <Link
      onClick={openedBy}
      href={href}
      className={className}
      aria-label={say}
      aria-current={open ? "page" : undefined}
    >
      {children}
    </Link>
  );
}
