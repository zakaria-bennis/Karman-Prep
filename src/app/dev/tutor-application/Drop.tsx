"use client";

// Karman's own drop-down and calendar, for the application. They look like the fields beside them and open a sheet of the
// same dark glass. By hand: the arrows, Home, End and the first letters of an answer find it, Enter or Space takes it,
// Escape puts the sheet away. On a phone the sheet opens toward the side with more room.
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { Field, FieldKey } from "./ask";
import { Problem } from "./Fields";
import { dateText, DAY_NAMES, DAYS } from "./lists";
import type { Application } from "./useApplication";
import { W } from "./words";
import s from "./form.module.css";

const ROW = 46;
const MOST = 6.5 * ROW + 7;

/** A sheet under its field, or over it where there is more room, until something else is touched. */
function useSheet(tall: number) {
  const host = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<{ up: boolean; room: number } | null>(null);
  const show = useCallback(() => {
    const at = button.current!.getBoundingClientRect();
    const view = window.visualViewport?.height ?? innerHeight;
    const [below, above] = [view - at.bottom - 18, at.top - 18];
    const up = below < tall && above > below;
    // an iPhone does not give a tapped button the focus by itself
    button.current!.focus({ preventScroll: true });
    setOpen({ up, room: Math.max(ROW * 2.5, Math.min(tall, up ? above : below)) });
  }, [tall]);
  const hide = useCallback(() => setOpen(null), []);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!host.current?.contains(e.target as Node)) hide();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, [open, hide]);
  return { host, button, open, show, hide };
}

function Shell({
  app,
  f,
  name,
  sheet,
  children,
}: {
  app: Application;
  f: Field;
  name?: "beside" | "above";
  sheet: ReturnType<typeof useSheet>;
  children: ReactNode;
}) {
  const k = f.k as FieldKey;
  const label = (
    <span id={`ta-${k}-name`}>
      {f.label}
      {f.optional ? <em> ({W.form.optional})</em> : null}
    </span>
  );
  return (
    <div className={s.field}>
      <div
        className={s.drop}
        data-name={name}
        ref={sheet.host}
        data-open={sheet.open ? "" : undefined}
      >
        {name ? label : null}
        <div data-bad={app.problems[k] ? "" : undefined} data-filled={app.a[k] ? "" : undefined}>
          {name ? null : label}
          {children}
        </div>
      </div>
      <Problem app={app} k={k} />
    </div>
  );
}
const Chevron = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 9.500l6 6 6-6" />
  </svg>
);

