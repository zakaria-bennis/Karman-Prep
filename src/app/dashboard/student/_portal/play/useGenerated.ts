"use client";
// The admin-only "Generated" mark (Generator stream, src/components/admin/GeneratedMark.tsx): which
// of these questions the generator made, asked of the server (generatedMarks), which answers only a
// real admin. A student always gets none, so no student sees the mark; in the portal, which knows
// whether the viewer is an admin, a student's quiz does not ask at all (each ask was one more action
// in front of the student's next answer: actions run one at a time).
import { useEffect, useRef, useState } from "react";
import { generatedMarks } from "@/app/admin/generated/actions";
import { usePortalData } from "../portalData";

/** The ids in `ids` (joined with commas) not asked about yet, now marked as asked. */
export function takeNew(asked: Set<string>, ids: string): string[] {
  const fresh = [...new Set(ids ? ids.split(",") : [])].filter((id) => id && !asked.has(id));
  for (const id of fresh) asked.add(id);
  return fresh;
}

/** `ids` joined with commas; each question is asked about once. */
export function useGenerated(ids: string): Readonly<Record<string, true>> {
  const portal = usePortalData();
  // the portal's data says who is looking (generatedAdmin is set for an admin only); outside the
  // portal nothing does, so ask
  const student = portal != null && portal.generatedAdmin == null;
  const [marked, setMarked] = useState<Record<string, true>>({});
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (student) return;
    const fresh = takeNew(asked.current, ids);
    if (!fresh.length) return;
    generatedMarks({ questionIds: fresh })
      .then(
        (found) =>
          found.length > 0 &&
          setMarked((now) => ({ ...now, ...Object.fromEntries(found.map((id) => [id, true])) }))
      )
      .catch(() => fresh.forEach((id) => asked.current.delete(id)));
  }, [ids, student]);
  return marked;
}
