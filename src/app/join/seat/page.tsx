// /join/seat: a cohort seat's own link that did not open, for the student (/reserve/claim) or a parent
// (/reserve/parent): why, and the way on. Another account can be tried on the same link.
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SwitchAccount } from "@/components/parent/SwitchAccount";
import { JoinFrame } from "@/components/portal-kit/JoinFrame";
import frame from "@/components/portal-kit/joinFrame.module.css";
import { kit } from "@/components/portal-kit/kit";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { seatPayPath } from "@/lib/reserve/pay-path";
import { readSeatLink } from "@/lib/reserve/seat-link";
import { findReservation } from "@/lib/reserve/service";

// The token is in the address: no referrer leaves this page, and it is never indexed.
export const metadata: Metadata = {
  title: "Your seat",
  // to no other site. Not "no-referrer": a form pressed before the page's scripts came was then refused as if it
  // came from somewhere else (2027-01-01)
  referrer: "same-origin",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const W = RESERVE.link;

export default async function SeatLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ why?: string; r?: string; p?: string }>;
}) {
  const { link, token, why, back } = readSeatLink(await searchParams);
  if (why === "unpaid" && link === "student") {
    // still being paid for: the payment page is the one place that says where a payment stands
    const seat = await findReservation(token);
    if (seat?.status === "started") redirect(seatPayPath(seat.id));
  }
  // whose seat it is, by first name: the student it is for is asked, when the account has another
  const named = why === "other-name" ? (await findReservation(token))?.student_first_name : null;
  const fill = (words: string) => words.replaceAll("{name}", named?.trim() || "the student");
  const [title, line] = W[why].map(fill);
  return (
    <JoinFrame title={title}>
      <p>{line}</p>
      <div className={frame.actions}>
        {why === "error" && back ? (
          // a plain link: the address is a route that acts on the account, never one to load ahead
          <a className={kit.go} href={back}>
            {W.again}
          </a>
        ) : why === "other-name" && back ? (
          // as above: pressing it puts the seat on this account
          <a className={kit.quiet} href={`${back}&sure=1`}>
            {fill(W.sure)}
          </a>
        ) : (
          <Link className={kit.go} href="/portal" prefetch={false}>
            {W.portal}
          </Link>
        )}
        {back && !["error", "unpaid", "missing"].includes(why) && (
          <SwitchAccount backTo={back} className={kit.quiet} />
        )}
      </div>
    </JoinFrame>
  );
}
