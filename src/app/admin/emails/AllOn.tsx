"use client";

// One press for every email still off, whoever it is for. It asks once, and says what it does.
import { useState } from "react";
import { kit } from "@/components/portal-kit/kit";
import { Sheet } from "../_portal/client";
import ui from "../_portal/admin.module.css";

export default function AllOn({
  off,
  held,
  turn,
}: {
  off: number;
  /** How many of them wait for a postal address, on or off. */
  held: number;
  turn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const what = off === 1 ? "the last email" : `${off} emails`;
  return (
    <>
      {off > 0 && (
        <div className={ui.actions}>
          <button type="button" className={kit.quiet} onClick={() => setOpen(true)}>
            Turn on every email
          </button>
        </div>
      )}
      <Sheet open={open} close={() => setOpen(false)} title={`Turn on ${what}?`}>
        <div className={ui.stack}>
          <p>
            Students, parents and tutors start to get them from now on. Nobody is written to about
            what already happened. You can turn any of them off again.
          </p>
          {held > 0 && (
            <p>
              {held === 1 ? "One of them advertises" : `${held} of them advertise`} and
              {held === 1 ? " waits" : " wait"} for Karman&apos;s postal address.
            </p>
          )}
          <span className={ui.actions}>
            <button
              type="button"
              className={kit.go}
              onClick={() => {
                setOpen(false);
                turn();
              }}
            >
              Turn {off === 1 ? "it" : "them all"} on
            </button>
            <button type="button" className={kit.quiet} onClick={() => setOpen(false)}>
              Not yet
            </button>
          </span>
        </div>
      </Sheet>
    </>
  );
}
