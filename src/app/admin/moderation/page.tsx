// /admin/moderation: chat messages held for a look. The person each was for sees nothing until it is let
// through. Students whose chat is paused are here too, with the pause to lift; ones kept out are kept.
import type { Metadata } from "next";
import Link from "next/link";
import { Seg } from "@/app/admin/_portal/Seg";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { adminPage } from "@/lib/admin/portal/guard";
import { heldInAll, loadHeld, MOST } from "@/lib/admin/portal/held";
import { pausedForAdmin } from "@/lib/chat/pause";
import { First } from "../_portal/First";
import SearchBox from "../_portal/SearchBox";
import { Pane, ui } from "../_portal/ui";
import { HeldList, PausedList } from "./Held";

export const metadata: Metadata = { title: "Moderation" };
export const dynamic = "force-dynamic";

export default async function ModerationPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  await adminPage();
  const params = await searchParams;
  const kept = params.tab === "history";
  const q = params.q?.trim() || undefined;
  const read = await Promise.all([
    loadHeld(kept, q),
    pausedForAdmin(),
    q ? null : heldInAll(kept),
  ]).catch((err) => {
    console.error("[admin/moderation] could not be read", err);
    return null;
  });
  if (!read) return <DidntLoad />;
  const [list, paused, all] = read;
  return (
    <div className={ui.stack}>
      <PausedList paused={paused} />
      <Pane
        title={kept ? "Kept out" : "Held"}
        action={
          <Seg label="Messages">
            <Link href="/admin/moderation" aria-current={kept ? undefined : "page"}>
              Held
            </Link>
            <Link href="/admin/moderation?tab=history" aria-current={kept ? "page" : undefined}>
              Kept out
            </Link>
          </Seg>
        }
      >
        {(q || kept) && <SearchBox label="Find a message" placeholder="Words in the message" />}
        <HeldList key={`${kept}`} list={list} kept={kept} searched={!!q} />
        {list.length >= MOST && <First n={list.length} of={all} />}
      </Pane>
    </div>
  );
}
