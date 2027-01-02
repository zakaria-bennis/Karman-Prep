"use client";

// Karman's own drop-down and calendar, for the application. They look like the fields beside them and open a sheet of the
// same dark glass. The list of countries has a place to type in. By hand: the arrows, Home, End and the first letters of an answer find it, Enter or Space takes it,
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
import type { Field, FieldKey } from "@/lib/apply/ask";
import { Problem } from "./Fields";
import { dateText, DAY_NAMES, DAYS } from "@/lib/apply/lists";
import type { Application } from "./useApplication";
import { TEACH as W } from "@/lib/marketing/teach-copy";
import form from "./form.module.css";
import s from "./pick.module.css";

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
  // a phone's keyboard comes up over the page: the sheet gives way to it
  const isOpen = !!open;
  useEffect(() => {
    const view = window.visualViewport;
    if (!isOpen || !view) return;
    const fit = () => {
      const at = button.current!.getBoundingClientRect();
      setOpen((was) => {
        if (!was) return was;
        const free = was.up
          ? at.top - view.offsetTop - 18
          : view.offsetTop + view.height - at.bottom - 18;
        return { ...was, room: Math.max(ROW * 2.5, Math.min(tall, free)) };
      });
    };
    view.addEventListener("resize", fit);
    return () => view.removeEventListener("resize", fit);
  }, [isOpen, tall]);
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
    <div className={form.field}>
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
  const sheet = useSheet(f.find ? MOST + ROW : Math.min(MOST, f.of.length * ROW + 14));
  const { open, show, hide, button } = sheet;
  const [at, setAt] = useState(0);
  const [look, setLook] = useState("");
  const of = f.find ? f.find(look) : f.of;
  const list = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: "", when: 0 });
  const id = useId();

  const begin = () => {
    setLook("");
    setAt(Math.max(0, f.of.indexOf(value)));
    show();
  };
  const back = () => {
    hide();
    if (f.find) button.current?.focus({ preventScroll: true });
  };
  const take = (i: number) => {
    if (of[i] !== undefined) app.set(k, of[i]);
    back();
  };
  const reach = useRef(true);
  const move = (i: number) => {
    reach.current = true;
    setAt(Math.min(of.length - 1, Math.max(0, i)));
  };
  // with a keyboard at hand the place to type is ready; a phone's own keyboard waits for a tap on it
  const isOpen = !!open;
  useEffect(() => {
    if (isOpen && matchMedia("(hover: hover)").matches)
      field.current?.focus({ preventScroll: true });
  }, [isOpen]);
  // the answer the keys are on is kept in sight
  useEffect(() => {
    const ul = list.current;
    const li = ul?.children[at] as HTMLElement | undefined;
    if (!open || !ul || !li || !reach.current) return;
    if (li.offsetTop < ul.scrollTop + 7) ul.scrollTop = li.offsetTop - 7;
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight - 7)
      ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight + 7;
  }, [at, open, look]);

  /** The same keys on the field and in the place to type, where letters are left to it. */
  const keys = (e: KeyboardEvent, typing = false) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = typed.current;
    const more = t.text && e.timeStamp - t.when < 800;
    if (e.key.length === 1 && (typing || e.key !== " " || more)) {
      if (typing) return;
      e.preventDefault();
      if (f.find) {
        begin();
        setLook(e.key);
        return move(0);
      }
      t.text = (more ? t.text : "") + e.key.toLowerCase();
      t.when = e.timeStamp;
      // the same letter again goes to the next answer that begins with it
      const same = [...t.text].every((x) => x === t.text[0]);
      const start = same ? t.text[0] : t.text;
      const from = open ? at : of.indexOf(value);
      const order = of.map((_, i) => (from + (same ? 1 : 0) + i + of.length) % of.length);
      const found = order.find((i) => of[i].toLowerCase().startsWith(start));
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
          Enter: () => take(at),
          Escape: back,
          ...(typing
            ? {}
            : { Home: () => move(0), End: () => move(of.length - 1), " ": () => take(at) }),
        }
      : { ArrowDown: begin, ArrowUp: begin, Enter: begin, " ": begin };
    if (e.key === "Tab" && open) {
      // what is asked next can depend on this answer, so the next field is not there yet
      if (typing) e.preventDefault();
      return take(at);
    }
    if (!go[e.key]) return;
    e.preventDefault();
    reach.current = true;
    go[e.key]();
  };

  const rows = (
    <ul
      ref={list}
      id={`${id}-list`}
      role="listbox"
      aria-labelledby={`ta-${k}-name`}
      hidden={!open}
      className={f.find ? undefined : s.sheet}
      data-up={open?.up || undefined}
      style={f.find ? undefined : { maxHeight: open?.room }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {of.map((x, i) => (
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
  );
  const about = {
    "aria-activedescendant": open && of.length ? `${id}-${at}` : undefined,
  } as const;
  return (
    <Shell app={app} f={f} name={f.name} sheet={sheet}>
      <button
        ref={button}
        id={`ta-${k}`}
        type="button"
        role="combobox"
        aria-expanded={!!open}
        aria-controls={`${id}-list`}
        {...about}
        aria-haspopup="listbox"
        aria-labelledby={`ta-${k}-name`}
        aria-required={!f.optional}
        aria-invalid={app.problems[k] ? true : undefined}
        aria-describedby={app.problems[k] ? `ta-${k}-msg` : undefined}
        onClick={() => (open ? hide() : begin())}
        onKeyDown={(e) => keys(e)}
      >
        {/* inside its own field the name stands where the answer will, until there is one */}
        <b key={value} data-none={!value || undefined}>
          {value || (f.name ? W.form[f.name] : "")}
        </b>
        <Chevron />
      </button>
      {!f.find ? (
        rows
      ) : open ? (
        <div
          className={`${s.sheet} ${s.find}`}
          data-up={open.up || undefined}
          style={{ maxHeight: open.room }}
        >
          <input
            ref={field}
            role="combobox"
            aria-expanded
            aria-controls={`${id}-list`}
            {...about}
            type="text"
            aria-autocomplete="list"
            aria-label={`${f.label}. ${W.form.find}`}
            placeholder={W.form.find}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            value={look}
            onChange={(e) => {
              setLook(e.target.value);
              move(0);
            }}
            onKeyDown={(e) => keys(e, true)}
          />
          {of.length ? rows : <p role="status">{W.form.nothing}</p>}
        </div>
      ) : null}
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