export function Pick({ app, f }: { app: Application; f: Extract<Field, { kind: "pick" }> }) {
  const k = f.k as FieldKey;
  const value = (app.a[k] as string | undefined) ?? "";
  const sheet = useSheet(Math.min(MOST, f.of.length * ROW + 14));
  const { open, show, hide, button } = sheet;
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", when: 0 });
  const id = useId();

  const begin = () => {
    setAt(Math.max(0, f.of.indexOf(value)));
    show();
  };
  const take = (i: number) => {
    app.set(k, f.of[i]);
    hide();
  };
  const reach = useRef(true);
  const move = (i: number) => {
    reach.current = true;
    setAt(Math.min(f.of.length - 1, Math.max(0, i)));
  };
  // the answer the keys are on is kept in sight
  useEffect(() => {
    const ul = list.current;
    const li = ul?.children[at] as HTMLElement | undefined;
    if (!open || !ul || !li || !reach.current) return;
    if (li.offsetTop < ul.scrollTop + 7) ul.scrollTop = li.offsetTop - 7;
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight - 7)
      ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight + 7;
  }, [at, open]);

  const keys = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = typed.current;
    const typing = t.text && e.timeStamp - t.when < 800;
    if (e.key.length === 1 && (e.key !== " " || typing)) {
      e.preventDefault();
      t.text = (typing ? t.text : "") + e.key.toLowerCase();
      t.when = e.timeStamp;
      // the same letter again goes to the next answer that begins with it
      const same = [...t.text].every((x) => x === t.text[0]);
      const look = same ? t.text[0] : t.text;
      const from = open ? at : f.of.indexOf(value);
      const order = f.of.map((_, i) => (from + (same ? 1 : 0) + i + f.of.length) % f.of.length);
      const found = order.find((i) => f.of[i].toLowerCase().startsWith(look));
      if (!open) begin();
      if (found !== undefined) move(found);
      return;
    }
    const go: Record<string, () => void> = open
      ? {
          ArrowDown: () => move(at + 1),
          ArrowUp: () => move(at - 1),
          PageDown: () => move(at + 6),
          PageUp: () => move(at - 6),
          Home: () => move(0),
          End: () => move(f.of.length - 1),
          Enter: () => take(at),
          " ": () => take(at),
          Escape: hide,
        }
      : { ArrowDown: begin, ArrowUp: begin, Enter: begin, " ": begin };
    if (e.key === "Tab" && open) return take(at);
    if (!go[e.key]) return;
    e.preventDefault();
    reach.current = true;
    go[e.key]();
  };

  return (
    <Shell app={app} f={f} name={f.name} sheet={sheet}>
      <button
        ref={button}
        id={`ta-${k}`}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={!!open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${at}` : undefined}
        aria-labelledby={`ta-${k}-name`}
        aria-required={!f.optional}
        aria-invalid={app.problems[k] ? true : undefined}
        aria-describedby={app.problems[k] ? `ta-${k}-msg` : undefined}
        onClick={() => (open ? hide() : begin())}
        onKeyDown={keys}
      >
        {/* inside its own field the name stands where the answer will, until there is one */}
        <b key={value} data-none={!value || undefined}>
          {value || (f.name ? W.form[f.name] : "")}
        </b>
        <Chevron />
      </button>
      <ul
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-labelledby={`ta-${k}-name`}
        hidden={!open}
        className={s.sheet}
        data-up={open?.up || undefined}
        style={{ maxHeight: open?.room }}
        onMouseDown={(e) => e.preventDefault()}
      >
        {f.of.map((x, i) => (
          <li
            key={x}
            id={`${id}-${i}`}
            role="option"
            aria-selected={x === value}
            data-at={i === at || undefined}
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse" || i === at) return;
              reach.current = false;
              setAt(i);
            }}
            onClick={() => take(i)}
          >
            {x}
            {x === value ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12.500l4.200 4.200L19 7" />
              </svg>
            ) : null}
          </li>
        ))}
      </ul>
    </Shell>
  );
}

const DAY = 864e5;
const SUNDAY_FIRST = [DAYS[6], ...DAYS.slice(0, 6)];
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const firstDay = (t: number) => {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
};
const months = (t: number, n: number) => {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1);
};
/** Today by this device's own calendar, as a day without hours. */
const today = () => {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
};

/** A day from today on, from a month laid out as a calendar. */
export function Day({ app, f }: { app: Application; f: Extract<Field, { kind: "date" }> }) {
  const k = f.k as FieldKey;
  const value = (app.a[k] as string | undefined) ?? "";
  const sheet = useSheet(372);
  const { open, show, hide, button } = sheet;
  const [at, setAt] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const byHand = useRef(true);
  const now = at ? today() : 0;
  const month = firstDay(at);

  const begin = () => {
    byHand.current = true;
    setAt(Math.max(today(), value ? Date.parse(value) : 0));
    show();
  };
  const back = () => {
    hide();
    button.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (open && byHand.current)
      grid.current?.querySelector<HTMLElement>("[data-at]")?.focus({ preventScroll: true });
  }, [at, open]);
  const turn = (n: number) => {
    byHand.current = false;
    setAt(Math.max(now, months(month, n)));
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      return back();
    }
    const week = new Date(at).getUTCDay();
    const by: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -week,
      End: 6 - week,
    };
    const to =
      e.key === "PageDown"
        ? months(month, 1)
        : e.key === "PageUp"
          ? months(month, -1)
          : at + by[e.key] * DAY;
    if (Number.isNaN(to) || !(e.target as HTMLElement).closest("[data-day]")) return;
    e.preventDefault();
    byHand.current = true;
    setAt(Math.max(now, to));
  };
  const lead = new Date(month).getUTCDay();
  const count = (months(month, 1) - month) / DAY;

  return (
    <Shell app={app} f={f} sheet={sheet}>
      <button
        ref={button}
        id={`ta-${k}`}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={!!open}
        aria-labelledby={`ta-${k}-name ta-${k}-value`}
        aria-describedby={app.problems[k] ? `ta-${k}-msg` : undefined}
        onClick={() => (open ? hide() : begin())}
      >
        <b id={`ta-${k}-value`}>{value ? dateText(value) : ""}</b>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 8.500A2.500 2.500 0 0 1 7.500 6h9A2.500 2.500 0 0 1 19 8.500v8a2.500 2.500 0 0 1-2.500 2.500h-9A2.500 2.500 0 0 1 5 16.500zM5 10.500h14M9 4v3.500M15 4v3.500" />
        </svg>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label={f.label}
          className={`${s.sheet} ${s.month}`}
          data-up={open.up || undefined}
          onKeyDown={keys}
        >
          <div>
            <button
              type="button"
              aria-label={W.form.earlier}
              disabled={month <= firstDay(now)}
              onClick={() => turn(-1)}
            >
              <Chevron />
            </button>
            <p aria-live="polite">
              {new Date(month).toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </p>
            <button type="button" aria-label={W.form.later} onClick={() => turn(1)}>
              <Chevron />
            </button>
          </div>
          <div ref={grid}>
            {SUNDAY_FIRST.map((d) => (
              <small key={d} aria-hidden="true">
                {d}
              </small>
            ))}
            {Array.from({ length: count }, (_, i) => {
              const t = month + i * DAY;
              return (
                <button
                  key={t}
                  type="button"
                  data-day=""
                  data-at={t === at || undefined}
                  tabIndex={t === at ? 0 : -1}
                  style={i ? undefined : { gridColumnStart: lead + 1 }}
                  disabled={t < now}
                  aria-pressed={iso(t) === value}
                  aria-current={t === now ? "date" : undefined}
                  aria-label={`${DAY_NAMES[SUNDAY_FIRST[(lead + i) % 7]]}, ${dateText(iso(t)).slice(5)}`}
                  onClick={() => {
                    app.set(k, iso(t));
                    back();
                  }}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </Shell>
  );
}
