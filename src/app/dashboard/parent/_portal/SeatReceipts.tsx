"use client";

// On a paid seat's card: what the parent paid for it, with receipts. Until the student connects, the seat's money was
// on no page of theirs (2027-01-01).
import { useEffect, useState } from "react";
import { dayOf, money } from "@/app/dashboard/student/_portal/billing/words";
import { Row, Say } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import type { SeatReceipt } from "@/lib/parent/view";
import { seatReceiptsAction } from "../actions";

export function SeatReceipts({ id }: { id: string }) {
  const [read, setRead] = useState<SeatReceipt[] | "failed" | null>(null);
  useEffect(() => {
    let live = true;
    seatReceiptsAction(id)
      .then((r) => live && setRead(r.ok ? r.receipts : "failed"))
      .catch(() => live && setRead("failed"));
    return () => {
      live = false;
    };
  }, [id]);
  if (!read) return null;
  if (read === "failed")
    return <Say tone="problem">The receipts didn&rsquo;t load. Try again in a minute.</Say>;
  return read.map((r) => (
    <Row key={r.id} name={`Paid ${money(r.cents)}`} note={dayOf(r.at)}>
      {r.url && (
        <a className={kit.quiet} href={r.url} target="_blank" rel="noreferrer">
          Receipt
        </a>
      )}
    </Row>
  ));
}
