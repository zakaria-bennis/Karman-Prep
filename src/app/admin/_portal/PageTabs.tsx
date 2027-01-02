"use client";
// The pages or tabs of one place, on their own strip of glass over the picture: Questions, Money.
import Link from "next/link";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { useChosenInSight } from "./Seg";
import pt from "./pageTabs.module.css";

export default function PageTabs({
  label,
  here,
  tabs,
}: {
  label: string;
  /** The address of the one that is open. */
  here: string;
  tabs: ReadonlyArray<readonly [href: string, label: string]>;
}) {
  const strip = useChosenInSight<HTMLElement>();
  return (
    <nav ref={strip} className={`${lib.filter} ${pt.tabs}`} aria-label={label}>
      {tabs.map(([href, name]) => (
        <Link
          key={href}
          href={href}
          aria-current={href === here ? "page" : undefined}
          scroll={false}
        >
          {href === here && <span className={lib.lens} />}
          <span>{name}</span>
        </Link>
      ))}
    </nav>
  );
}
