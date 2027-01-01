// The picture that says what sort of work a row on Today is, drawn like the student's Homework
// pictures (SortIcon): a 28 grid, one line weight, a faint wash of the ink inside. Each has one part
// that moves when its row is pointed at (today.module.css).
import type { Task } from "@/lib/tutor-portal/tasks";
import hw from "@/app/dashboard/student/_portal/homework.module.css";

export function TaskIcon({
  kind,
}: {
  kind:
    | Exclude<Task["kind"], "setup" | "fix" | "owed" | "workshop">
    | "calendar"
    | "zoom"
    | "payouts";
}) {
  return (
    <svg
      className={hw.sort}
      data-icon={kind}
      viewBox="0 0 28 28"
      width="28"
      height="28"
      aria-hidden="true"
    >
      {kind === "attend" && (
        // a register: names down the side, each with its tick
        <>
          <rect x="4" y="3.500" width="20" height="21" rx="4" data-fill />
          <path d="M14.500 10h5M14.500 18h5" />
          <path d="M8 10l1.600 1.600 2.900-3.200M8 18l1.600 1.600 2.900-3.200" data-part="" />
        </>
      )}
      {kind === "status" && (
        // a letter leaving its envelope: to the parents
        <>
          <path d="M3.500 11.500L14 4l10.500 7.500V21a3 3 0 0 1-3 3h-15a3 3 0 0 1-3-3Z" data-fill />
          <path d="M3.500 12.500l8.700 6a3.200 3.200 0 0 0 3.600 0l8.700-6" />
          <path d="M10 11h8" data-part="" />
        </>
      )}
      {(kind === "chat" || kind === "parent") && (
        <>
          <path
            d="M6.500 4.500h15a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H13l-5.500 4.500v-4.500h-1a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3Z"
            data-fill
          />
          <path d="M9 12h.1M14 12h.1M19 12h.1" strokeWidth="2.600" data-part="" />
        </>
      )}
      {(kind === "paused" || kind === "warned") && (
        // the chat's bubble, stopped, or with a word of care in it
        <>
          <path
            d="M6.500 4.500h15a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H13l-5.500 4.500v-4.500h-1a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3Z"
            data-fill
          />
          {kind === "paused" ? (
            <path d="M11.500 9v6M16.500 9v6" data-part="" />
          ) : (
            <path d="M14 8.500v4.200M14 15.700h.1" data-part="" />
          )}
        </>
      )}
      {kind === "flag" && (
        <>
          <path d="M6.500 25V3.500" />
          <path
            d="M6.500 4.500c5-2.500 8.500 2.500 15.500 0v10.500c-7 2.500-10.500-2.500-15.500 0Z"
            data-fill
            data-part=""
          />
        </>
      )}
      {kind === "pro" && (
        // a day on the calendar, ticked
        <>
          <rect x="4" y="5.500" width="20" height="18.500" rx="4" data-fill />
          <path d="M4 11.500h20M9.500 3.500v4M18.500 3.500v4" />
          <path d="M10 17.500l2.700 2.700 5.300-5.400" data-part="" />
        </>
      )}
      {kind === "homework" && (
        // the four squares of a skill's level, as on the student's own Homework
        <g data-part="">
          <rect x="4" y="4" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="15.500" y="4" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="4" y="15.500" width="8.500" height="8.500" rx="2.500" data-fill />
          <rect x="15.500" y="15.500" width="8.500" height="8.500" rx="2.500" />
        </g>
      )}
      {kind === "calendar" && (
        <>
          <rect x="4" y="5.500" width="20" height="18.500" rx="4" data-fill />
          <path d="M4 11.500h20M9.500 3.500v4M18.500 3.500v4" />
          <path d="M14 14.500v6M11 17.500h6" data-part="" />
        </>
      )}
      {kind === "zoom" && (
        // a camera
        <>
          <rect x="3.500" y="7.500" width="14.500" height="13" rx="3.500" data-fill />
          <path d="M18 12.500l6.500-3.500v10L18 15.500Z" data-fill data-part="" />
        </>
      )}
      {kind === "payouts" && (
        // coins going into the bank
        <>
          <ellipse cx="11" cy="21" rx="7" ry="3" data-fill />
          <path d="M4 21v-4M18 21v-4" />
          <ellipse cx="11" cy="17" rx="7" ry="3" data-fill />
          <circle cx="18.500" cy="8" r="4.500" data-fill data-part="" />
        </>
      )}
    </svg>
  );
}
