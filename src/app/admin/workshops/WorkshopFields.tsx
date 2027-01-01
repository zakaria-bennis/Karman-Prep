"use client";

// A workshop's topic, who teaches it and its Zoom link, and Save: on the Workshops page and in Today's list. Save
// lights up once something changed. A pasted Zoom invitation is fine: the link is taken out of it.
import { useEffect, useRef, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import { useFormDraft } from "../_portal/draft";
import { op, usePress } from "../_portal/opens";
import ui from "../_portal/admin.module.css";
import { saveWorkshop } from "./actions";

export type Host = { id: string; name: string };

export function HostField({
  value,
  hosts,
  must,
  onChange,
}: {
  value: string;
  hosts: Host[];
  /** Somebody has to be picked: a new one is not added without. */
  must?: boolean;
  onChange: (id: string) => void;
}) {
  return (
    <label className={ui.field}>
      <span>Taught by</span>
      <select className={ui.select} value={value} onChange={(e) => onChange(e.target.value)}>
        {!must ? (
          <option value="">Nobody yet</option>
        ) : (
          !value && (
            <option value="" disabled>
              Pick who teaches it
            </option>
          )
        )}
        {hosts.map((h) => (
          <option key={h.id} value={h.id}>
            {h.name}
          </option>
        ))}
      </select>
      {must && !value && (
        <small className={ui.note}>Somebody must be picked. You can change it later.</small>
      )}
    </label>
  );
}

export default function WorkshopFields({
  which,
  title,
  hostId,
  joinUrl,
  hosts,
  onSaved,
  children,
}: {
  which: { id: string } | { key: string };
  title: string;
  hostId: string | null;
  joinUrl: string | null;
  hosts: Host[];
  /** Told whether it now has both a teacher and a link. */
  onSaved?: (ready: boolean) => void;
  /** Other buttons beside Save. */
  children?: React.ReactNode;
}) {
  const { form, put, reset, letGo } = useFormDraft(
    `workshop:${"id" in which ? which.id : which.key}`,
    {
      topic: title,
      host: hostId ?? "",
      link: joinUrl ?? "",
    }
  );
  const { topic, host, link } = form;
  const { busy, problem, press } = usePress();
  const [saved, setSaved] = useState(false);
  // what was saved, as it was kept (the link out of a pasted invitation)
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) reset();
    sent.current = false;
  }, [title, hostId, joinUrl, reset]);
  const changed = topic !== title || host !== (hostId ?? "") || link !== (joinUrl ?? "");
  const edit = (field: keyof typeof form) => (v: string) => {
    setSaved(false);
    put({ [field]: v });
  };
  return (
    <form
      className={ui.stack}
      onSubmit={(e) => {
        e.preventDefault();
        void press(
          "save",
          () =>
            // only what he changed here: another window may have saved the rest since
            saveWorkshop({
              which,
              ...(topic !== title && { title: topic }),
              ...(host !== (hostId ?? "") && { hostId: host || null }),
              ...(link !== (joinUrl ?? "") && { joinUrl: link }),
            }),
          () => {
            letGo();
            sent.current = true;
            setSaved(true);
            onSaved?.(!!host && !!link.trim());
          }
        );
      }}
    >
      <div className={op.fields}>
        <label className={ui.field} data-wide>
          <span>Topic</span>
          <input
            className={ui.input}
            value={topic}
            onChange={(e) => edit("topic")(e.target.value)}
          />
        </label>
        <HostField value={host} hosts={hosts} onChange={edit("host")} />
        <label className={ui.field}>
          <span>Zoom link</span>
          <input
            className={ui.input}
            value={link}
            inputMode="url"
            autoComplete="off"
            placeholder="Paste it here"
            onChange={(e) => edit("link")(e.target.value)}
          />
        </label>
      </div>
      <div className={op.buttons}>
        <button
          className={kit.go}
          disabled={!changed || !topic.trim()}
          aria-busy={busy === "save" || undefined}
        >
          Save
        </button>
        {children}
      </div>
      {problem ? (
        <Say tone="problem">{problem}</Say>
      ) : saved && !changed ? (
        <Say tone="done">Saved.</Say>
      ) : null}
    </form>
  );
}
