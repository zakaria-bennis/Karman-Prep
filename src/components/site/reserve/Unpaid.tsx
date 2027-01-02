"use client";

import { useEffect, useState } from "react";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { wasRefused } from "./payRefused";

/** On a card that came in place of a payment after Pay was pressed: the money was not taken, or, on a page that says
 *  "paid" (`paid`), not taken a second time. Nothing for someone who only opened the page. */
export default function Unpaid({ paid = false }: { paid?: boolean }) {
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    if (wasRefused() !== null) setRefused(true);
  }, []);
  return refused ? (
    <p className="rs-note">{paid ? RESERVE.payPage.errors.twice : RESERVE.payPage.errors.unpaid}</p>
  ) : null;
}
