// /admin/bank/remixes: the new questions written for students from ones they missed (src/lib/remix), the
// latest first. A row opens to the new question beside the one it came from, what the checks said, how
// students did and what they reported; it can be taken out of use there, or put back.
import type { Metadata } from "next";
import Link from "next/link";
import { WHO_WORDS } from "@/lib/ai/parts";
import { adminPage } from "@/lib/admin/portal/guard";
import { loadRemixes } from "@/lib/admin/portal/remixes";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { Chip, Figure, Figures, Pane, outOf, show, ui } from "../../_portal/ui";
import BankTabs from "../BankTabs";
import RemixList from "./RemixList";

export const metadata: Metadata = { title: "Remixes | Karman admin" };
export const dynamic = "force-dynamic";

export default async function RemixesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await adminPage();
  const { id } = await searchParams;
  const data = await loadRemixes();
  if (!data)
    return (
      <div className={ui.stack}>
        <BankTabs here="/admin/bank/remixes" />
        <DidntLoad />
      </div>
    );
  const c = data.counts;
  return (
    <div className={ui.stack}>
      <BankTabs here="/admin/bank/remixes" />
      <Pane
        title="Last 30 days"
        action={
          <Link className={ui.link} href="/admin/ai">
            <Chip tone={data.who === "everyone" ? "good" : undefined}>
              {data.who ? WHO_WORDS[data.who] : "?"}
            </Chip>
          </Link>
        }
      >
        <Figures n={4}>
          <Figure label="In use" value={show(c.ready)} />
          <Figure
            label="Answered right"
            value={c.answered ? outOf(c.right, c.answered) : show(0)}
          />
          <Figure label="Taken out" value={show(c.pulled)} tone={c.pulled ? "warn" : undefined} />
          <Figure label="Not used" value={show(c.failed)} />
        </Figures>
      </Pane>
      <RemixList list={data.list} first={typeof id === "string" ? id : null} />
    </div>
  );
}
