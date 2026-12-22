// The four pages of Questions, on each of them.
import Link from "next/link";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import bt from "./bankTabs.module.css";

const PAGES = [
  ["/admin/bank", "Bank"],
  ["/admin/bank/review", "Review"],
  ["/admin/bank/reports", "Reports"],
  ["/admin/bank/remixes", "Remixes"],
] as const;

export default function BankTabs({ here }: { here: (typeof PAGES)[number][0] }) {
  return (
    <nav className={`${lib.filter} ${bt.tabs}`} aria-label="Questions">
      {PAGES.map(([href, label]) => (
        <Link key={href} href={href} aria-current={href === here ? "page" : undefined}>
          {href === here && <span className={lib.lens} />}
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
