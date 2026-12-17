// The Page Studio: flip through every page of the site, leave notes and try new words. Helpers the
// founder invites, and the founder by default, get the simple screen (HelperStudio); the founder can
// open the detailed one with ?view=full. See docs/page-studio.md.
import { redirect } from "next/navigation";
import { readViewAs } from "@/lib/admin/impersonation-cookies";
import { liveForNotes, whoCanPutLive } from "@/lib/live-words/store";
import { studioUserOrNull } from "@/lib/page-studio/access";
import { sampleValues } from "@/lib/page-studio/samples";
import { accountName, listAccounts, listMarks, listNotes } from "@/lib/page-studio/store";
import type { ViewingAs } from "@/lib/page-studio/types";
import HelperStudio from "./_ui/helper/HelperStudio";
import Studio from "./_ui/Studio";

export const dynamic = "force-dynamic";

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  // checked here, and again by every action: an admin, or a helper whose link is live
  const who = await studioUserOrNull();
  if (!who) redirect("/");
  const full = who.kind === "admin" && (await searchParams).view === "full";
  const [notes, accounts, cookie] = await Promise.all([
    full ? listNotes() : listNotes({ authorId: who.userId }),
    listAccounts(),
    readViewAs(),
  ]);
  let viewing: ViewingAs | null = null;
  if (cookie) {
    const person = cookie.userId ? await accountName(cookie.userId) : null;
    viewing = { role: cookie.role, userId: cookie.userId, name: person?.name ?? null };
  }
  if (full)
    return (
      <Studio
        initialNotes={notes}
        initialMarks={await listMarks()}
        accounts={accounts}
        initialViewing={viewing}
        samples={sampleValues()}
      />
    );
  // The founder also sees his helpers' word changes, to put live himself
  const fromHelpers =
    who.kind === "admin"
      ? (await listNotes()).filter((n) => n.byHelper && n.kind === "copy" && n.status !== "draft")
      : [];
  // "Put live" shows to the founder always, and to a helper only while he says "Helpers too"
  // (the actions check again, in src/app/studio/live-words-actions.ts)
  const [who2, live] = await Promise.all([
    whoCanPutLive(),
    liveForNotes([...notes, ...fromHelpers].filter((n) => n.kind === "copy").map((n) => n.id)),
  ]);
  return (
    <HelperStudio
      who={{ kind: who.kind, name: who.name, userId: who.userId }}
      initialNotes={notes}
      helperWords={fromHelpers}
      initialMarks={who.kind === "admin" ? await listMarks() : {}}
      accounts={accounts}
      initialViewing={viewing}
      samples={sampleValues()}
      canPutLive={who.kind === "admin" || who2 === "helpers"}
      initialLive={live}
      initialWhoCanPutLive={who.kind === "admin" ? who2 : null}
    />
  );
}
