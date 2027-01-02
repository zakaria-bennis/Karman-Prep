"use client";

// On Pay, beside a workshop they led that is over: one press says it was held, which makes its pay. The row then
// comes back with its pay. Pressed again, here or in another window, it is still said once.
import { useRef, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import kit from "@/components/portal-kit/kit.module.css";
import { say } from "./keptFocus";
import { actionWorkshopHeld } from "./workshop-actions";
import { useQuietRefresh } from "./useQuietRefresh";
import s from "./pay.module.css";

const TRY = "That didn't save. Try again.";

export function WorkshopHeld({
  id,
  name,
  readOnly,
}: {
  id: string;
  name: string;
  readOnly: boolean;
}) {
  const refresh = useQuietRefresh();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Two quick presses are one. */
  const going = useRef(false);
  const press = async () => {
    if (going.current) return;
    going.current = true;
    setBusy(true);
    setError(null);
    const r = await actionWorkshopHeld({ workshopId: id }).catch(() => null);
    going.current = false;
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? TRY);
    setSaved(true);
    say("Saved. The workshop was held.");
    refresh();
  };
  if (saved) return <span className={s.step}>Saved</span>;
  return (
    <span className={s.held}>
      <button
        type="button"
        className={kit.go}
        aria-label={`The workshop was held. ${name}`}
        disabled={readOnly || busy}
        onClick={() => void press()}
      >
        The workshop was held
      </button>
      {error && <Say tone="problem">{error}</Say>}
    </span>
  );
}
