"use client";

import { useEffect, useState } from "react";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { wasRefused } from "./payRefused";

/** On a card that came in place of a payment after Pay was pressed: the money was not taken. Nothing for
 *  someone who only opened the page. */
export default function Unpaid() {
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    if (wasRefused()) setRefused(true);
  }, []);
  return refused ? <p className="rs-note">{RESERVE.payPage.errors.unpaid}</p> : null;
}
