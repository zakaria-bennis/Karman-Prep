// The four pages of Questions, on each of them.
import Link from "next/link";
import { ui } from "../_portal/ui";

const PAGES = [
  ["/admin/bank", "Bank"],
  ["/admin/bank/review", "Review"],
  ["/admin/bank/reports", "Reports"],
  ["/admin/bank/remixes", "Remixes"],
] as const;

export default function BankTabs({ here }: { here: (typeof PAGES)[number][0] }) {
  return (
    <nav className={ui.seg} aria-label="Questions" style={{ justifySelf: "start" }}>
      {PAGES.map(([href, label]) => (
        <Link key={href} href={href} aria-current={href === here ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
