"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
// The portals' own order: portal.css, the fonts, the shell's sheet, then the kit's pieces. In another order the build
// cuts the shared sheets differently for every page, and 78 pages took 4 to 31 KB more (2027-01-02).
import "@/components/portal/portal.css";
import { portalFontVars } from "@/components/portal/fonts";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { kit, kitRoot, glass } from "@/components/portal-kit/kit";
import { Actions, IconButton, Row } from "@/components/portal-kit/pieces";
import { Digits } from "@/components/shared/Digits";
import { PageBar } from "@/components/portal-kit/PageBar";
import { Seg } from "@/components/portal-kit/Seg";
import { SheetPhone, sheetPhone, sheetWide } from "@/components/portal-kit/SheetPhone";
import toast from "@/components/portal-kit/toast.module.css";
import s from "./pieces.module.css";

const VIEWS = [
  { id: "week", name: "Week" },
  { id: "month", name: "Month" },
  { id: "all", name: "All" },
] as const;
const FILTERS = [
  { id: "waiting", name: "Waiting", count: 12 },
  { id: "active", name: "Active", count: 148 },
  { id: "paused", name: "Paused", count: 3 },
  { id: "ended", name: "Ended", count: 27 },
] as const;

/** A phone's sheet comes up from the foot; from 700 up a window settles in the middle. */
const FOOT = {
  initial: { y: "100%" },
  animate: { y: 0 },
  exit: { y: "100%" },
  transition: { type: "spring", duration: 0.4, bounce: 0 },
} as const;
const MIDDLE = {
  initial: { opacity: 0, scale: 0.97 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.98 },
  transition: { type: "spring", duration: 0.25, bounce: 0 },
} as const;

export default function Pieces({ opened, busy }: { opened: boolean; busy: boolean }) {
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("week");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("waiting");
  const [sheet, setSheet] = useState(opened);
  const [wide, setWide] = useState(false);
  const [step, setStep] = useState(0);
  const at = busy || undefined;
  // the portal's own light or dark, which the head script sets only on a portal's address
  useEffect(() => {
    setWide(window.matchMedia("(min-width: 700px)").matches);
    const kept = localStorage.getItem("karman-portal-mode");
    document.documentElement.setAttribute("data-kp-mode", kept === "light" ? "light" : "dark");
  }, []);
  return (
    <div className={`kp-shell ${shell.shell} ${portalFontVars} ${s.page}`} data-mode="auto">
      <main className={`${kitRoot} ${s.main}`}>
        <PageBar from="Library" name="Advanced Math" href="#" />
        <section className={`${glass} ${kit.panel}`}>
          <h2>Buttons</h2>
          <Actions>
            <button type="button" className={kit.go} aria-busy={at}>
              Save
            </button>
            <button type="button" className={kit.quiet} aria-busy={at}>
              Not now
            </button>
          </Actions>
          <Actions>
            <button type="button" className={kit.go} aria-busy={at}>
              Start your homework
            </button>
            <button type="button" className={kit.quiet} aria-busy={at}>
              See every question
            </button>
          </Actions>
          <Actions>
            <button type="button" className={`${kit.go} ${kit.start}`} aria-busy={at}>
              Continue the practice exam
            </button>
            <button type="button" className={kit.danger} aria-busy={at}>
              Remove
            </button>
          </Actions>
          <div className={s.line}>
            <IconButton label="Close" icon="close" />
            <IconButton label="Search" icon="search" />
            <IconButton label="Add" icon="plus" disabled />
          </div>
        </section>
        <Seg label="View" options={VIEWS} value={view} onChange={setView} />
        <section className={`${glass} ${kit.panel}`}>
          <h2>Students</h2>
          <Seg label="Show" options={FILTERS} value={filter} onChange={setFilter} sunk />
          <div>
            <Row name="Priya Raman" line="Homework due tomorrow" onClick={() => setSheet(true)} />
            <Row
              name="Maximiliana Featherstonehaugh"
              line="Two lessons this week, on Tuesday and Thursday"
              onClick={() => setSheet(true)}
            />
            <Row name="Invite a parent" href="#" />
          </div>
        </section>
        <section className={`${glass} ${kit.panel}`}>
          <h2>Numbers that change</h2>
          {[false, true].map((boxed) => (
            <p key={String(boxed)} className={boxed ? s.fun : undefined} data-numbers>
              <Digits
                value={`9:${57 + step}`.replace("9:6", "10:0")}
                longest="10:00"
                boxed={boxed}
              />
              <b>left</b>
              <Digits value={(996 + step).toLocaleString("en-US")} longest="1,600" boxed={boxed} />
              <b>points</b>
            </p>
          ))}
          <button type="button" className={kit.quiet} onClick={() => setStep((step + 1) % 13)}>
            Count
          </button>
        </section>
      </main>
      <p className={`${toast.toast} ${s.said}`} role="status">
        That didn&rsquo;t go through. Check your connection and try again.
      </p>
      <AnimatePresence>
        {sheet && (
          <>
            <motion.div
              className={s.veil}
              onClick={() => setSheet(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              className={`${kitRoot} ${s.sheet} ${sheetPhone} ${sheetWide}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="sheet-name"
              {...(wide ? MIDDLE : FOOT)}
            >
              <SheetPhone onClose={() => setSheet(false)} />
              <header>
                <h2 id="sheet-name">Priya Raman</h2>
                <IconButton label="Close" icon="close" onClick={() => setSheet(false)} />
              </header>
              {Array.from({ length: 14 }, (_, i) => (
                <Row key={i} name={`Lesson ${i + 1}`} line="Tuesday at 4:30 PM" />
              ))}
              <Actions>
                <button type="button" className={kit.go}>
                  Save
                </button>
                <button type="button" className={kit.quiet} onClick={() => setSheet(false)}>
                  Cancel
                </button>
              </Actions>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
