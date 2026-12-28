"use client";

// The booking calendar on the Private tutoring page (founder, 2026-12-27: "more like how we have the scheduling in
// Karman Prep"). It is the student portal's own booking screen (ScheduleBook.tsx) over the portal's made-up Private
// 20 student, so it can never look different from the real one. When it comes on screen it books one session by
// itself: a day, a time, Confirm, and the portal's own celebration, kept inside this card. A touch stops that and
// hands it over. Nothing is sent anywhere. With less motion it simply waits to be used.
// The portal's colors it needs are set in private.css (.pv-cal).
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { schedule, useSchedule } from "@/app/dashboard/student/_portal/scheduleStore";
import look from "@/app/dashboard/student/_portal/schedule.module.css";
import { useStill } from "@/lib/painting/useStill";

const Book = dynamic(() => import("@/app/dashboard/student/_portal/ScheduleBook"), { ssr: false });
const nothing = () => {};

export default function BookingPane({
  label,
  sat,
}: {
  label: string;
  /** The next SAT a class is made for (YYYY-MM-DD), marked on the calendar when it is that near. */
  sat: string;
}) {
  const still = useStill();
  const box = useRef<HTMLDivElement>(null);
  /** Someone has touched it, or it has booked its one session. */
  const used = useRef(false);
  const [now, setNow] = useState<number | null>(null);
  const [near, setNear] = useState(false);
  const { account } = useSchedule();

  // the calendar is made in the browser, from the visitor's own day, a little before it is seen
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t = Date.now();
        schedule.start("private-20", t, { satDay: new Date(`${sat}T00:00:00`).getTime() });
        setNow(t);
      },
      { rootMargin: "600px" }
    );
    io.observe(el);
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { threshold: 0.6 });
    seen.observe(el);
    return () => {
      io.disconnect();
      seen.disconnect();
    };
  }, [sat]);

  // one booking, pressed on the real buttons
  useEffect(() => {
    if (!near || still || now === null || used.current) return;
    const el = box.current;
    if (!el) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const press = (ms: number, find: () => HTMLElement | null | undefined) =>
      timers.push(
        setTimeout(() => {
          const b = used.current ? null : find();
          if (!b) return;
          b.setAttribute("data-tap", "");
          b.click();
          timers.push(setTimeout(() => b.removeAttribute("data-tap"), 600));
        }, ms)
      );
    const days = () => [
      ...el.querySelectorAll<HTMLElement>('[aria-label="Day"] button[data-open]:not([data-sky])'),
    ];
    press(1300, () => days()[Math.min(8, days().length - 1)]);
    // an hour after school: the list of times (never the page) moves to it first
    const evening = () =>
      [...el.querySelectorAll<HTMLElement>("ul button[data-sky]:not(:disabled)")].find((b) =>
        /^[4-8]:\d\d PM$/.test(b.textContent?.trim() ?? "")
      );
    timers.push(
      setTimeout(() => {
        const b = used.current ? null : evening();
        const list = b?.closest("ul");
        if (b && list)
          list.scrollBy({
            top: b.getBoundingClientRect().top - list.getBoundingClientRect().top - 50,
            behavior: "smooth",
          });
      }, 2200)
    );
    press(3100, evening);
    press(4600, () => el.querySelector<HTMLElement>("footer button:not(:disabled)"));
    timers.push(setTimeout(() => (used.current = true), 4700));
    return () => timers.forEach(clearTimeout);
  }, [near, still, now]);

  return (
    <div
      className="pv-cal kp-shell"
      ref={box}
      role="group"
      aria-label={label}
      onPointerDown={(e) => e.isTrusted && (used.current = true)}
      onKeyDown={() => (used.current = true)}
    >
      <div className={look.schedule}>
        {account && now !== null && (
          <Book
            account={account}
            now={now}
            moving={null}
            full={false}
            onBooked={nothing}
            onMoved={nothing}
            onBuy={nothing}
            onChat={nothing}
          />
        )}
      </div>
    </div>
  );
}
